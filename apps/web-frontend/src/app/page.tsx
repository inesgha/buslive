'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bus,
  CircleAlert,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';

import LineCard from '@/components/LineCard';
import MapPanel, { type MapRoute, type MapStop, type MapVehicle } from '@/components/MapPanel';
import Notice from '@/components/Notice';
import ReportCard from '@/components/ReportCard';
import {
  LineCardSkeleton,
  MapSkeleton,
  ReportCardSkeleton,
  StatSkeleton,
} from '@/components/Skeleton';
import { api } from '@/lib/api';
import { DEMO_LINES, DEMO_STOPS } from '@/lib/demo-data';
import type { Line, Report } from '@/lib/types';

type VehicleCounts = Record<string, number>;

/**
 * `loading` : premier appel en cours (squelettes).
 * `ready`   : données réelles de l'API.
 * `demo`    : API injoignable, on affiche le jeu de démonstration, signalé.
 */
type NetworkStatus = 'loading' | 'ready' | 'demo';

const DEMO_LINE_COUNT = DEMO_LINES.length;
const DEMO_STOP_COUNT = DEMO_STOPS.length;

function clockOf(date: Date): string {
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export default function HomePage() {
  const [status, setStatus] = useState<NetworkStatus>('loading');
  const [lines, setLines] = useState<Line[]>([]);
  const [stops, setStops] = useState(DEMO_STOPS);
  const [health, setHealth] = useState<{ database: boolean } | null>(null);
  const [counts, setCounts] = useState<VehicleCounts>({});
  const [vehicles, setVehicles] = useState<MapVehicle[]>([]);
  const [reports, setReports] = useState<Report[] | null>(null);
  const [search, setSearch] = useState('');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  // 1. Chargement du réseau (lignes, arrêts, santé de la base).
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [apiLines, apiStops, apiHealth] = await Promise.all([
          api.lines(),
          api.stops(),
          api.healthLive().catch(() => null),
        ]);
        if (!active) return;
        setLines(apiLines);
        setStops(apiStops.length > 0 ? apiStops : DEMO_STOPS);
        setHealth(apiHealth);
        setStatus('ready');
        setUpdatedAt(new Date());
      } catch {
        if (!active) return;
        setLines(DEMO_LINES);
        setStops(DEMO_STOPS);
        setHealth(null);
        setStatus('demo');
      } finally {
        if (active) setRefreshing(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  // 2. Bus en direct (5 s) et signalements — seulement si l'API répond.
  useEffect(() => {
    if (status !== 'ready' || lines.length === 0) return;
    let active = true;

    const loadLive = async () => {
      const results = await Promise.allSettled(lines.map((line) => api.vehicles(line.id)));
      if (!active) return;
      const nextCounts: VehicleCounts = {};
      const nextVehicles: MapVehicle[] = [];
      results.forEach((res, i) => {
        if (res.status !== 'fulfilled') return;
        const line = lines[i];
        nextCounts[line.id] = res.value.vehicles.length;
        for (const v of res.value.vehicles) {
          nextVehicles.push({
            id: v.id,
            latitude: v.latitude,
            longitude: v.longitude,
            color: line.color,
            label: `Ligne ${line.code}`,
            sharers: v.sharers,
          });
        }
      });
      setCounts(nextCounts);
      setVehicles(nextVehicles);
      setUpdatedAt(new Date());
    };

    const loadReports = async () => {
      try {
        const list = await api.reports();
        if (active) setReports(list);
      } catch {
        if (active) setReports((prev) => prev ?? []);
      }
    };

    void loadLive();
    void loadReports();
    const timer = setInterval(() => {
      void loadLive();
      void loadReports();
    }, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [status, lines]);

  const retry = useCallback(() => {
    setRefreshing(true);
    setStatus('loading');
    setReloadKey((k) => k + 1);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return lines;
    return lines.filter(
      (l) =>
        l.code.toLowerCase().includes(q) ||
        l.nameFr.toLowerCase().includes(q) ||
        l.governorate?.nameFr.toLowerCase().includes(q),
    );
  }, [lines, search]);

  const totalLive = Object.values(counts).reduce((a, b) => a + b, 0);
  const loading = status === 'loading';
  const isDemo = status === 'demo';

  const routes: MapRoute[] = useMemo(
    () =>
      lines.flatMap((line) =>
        line.directions
          .filter((d) => d.direction === 'OUTBOUND')
          .map((d) => ({
            id: d.id,
            color: line.color,
            coordinates: d.shape?.coordinates ?? [],
            opacity: 0.75,
          })),
      ),
    [lines],
  );

  const mapStops: MapStop[] = useMemo(
    () =>
      stops.map((s) => ({
        id: s.id,
        name: s.nameFr,
        latitude: s.latitude,
        longitude: s.longitude,
      })),
    [stops],
  );

  return (
    <div>
      {/* Héros */}
      <section className="relative overflow-hidden bg-gradient-to-br from-ink via-[#103655] to-ocean text-white">
        <div className="hero-grid pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/5 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-sun/10 blur-3xl" />

        <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip border border-white/20 bg-white/10 text-white/90">
              <Sparkles size={13} className="text-amber-300" />
              Mahdia · Ksour Essef · Salakta
            </span>
            <StatusPill status={status} database={health?.database ?? null} />
          </div>

          <h1 className="mt-5 max-w-2xl text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
            Savoir où est son bus, <span className="text-amber-300">grâce aux passagers</span>.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
            Un passager dans le bus partage sa position : elle devient la position du bus pour tout
            le monde. Retards, bus pleins, pannes : la communauté prévient en un geste.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/share" className="btn-primary bg-sun text-ink hover:bg-amber-400">
              <Radio size={18} /> Je suis dans le bus
            </Link>
            <Link
              href="/reports"
              className="inline-flex items-center gap-2 rounded-[0.85rem] border border-white/30 bg-white/10 px-5 py-3 font-semibold text-white transition hover:bg-white/20"
            >
              <ShieldAlert size={18} /> Signaler un problème
            </Link>
          </div>

          <dl className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-white/15 pt-6">
            <div>
              {loading ? (
                <StatSkeleton />
              ) : (
                <>
                  <dd className="stat-value text-2xl font-extrabold">{lines.length}</dd>
                  <dt className="text-xs text-white/70">
                    {isDemo ? `lignes (démo : ${DEMO_LINE_COUNT})` : 'lignes suivies'}
                  </dt>
                </>
              )}
            </div>
            <div>
              {loading ? (
                <StatSkeleton />
              ) : (
                <>
                  <dd className="stat-value text-2xl font-extrabold">{stops.length}</dd>
                  <dt className="text-xs text-white/70">
                    {isDemo ? `arrêts (démo : ${DEMO_STOP_COUNT})` : 'arrêts référencés'}
                  </dt>
                </>
              )}
            </div>
            <div>
              {loading ? (
                <StatSkeleton />
              ) : (
                <>
                  <dd className="stat-value flex items-center gap-2 text-2xl font-extrabold">
                    {totalLive}
                    {totalLive > 0 ? (
                      <span className="h-2 w-2 animate-pulse rounded-full bg-mint" />
                    ) : null}
                  </dd>
                  <dt className="text-xs text-white/70">bus en direct</dt>
                </>
              )}
            </div>
          </dl>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
        {isDemo ? (
          <Notice
            tone="offline"
            title="Service momentanément indisponible"
            onRetry={retry}
            retrying={refreshing}
          >
            Les bus en direct et les signalements ne peuvent pas être chargés pour l&apos;instant.
            Les lignes et les arrêts affichés ci-dessous sont un aperçu du réseau de démonstration ;
            aucune position n&apos;est simulée.
          </Notice>
        ) : health && !health.database ? (
          <Notice tone="warning" title="Base de données indisponible">
            L&apos;API répond mais les données ne peuvent pas être lues. Les informations affichées
            peuvent être incomplètes.
          </Notice>
        ) : null}

        {/* Carte d'ensemble */}
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl font-extrabold text-ink">Le réseau en un coup d&apos;œil</h2>
              <p className="text-sm text-ink-soft">
                Tracés des lignes et bus actuellement partagés
              </p>
            </div>
            <span className="chip bg-white text-ink-soft shadow-sm">
              <Bus size={14} className="text-ocean" />
              {loading ? '…' : `${totalLive} bus actif${totalLive > 1 ? 's' : ''}`}
            </span>
          </div>
          <div className="card overflow-hidden p-1.5">
            <div className="h-[380px] overflow-hidden rounded-[0.9rem]">
              {loading ? (
                <MapSkeleton />
              ) : (
                <MapPanel routes={routes} stops={mapStops} vehicles={vehicles} />
              )}
            </div>
          </div>
        </section>

        {/* Lignes */}
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold text-ink">Lignes et horaires</h2>
              <p className="text-sm text-ink-soft">
                Choisissez une ligne pour voir son tracé, ses arrêts et ses bus
              </p>
            </div>
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <label className="relative flex-1 sm:w-72">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher une ligne…"
                  aria-label="Rechercher une ligne"
                  className="input pl-9"
                />
              </label>
              <button
                type="button"
                onClick={retry}
                disabled={refreshing}
                title={updatedAt ? `Mis à jour à ${clockOf(updatedAt)}` : 'Actualiser'}
                className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl border border-ink/15 bg-white text-ink-soft transition hover:bg-sand hover:text-ink disabled:opacity-60"
              >
                <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <LineCardSkeleton key={i} />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="card flex flex-col items-center gap-2 p-10 text-center">
              <Search size={26} className="text-ink-soft/60" />
              <p className="font-semibold text-ink">
                {search ? `Aucune ligne ne correspond à « ${search} »` : 'Aucune ligne disponible'}
              </p>
              <p className="text-sm text-ink-soft">
                {search
                  ? 'Essayez un numéro de ligne, une destination ou une ville.'
                  : 'Le réseau ne contient encore aucune ligne publiée.'}
              </p>
              {search ? (
                <button type="button" onClick={() => setSearch('')} className="btn-secondary mt-1">
                  Effacer la recherche
                </button>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {filtered.map((line) => (
                <LineCard
                  key={line.id}
                  line={line}
                  vehicleCount={counts[line.id] ?? 0}
                  demo={isDemo}
                />
              ))}
            </div>
          )}
        </section>

        {/* Signalements récents */}
        <section>
          <div className="mb-4 flex items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl font-extrabold text-ink">Signalements récents</h2>
              <p className="text-sm text-ink-soft">
                Confirmez ou infirmez les alertes de la communauté
              </p>
            </div>
            <Link
              href="/reports"
              className="inline-flex items-center gap-1 text-sm font-semibold text-ocean hover:underline"
            >
              Tout voir <ArrowRight size={15} />
            </Link>
          </div>

          {loading || (status === 'ready' && reports === null) ? (
            <div className="grid gap-4 md:grid-cols-2">
              <ReportCardSkeleton />
              <ReportCardSkeleton />
            </div>
          ) : !reports || reports.length === 0 ? (
            <div className="card flex flex-col items-center gap-2 p-10 text-center">
              {isDemo ? (
                <CircleAlert size={28} className="text-amber-500" />
              ) : (
                <Users size={28} className="text-ocean/60" />
              )}
              <p className="font-semibold text-ink">
                {isDemo ? 'Signalements indisponibles' : 'Aucun signalement actif pour le moment'}
              </p>
              <p className="text-sm text-ink-soft">
                {isDemo
                  ? 'Réessayez quand le service sera de nouveau joignable.'
                  : 'Un bus n’est pas venu ? Prévenez les autres passagers.'}
              </p>
              {isDemo ? (
                <button type="button" onClick={retry} className="btn-secondary mt-1">
                  <RefreshCw size={15} /> Réessayer
                </button>
              ) : (
                <Link href="/reports" className="btn-primary mt-2">
                  Faire un signalement
                </Link>
              )}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {reports.slice(0, 4).map((report) => (
                <ReportCard
                  key={report.id}
                  report={report}
                  lineName={lines.find((l) => l.id === report.lineId)?.nameFr}
                />
              ))}
            </div>
          )}
        </section>

        {updatedAt && !loading ? (
          <p className="text-center text-xs text-ink-soft">
            Dernière mise à jour : {clockOf(updatedAt)} · rafraîchissement automatique toutes les 5
            s
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Pastille d'état du service dans le héros. */
function StatusPill({ status, database }: { status: NetworkStatus; database: boolean | null }) {
  if (status === 'loading') {
    return (
      <span className="chip border border-white/20 bg-white/10 text-white/80">
        <span className="skeleton skeleton-dark h-2 w-2 rounded-full" />
        Connexion au service…
      </span>
    );
  }

  if (status === 'demo') {
    return (
      <span className="chip border border-amber-300/40 bg-amber-400/15 text-amber-200">
        <span className="h-2 w-2 rounded-full bg-amber-300" />
        Service indisponible · aperçu démo
      </span>
    );
  }

  if (database === false) {
    return (
      <span className="chip border border-amber-300/40 bg-amber-400/15 text-amber-200">
        <span className="h-2 w-2 rounded-full bg-amber-300" />
        API en ligne · base indisponible
      </span>
    );
  }

  return (
    <span className="chip border border-mint/30 bg-mint/15 text-emerald-100">
      <span className="h-2 w-2 animate-pulse rounded-full bg-mint" />
      En direct · données à jour
    </span>
  );
}
