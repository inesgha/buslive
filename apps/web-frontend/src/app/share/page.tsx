'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check, Copy, ExternalLink, Lock, Navigation, Radio, Square, Wifi } from 'lucide-react';
import { LIVE_RULES } from '@buslive/shared';

import Notice from '@/components/Notice';
import { PageSkeleton } from '@/components/Skeleton';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { DEMO_LINES } from '@/lib/demo-data';
import { formatDuration, formatRelative } from '@/lib/format';
import type { Line, MySession, PositionSample } from '@/lib/types';

function ShareForm() {
  const { user, loading: authLoading } = useAuth();
  const searchParams = useSearchParams();

  const [lines, setLines] = useState<Line[]>(DEMO_LINES);
  const [sessions, setSessions] = useState<MySession[]>([]);
  const [lineId, setLineId] = useState(searchParams.get('lineId') || '');
  const [directionId, setDirectionId] = useState(searchParams.get('directionId') || '');
  const [label, setLabel] = useState('');
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [currentSession, setCurrentSession] = useState<{
    sessionId: string;
    shareToken: string;
    shareUrl: string;
  } | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [stats, setStats] = useState({
    accepted: 0,
    rejected: 0,
    progressMinutes: 0,
    onRoute: true,
  });
  const [copied, setCopied] = useState(false);

  const bufferRef = useRef<PositionSample[]>([]);
  const watchIdRef = useRef<number | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  const effectiveLineId = lineId || lines[0]?.id || '';
  const selectedLine = lines.find((l) => l.id === effectiveLineId) ?? null;
  const effectiveDirectionId = selectedLine?.directions.some((d) => d.id === directionId)
    ? directionId
    : (selectedLine?.directions[0]?.id ?? '');
  const selectedDirection =
    selectedLine?.directions.find((d) => d.id === effectiveDirectionId) ?? null;

  const loadSessions = useCallback(async () => {
    if (!user) return;
    try {
      setSessions(await api.mySessions());
    } catch {
      // Silencieux.
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    api
      .lines()
      .then((res) => {
        if (active && res.length > 0) setLines(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!user) return;
      try {
        const list = await api.mySessions();
        if (active) setSessions(list);
      } catch {
        // Silencieux.
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    sessionIdRef.current = null;
    bufferRef.current = [];
  }, []);

  useEffect(() => stopWatching, [stopWatching]);

  // Envoi par lots : on garde au moins minIntervalSeconds entre deux échantillons.
  const flush = useCallback(async () => {
    const sessionId = sessionIdRef.current;
    if (!sessionId || bufferRef.current.length === 0) return;
    const batch = [...bufferRef.current];
    bufferRef.current = [];
    const spaced = batch.filter((p, i) => {
      if (i === 0) return true;
      return (
        Date.parse(p.recordedAt) - Date.parse(batch[i - 1].recordedAt) >=
        LIVE_RULES.minIntervalSeconds * 1000
      );
    });
    if (spaced.length === 0) return;
    try {
      const res = await api.sendPositions({
        sessionId,
        positions: spaced.slice(-LIVE_RULES.maxBatchSize),
      });
      setStats({
        accepted: res.accepted,
        rejected: res.rejected,
        progressMinutes: res.progressMinutes,
        onRoute: res.onRoute,
      });
      if (!res.onRoute) {
        setNotice(
          `Votre position est à plus de ${LIVE_RULES.maxDistanceToRouteMeters} m du tracé : vérifiez le sens de la ligne.`,
        );
      } else {
        setNotice(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Envoi des positions impossible');
    }
  }, []);

  useEffect(() => {
    if (!currentSession) return;
    const timer = setInterval(() => void flush(), 7000);
    return () => clearInterval(timer);
  }, [currentSession, flush]);

  const startSharing = async () => {
    setError(null);
    setNotice(null);
    if (!selectedLine || !selectedDirection) {
      setError('Choisissez une ligne et un sens.');
      return;
    }
    if (!navigator.geolocation) {
      setError('Votre navigateur ne prend pas en charge la géolocalisation.');
      return;
    }
    setStarting(true);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        });
      });
      const firstAccuracy = Math.round(pos.coords.accuracy);
      setAccuracy(firstAccuracy);
      if (firstAccuracy > LIVE_RULES.maxAccuracyMeters) {
        setNotice(
          `Précision GPS faible (${firstAccuracy} m) : placez-vous près d'une fenêtre ou attendez un meilleur signal.`,
        );
      }

      const created = await api.createSession({
        label: label.trim() || undefined,
        lineId: selectedLine.id,
        position: {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        },
      });
      setCurrentSession({
        sessionId: created.sessionId,
        shareToken: created.shareToken,
        shareUrl: created.shareUrl,
      });
      sessionIdRef.current = created.sessionId;
      setStats({
        accepted: 0,
        rejected: 0,
        progressMinutes: created.progressMinutes,
        onRoute: true,
      });
      void loadSessions();

      watchIdRef.current = navigator.geolocation.watchPosition(
        (p) => {
          setAccuracy(Math.round(p.coords.accuracy));
          bufferRef.current.push({
            latitude: p.coords.latitude,
            longitude: p.coords.longitude,
            accuracy: p.coords.accuracy,
            recordedAt: new Date(p.timestamp || Date.now()).toISOString(),
          });
          if (bufferRef.current.length >= LIVE_RULES.maxBatchSize) void flush();
        },
        (geoErr) => setError(`Géolocalisation : ${geoErr.message}`),
        { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 },
      );
    } catch (e) {
      if (e instanceof GeolocationPositionError) {
        setError('Position refusée. Autorisez la géolocalisation pour partager votre trajet.');
      } else {
        setError(e instanceof Error ? e.message : 'Impossible de démarrer le partage.');
      }
    } finally {
      setStarting(false);
    }
  };

  const endSharing = async (sessionId: string) => {
    try {
      await api.endSession(sessionId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de terminer le partage.');
    }
    if (currentSession?.sessionId === sessionId) {
      stopWatching();
      setCurrentSession(null);
    }
    void loadSessions();
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Copie impossible : sélectionnez le lien manuellement.');
    }
  };

  const activeSessions = useMemo(() => sessions.filter((s) => s.status === 'ACTIVE'), [sessions]);

  if (authLoading) {
    return (
      <div aria-busy="true" aria-live="polite">
        <span className="sr-only">Chargement de votre session…</span>
        <PageSkeleton />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="card flex flex-col items-center gap-4 p-8 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-ocean/10 text-ocean">
            <Lock size={26} />
          </span>
          <h1 className="text-2xl font-extrabold">Connectez-vous pour partager votre position</h1>
          <p className="text-sm text-ink-soft">
            Le partage est réservé aux passagers connectés : votre position devient visible
            publiquement pendant le trajet, sous forme de bus en direct.
          </p>
          <Link href="/login?next=/share" className="btn-primary">
            <Radio size={17} /> Se connecter
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="flex items-center gap-2 text-3xl font-extrabold text-ink">
          <Radio size={28} className="text-ocean" /> Je suis dans le bus
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          Partagez votre position pour que les autres passagers voient où est votre bus en temps
          réel.
        </p>
      </div>

      {error ? <Notice tone="warning">{error}</Notice> : null}
      {notice ? <Notice tone="info">{notice}</Notice> : null}

      {currentSession ? (
        <section className="card border-mint/40 bg-gradient-to-br from-white to-emerald-50/60 p-6">
          <div className="flex items-center gap-2 text-emerald-700">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-mint" />
            <span className="text-sm font-bold uppercase tracking-wide">Partage en cours</span>
          </div>
          <p className="mt-2 text-sm text-ink-soft">
            Laissez cet onglet ouvert pendant votre trajet. Les positions sont envoyées
            automatiquement toutes les quelques secondes.
          </p>

          <div className="mt-4 rounded-xl border border-ink/10 bg-white p-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
              Lien public à partager
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 truncate text-sm text-ocean">
                {currentSession.shareUrl}
              </code>
              <button
                type="button"
                onClick={() => void copyLink(currentSession.shareUrl)}
                className="btn-secondary px-3 py-2 text-xs"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copié' : 'Copier'}
              </button>
              <Link
                href={`/share/${currentSession.shareToken}`}
                target="_blank"
                className="btn-secondary px-3 py-2 text-xs"
              >
                <ExternalLink size={14} /> Voir
              </Link>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-white p-3 text-center">
              <div className="text-lg font-extrabold text-ink">
                {accuracy !== null ? `${accuracy} m` : '—'}
              </div>
              <div className="text-[11px] text-ink-soft">précision GPS</div>
            </div>
            <div className="rounded-xl bg-white p-3 text-center">
              <div className="text-lg font-extrabold text-emerald-700">{stats.accepted}</div>
              <div className="text-[11px] text-ink-soft">positions acceptées</div>
            </div>
            <div className="rounded-xl bg-white p-3 text-center">
              <div className="text-lg font-extrabold text-ink">{stats.rejected}</div>
              <div className="text-[11px] text-ink-soft">ignorées</div>
            </div>
            <div className="rounded-xl bg-white p-3 text-center">
              <div className="text-lg font-extrabold text-ocean">
                {formatDuration(stats.progressMinutes)}
              </div>
              <div className="text-[11px] text-ink-soft">avancement</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void endSharing(currentSession.sessionId)}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-700"
          >
            <Square size={15} /> Arrêter le partage
          </button>
        </section>
      ) : (
        <section className="card p-6">
          <h2 className="text-lg font-extrabold">Démarrer un nouveau partage</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-ink">
              Ligne
              <select
                className="input mt-1.5"
                value={effectiveLineId}
                onChange={(e) => setLineId(e.target.value)}
              >
                {lines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.code} — {l.nameFr}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold text-ink">
              Sens
              <select
                className="input mt-1.5"
                value={effectiveDirectionId}
                onChange={(e) => setDirectionId(e.target.value)}
              >
                {(selectedLine?.directions ?? []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.headsignFr}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="mt-4 block text-sm font-semibold text-ink">
            Libellé du partage <span className="font-normal text-ink-soft">(optionnel)</span>
            <input
              className="input mt-1.5"
              maxLength={80}
              placeholder="Ex. Bus de 8 h, trajet vers le lycée…"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </label>

          <div className="mt-5 rounded-xl bg-sand p-3 text-xs leading-relaxed text-ink-soft">
            <Wifi size={14} className="mr-1 inline text-ocean" />
            Seules les positions à moins de {LIVE_RULES.maxDistanceToRouteMeters} m du tracé et
            d&apos;une précision supérieure à {LIVE_RULES.maxAccuracyMeters} m sont acceptées. Votre
            nom est masqué sur la carte publique.
          </div>

          <button
            type="button"
            disabled={starting || !selectedLine || !selectedDirection}
            onClick={() => void startSharing()}
            className="btn-primary mt-5 w-full sm:w-auto"
          >
            <Navigation size={17} />
            {starting ? 'Acquisition de la position…' : 'Démarrer le partage'}
          </button>
        </section>
      )}

      {/* Historique / sessions actives */}
      <section className="card p-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <Radio size={18} className="text-ocean" /> Mes partages ({activeSessions.length} actif
          {activeSessions.length > 1 ? 's' : ''})
        </h2>
        {sessions.length === 0 ? (
          <p className="mt-3 text-sm text-ink-soft">
            Vous n&apos;avez pas encore partagé de trajet.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-ink/5">
            {sessions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="flex items-center gap-2 font-semibold text-ink">
                    <span
                      className={`h-2 w-2 rounded-full ${s.status === 'ACTIVE' ? 'bg-mint' : 'bg-ink/25'}`}
                    />
                    {s.lineName}
                    {s.shareLabel ? (
                      <span className="font-normal text-ink-soft">· {s.shareLabel}</span>
                    ) : null}
                  </div>
                  <div className="text-xs text-ink-soft">
                    {s.directionHeadsign} · {formatRelative(s.startedAt)} ·{' '}
                    {s.status === 'ACTIVE' ? 'en cours' : 'terminé'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/share/${s.shareToken}`}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <ExternalLink size={13} /> Voir
                  </Link>
                  {s.status === 'ACTIVE' ? (
                    <button
                      type="button"
                      onClick={() => void endSharing(s.id)}
                      className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Arrêter
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function SharePage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm text-ink-soft">Chargement…</div>}>
      <ShareForm />
    </Suspense>
  );
}
