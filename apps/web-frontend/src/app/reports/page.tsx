'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Flag, Lock, Plus, RefreshCw } from 'lucide-react';
import { REPORT_TYPES } from '@buslive/shared';

import Notice from '@/components/Notice';
import { ReportListSkeleton } from '@/components/Skeleton';
import ReportCard from '@/components/ReportCard';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { DEMO_LINES, DEMO_STOPS } from '@/lib/demo-data';
import { REPORT_LABELS, todayIsoDate } from '@/lib/format';
import type { Line, Report, ReportType, Stop } from '@/lib/types';

export default function ReportsPage() {
  const { user } = useAuth();
  const [lines, setLines] = useState<Line[]>(DEMO_LINES);
  const [stops, setStops] = useState<Stop[]>(DEMO_STOPS);
  const [reports, setReports] = useState<Report[]>([]);
  const [filterLineId, setFilterLineId] = useState('');
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const [type, setType] = useState<ReportType>('NOT_CAME');
  const [lineId, setLineId] = useState('');
  const [stopId, setStopId] = useState('');
  const [delayMinutes, setDelayMinutes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([api.lines(), api.stops()])
      .then(([l, s]) => {
        if (!active) return;
        if (l.length > 0) setLines(l);
        if (s.length > 0) setStops(s);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const effectiveLineId = lineId || lines[0]?.id || '';
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await api.reports(filterLineId ? { lineId: filterLineId } : {});
        if (!active) return;
        setReports(res);
        setApiError(null);
      } catch (e) {
        if (active)
          setApiError(e instanceof Error ? e.message : 'Impossible de charger les signalements');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    const timer = setInterval(() => void load(), 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [filterLineId, tick]);

  const lineStops = useMemo(
    () =>
      stops.filter(
        (s) =>
          !effectiveLineId ||
          lines
            .find((l) => l.id === effectiveLineId)
            ?.directions.some((d) => d.stops.some((ls) => ls.stopId === s.id)),
      ),
    [stops, effectiveLineId, lines],
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    if (!effectiveLineId) {
      setFormError('Choisissez une ligne.');
      return;
    }
    setSubmitting(true);
    try {
      let reporterLocation: { lat: number; lng: number } | undefined;
      if (navigator.geolocation) {
        reporterLocation = await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
            () => resolve(undefined),
            { enableHighAccuracy: false, timeout: 4000 },
          );
        });
      }
      await api.createReport({
        type,
        lineId: effectiveLineId,
        stopId: stopId || undefined,
        serviceDate: todayIsoDate(),
        delayMinutes: delayMinutes ? Number(delayMinutes) : undefined,
        reporterLocation,
      });
      setFormSuccess(
        'Merci ! Votre signalement est en ligne et les autres passagers peuvent le confirmer.',
      );
      setStopId('');
      setDelayMinutes('');
      setTick((t) => t + 1);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Impossible d’envoyer le signalement.');
    } finally {
      setSubmitting(false);
    }
  };

  const lineName = (id: string) => {
    const line = lines.find((l) => l.id === id);
    return line ? `${line.code} – ${line.nameFr}` : undefined;
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-extrabold text-ink">
            <Flag size={28} className="text-ocean" /> Signalements
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Signalez un bus non venu, plein ou en retard — puis confirmez les alertes des autres
            passagers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setTick((t) => t + 1)}
          className="btn-secondary text-sm"
        >
          <RefreshCw size={15} /> Actualiser
        </button>
      </div>

      {apiError ? (
        <Notice
          tone="offline"
          title="Signalements indisponibles"
          onRetry={() => setTick((t) => t + 1)}
        >
          {apiError}
        </Notice>
      ) : null}

      {/* Formulaire */}
      <section className="card p-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <Plus size={18} className="text-ocean" /> Nouveau signalement
        </h2>
        {!user ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
            <Lock size={16} className="text-ocean" />
            Connectez-vous pour signaler un problème.{' '}
            <Link href="/login?next=/reports" className="font-semibold text-ocean hover:underline">
              Se connecter
            </Link>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="mt-4 space-y-4">
            <div>
              <span className="text-sm font-semibold text-ink">Type de problème</span>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {REPORT_TYPES.map((rt) => (
                  <button
                    key={rt}
                    type="button"
                    onClick={() => setType(rt)}
                    className={`rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                      type === rt
                        ? 'border-ocean bg-ocean/10 font-bold text-ocean-dark'
                        : 'border-ink/10 bg-white text-ink-soft hover:border-ocean/40'
                    }`}
                  >
                    <span className="mr-1.5">{REPORT_LABELS[rt].emoji}</span>
                    {REPORT_LABELS[rt].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-sm font-semibold text-ink">
                Ligne
                <select
                  className="input mt-1.5"
                  value={effectiveLineId}
                  onChange={(e) => {
                    setLineId(e.target.value);
                    setStopId('');
                  }}
                >
                  {lines.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.code} — {l.nameFr}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-ink">
                Arrêt <span className="font-normal text-ink-soft">(optionnel)</span>
                <select
                  className="input mt-1.5"
                  value={stopId}
                  onChange={(e) => setStopId(e.target.value)}
                >
                  <option value="">Aucun arrêt précis</option>
                  {lineStops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameFr}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-ink">
                Retard estimé <span className="font-normal text-ink-soft">(min)</span>
                <input
                  className="input mt-1.5"
                  type="number"
                  min={0}
                  max={240}
                  placeholder="Ex. 15"
                  value={delayMinutes}
                  onChange={(e) => setDelayMinutes(e.target.value)}
                />
              </label>
            </div>

            {formError ? <Notice tone="warning">{formError}</Notice> : null}
            {formSuccess ? <Notice tone="info">{formSuccess}</Notice> : null}

            <button type="submit" disabled={submitting} className="btn-primary">
              <Flag size={16} /> {submitting ? 'Envoi…' : 'Publier le signalement'}
            </button>
          </form>
        )}
      </section>

      {/* Liste */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">
            Alertes actives{' '}
            <span className="text-base font-semibold text-ink-soft">({reports.length})</span>
          </h2>
          <select
            className="input w-auto text-sm"
            value={filterLineId}
            onChange={(e) => setFilterLineId(e.target.value)}
          >
            <option value="">Toutes les lignes</option>
            {lines.map((l) => (
              <option key={l.id} value={l.id}>
                {l.code} — {l.nameFr}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <ReportListSkeleton count={4} />
        ) : reports.length === 0 ? (
          <p className="card p-8 text-center text-sm text-ink-soft">Aucun signalement actif.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {reports.map((r) => (
              <ReportCard
                key={r.id}
                report={r}
                lineName={lineName(r.lineId)}
                onUpdated={(updated) =>
                  setReports((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
                }
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
