import type { ReportType } from './types';

/** Minutes depuis minuit → « HH:MM ». */
export function minutesToClock(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Durée en minutes → « 12 min » ou « 1 h 05 ». */
export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}

export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return '—';
  const diff = Date.now() - Date.parse(iso);
  if (Number.isNaN(diff)) return '—';
  if (diff < 30_000) return "à l'instant";
  if (diff < 60_000) return `il y a ${Math.floor(diff / 1000)} s`;
  if (diff < 3_600_000) return `il y a ${Math.floor(diff / 60_000)} min`;
  if (diff < 86_400_000) return `il y a ${Math.floor(diff / 3_600_000)} h`;
  return new Date(iso).toLocaleDateString('fr-FR');
}

export const REPORT_LABELS: Record<
  ReportType,
  { label: string; emoji: string; description: string }
> = {
  NOT_CAME: {
    label: 'Bus non venu',
    emoji: '👻',
    description: 'Aucun bus passé à l’arrêt à l’heure prévue',
  },
  PASSED: { label: 'Bus passé', emoji: '🚌', description: 'Le bus est passé avant l’horaire' },
  FULL: { label: 'Bus plein', emoji: '🧑‍🤝‍🧑', description: 'Impossible de monter, trop de passagers' },
  DELAYED: { label: 'Retard', emoji: '⏱️', description: 'Le bus accuse un retard' },
  BREAKDOWN: { label: 'Panne', emoji: '🔧', description: 'Le bus est en panne sur le parcours' },
  STOP_MOVED: {
    label: 'Arrêt déplacé',
    emoji: '📍',
    description: 'L’arrêt habituel n’est pas desservi',
  },
};

export const LINE_TYPE_LABELS: Record<string, string> = {
  URBAN: 'Urbaine',
  SUBURBAN: 'Périurbaine',
  INTERCITY: 'Interurbaine',
};

export function todayIsoDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
