import type {
  CreateSessionResponse,
  Governorate,
  Line,
  MySession,
  PositionSample,
  Report,
  ReportType,
  SharedSession,
  Stop,
  TokenPair,
  Trip,
  UpdatePositionsResponse,
  User,
  VehiclesResponse,
} from './types';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');
const API = `${API_BASE}/api/v1`;

const ACCESS_KEY = 'buslive.accessToken';
const REFRESH_KEY = 'buslive.refreshToken';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class NetworkError extends Error {
  constructor() {
    super("Impossible de joindre le serveur BusLive. Vérifiez que l'API est démarrée.");
    this.name = 'NetworkError';
  }
}

function readStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // Stockage indisponible (navigation privée) : la session restera en mémoire.
  }
}

export const tokens = {
  get access() {
    return readStorage(ACCESS_KEY);
  },
  get refresh() {
    return readStorage(REFRESH_KEY);
  },
  save(pair: TokenPair) {
    writeStorage(ACCESS_KEY, pair.accessToken);
    writeStorage(REFRESH_KEY, pair.refreshToken);
  },
  clear() {
    writeStorage(ACCESS_KEY, null);
    writeStorage(REFRESH_KEY, null);
  },
};

let memoryAccess: string | null = null;
let refreshPromise: Promise<TokenPair | null> | null = null;

function getAccess(): string | null {
  return memoryAccess || tokens.access;
}

/**
 * Met à jour le jeton d'accès en mémoire et dans le stockage.
 * `setAccess(null)` SUPPRIME le jeton : à n'utiliser que pour une déconnexion.
 * Après un login ou un refresh, passer le nouveau jeton (`setAccess(pair.accessToken)`)
 * et surtout pas `null`, sinon la requête suivante part sans `Authorization`.
 */
function setAccess(value: string | null) {
  memoryAccess = value;
  writeStorage(ACCESS_KEY, value);
}

export async function refreshTokens(): Promise<TokenPair | null> {
  const refreshToken = tokens.refresh;
  if (!refreshToken) return null;
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) {
          tokens.clear();
          setAccess(null);
          return null;
        }
        const pair = (await res.json()) as TokenPair;
        tokens.save(pair);
        setAccess(pair.accessToken);
        return pair;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const access = getAccess();
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (access) headers.set('Authorization', `Bearer ${access}`);

  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { ...init, headers });
  } catch {
    throw new NetworkError();
  }

  if (res.status === 401 && retry && tokens.refresh) {
    const pair = await refreshTokens();
    if (pair) return request<T>(path, init, false);
  }

  if (!res.ok) {
    let message = `Erreur ${res.status}`;
    try {
      const body = (await res.json()) as { message?: string | string[] };
      if (typeof body.message === 'string') message = body.message;
      else if (Array.isArray(body.message)) message = body.message.join(', ');
    } catch {
      // Réponse non-JSON.
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const json = (body: unknown): RequestInit => ({ body: JSON.stringify(body) });

export const api = {
  // --- Santé -------------------------------------------------------------
  health: () => request<{ status: string; time: string }>('/health'),
  healthLive: () => request<{ status: string; database: boolean }>('/health/live'),

  // --- Auth & profil ------------------------------------------------------
  login: async (email: string, password: string) => {
    const pair = await request<TokenPair>('/auth/login', {
      method: 'POST',
      ...json({ email, password }),
    });
    tokens.save(pair);
    setAccess(pair.accessToken);
    return pair;
  },
  logout: async () => {
    const refreshToken = tokens.refresh;
    if (refreshToken) {
      try {
        await request('/auth/logout', { method: 'POST', ...json({ refreshToken }) }, false);
      } catch {
        // Le logout local doit toujours aboutir.
      }
    }
    tokens.clear();
    setAccess(null);
  },
  me: () => request<User>('/users/me'),

  // --- Réseau -------------------------------------------------------------
  governorates: () => request<Governorate[]>('/network/governorates'),
  lines: (opts: { governorateId?: string; search?: string } = {}) => {
    const q = new URLSearchParams();
    if (opts.governorateId) q.set('governorateId', opts.governorateId);
    if (opts.search) q.set('search', opts.search);
    const qs = q.toString();
    return request<Line[]>(`/network/lines${qs ? `?${qs}` : ''}`);
  },
  line: (id: string) => request<Line>(`/network/lines/${id}`),
  stops: (governorateId?: string) =>
    request<Stop[]>(
      `/network/stops${governorateId ? `?governorateId=${encodeURIComponent(governorateId)}` : ''}`,
    ),
  trips: (directionId: string, date?: string) =>
    request<{ directionId: string; trips: Trip[] }>(
      `/network/directions/${directionId}/trips${date ? `?date=${encodeURIComponent(date)}` : ''}`,
    ),

  // --- Direct -------------------------------------------------------------
  vehicles: (lineId: string) => request<VehiclesResponse>(`/live/lines/${lineId}/vehicles`),
  createSession: (body: {
    label?: string;
    lineId?: string;
    position: { lat: number; lng: number; accuracy?: number };
  }) => request<CreateSessionResponse>('/live/sessions', { method: 'POST', ...json(body) }),
  sendPositions: (body: { sessionId: string; positions: PositionSample[] }) =>
    request<UpdatePositionsResponse>('/live/sessions/positions', { method: 'POST', ...json(body) }),
  endSession: (sessionId: string) =>
    request<{ success: boolean }>(`/live/sessions/${sessionId}`, { method: 'DELETE' }),
  mySessions: () => request<MySession[]>('/live/sessions'),
  sharedSession: (token: string) =>
    request<SharedSession>(`/live/share/${encodeURIComponent(token)}`),

  // --- Signalements -------------------------------------------------------
  reports: (opts: { lineId?: string; stopId?: string; directionId?: string } = {}) => {
    const q = new URLSearchParams();
    if (opts.lineId) q.set('lineId', opts.lineId);
    if (opts.stopId) q.set('stopId', opts.stopId);
    if (opts.directionId) q.set('directionId', opts.directionId);
    const qs = q.toString();
    return request<Report[]>(`/reports${qs ? `?${qs}` : ''}`);
  },
  createReport: (body: {
    type: ReportType;
    lineId: string;
    directionId?: string;
    stopId?: string;
    serviceDate?: string;
    delayMinutes?: number;
    reporterLocation?: { lat: number; lng: number };
  }) => request<Report>('/reports', { method: 'POST', ...json(body) }),
  vote: (reportId: string, value: 'CONFIRM' | 'DENY') =>
    request<Report>('/reports/vote', { method: 'POST', ...json({ reportId, value }) }),
};
