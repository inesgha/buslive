'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Clock, Crosshair, Flag, MapPin, Radio, RefreshCw, Users } from 'lucide-react';

import MapPanel, { type MapRoute, type MapStop, type MapVehicle } from '@/components/MapPanel';
import Notice from '@/components/Notice';
import ReportCard from '@/components/ReportCard';
import { LineDetailSkeleton, ReportCardSkeleton } from '@/components/Skeleton';
import { api } from '@/lib/api';
import { DEMO_LINES } from '@/lib/demo-data';
import { formatDuration, formatRelative, minutesToClock, todayIsoDate } from '@/lib/format';
import type { Line, Report, Trip, Vehicle } from '@/lib/types';

export default function LineDetailPage() {
  const params = useParams<{ id: string }>();
  const lineId = params.id;

  const [line, setLine] = useState<Line | null>(null);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'demo' | 'missing'>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  // `line` peut encore décrire l'identifiant précédent après une navigation.
  const viewState = line?.id === lineId ? loadState : 'loading';
  const offline = viewState === 'demo';
  const [rawDirectionId, setRawDirectionId] = useState<string>('');
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [userPosition, setUserPosition] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [geoError, setGeoError] = useState<string | null>(null);

  const directionId = rawDirectionId || line?.directions[0]?.id || '';
  const direction = line?.directions.find((d) => d.id === directionId) ?? line?.directions[0];

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await api.line(lineId);
        if (!active) return;
        setLine(data);
        setLoadState('ready');
      } catch {
        if (!active) return;
        const demo = DEMO_LINES.find((l) => l.id === lineId);
        setLine(demo ?? null);
        setLoadState(demo ? 'demo' : 'missing');
      }
    })();
    return () => {
      active = false;
    };
  }, [lineId, reloadKey]);

  // Bus en direct (3 s) et signalements (15 s).
  useEffect(() => {
    if (!line) return;
    let active = true;
    const loadVehicles = async () => {
      try {
        const res = await api.vehicles(line.id);
        if (active) setVehicles(res.vehicles);
      } catch {
        // L'état précédent reste affiché.
      }
    };
    const loadReports = async () => {
      try {
        const res = await api.reports({ lineId: line.id });
        if (active) setReports(res);
      } catch {
        // Silencieux.
      }
    };
    void loadVehicles();
    void loadReports();
    const vTimer = setInterval(() => void loadVehicles(), 3000);
    const rTimer = setInterval(() => void loadReports(), 15000);
    return () => {
      active = false;
      clearInterval(vTimer);
      clearInterval(rTimer);
    };
  }, [line]);

  useEffect(() => {
    if (!directionId) return;
    let active = true;
    api
      .trips(directionId, todayIsoDate())
      .then((res) => {
        if (active) setTrips(res.trips);
      })
      .catch(() => {
        if (active) setTrips([]);
      });
    return () => {
      active = false;
    };
  }, [directionId]);

  const routes = useMemo<MapRoute[]>(() => {
    if (!line || !direction) return [];
    return [
      {
        id: direction.id,
        color: line.color,
        coordinates: direction.shape?.coordinates ?? [],
      },
    ];
  }, [line, direction]);

  const mapStops = useMemo<MapStop[]>(
    () =>
      (direction?.stops ?? []).map((s) => ({
        id: s.stop.id,
        name: s.stop.nameFr,
        latitude: s.stop.latitude,
        longitude: s.stop.longitude,
        minutesFromStart: s.minutesFromStart,
      })),
    [direction],
  );

  const mapVehicles: MapVehicle[] = useMemo(
    () =>
      vehicles
        .filter((v) => !directionId || v.directionId === directionId)
        .map((v) => ({
          id: v.id,
          latitude: v.latitude,
          longitude: v.longitude,
          color: line?.color,
          label: `Ligne ${line?.code ?? ''} · +${formatDuration(v.progressMinutes)}`,
          sharers: v.sharers,
        })),
    [vehicles, directionId, line],
  );

  const nextDepartures = useMemo(() => {
    const now = new Date();
    const current = now.getHours() * 60 + now.getMinutes();
    return trips
      .flatMap((t) => t.stopTimes ?? [])
      .map((st) => st.arrivalMinutes)
      .filter((m) => m >= current - 2)
      .sort((a, b) => a - b)
      .filter((m, i, arr) => arr.indexOf(m) === i)
      .slice(0, 8);
  }, [trips]);

  const locateMe = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('La géolocalisation n’est pas disponible sur ce navigateur.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserPosition({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => setGeoError('Position refusée ou indisponible.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  if (viewState === 'loading') {
    return (
      <div aria-busy="true" aria-live="polite">
        <span className="sr-only">Chargement de la ligne…</span>
        <LineDetailSkeleton />
      </div>
    );
  }

  if (!line) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold">Ligne introuvable</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Cette ligne n&apos;existe pas ou le service est momentanément indisponible.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setLoadState('loading');
              setReloadKey((k) => k + 1);
            }}
            className="btn-primary"
          >
            <RefreshCw size={16} /> Réessayer
          </button>
          <Link href="/" className="btn-secondary">
            <ArrowLeft size={16} /> Retour à l&apos;accueil
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ocean"
      >
        <ArrowLeft size={15} /> Toutes les lignes
      </Link>

      {offline ? (
        <Notice
          tone="offline"
          title="Aperçu de démonstration"
          onRetry={() => {
            setLoadState('loading');
            setReloadKey((k) => k + 1);
          }}
        >
          Le service ne répond pas : le tracé et les arrêts proviennent du jeu de démonstration.
          Aucune position en direct n&apos;est disponible.
        </Notice>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span
            className="grid h-14 min-w-14 place-items-center rounded-2xl px-3 text-2xl font-extrabold text-white shadow"
            style={{ backgroundColor: line.color }}
          >
            {line.code}
          </span>
          <div>
            <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">{line.nameFr}</h1>
            <p className="text-sm text-ink-soft">
              {line.governorate.nameFr} · {line.directions.length} sens ·{' '}
              {direction?.stops.length ?? 0} arrêts
            </p>
          </div>
        </div>
        <Link
          href={`/share?lineId=${line.id}${direction ? `&directionId=${direction.id}` : ''}`}
          className="btn-primary"
        >
          <Radio size={17} /> Je suis dans ce bus
        </Link>
      </div>

      {/* Sens de circulation */}
      <div className="flex flex-wrap gap-2">
        {line.directions.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setRawDirectionId(d.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              d.id === direction?.id ? 'bg-ink text-white' : 'bg-white text-ink-soft hover:bg-ink/5'
            }`}
          >
            {d.headsignFr}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="card overflow-hidden p-1.5">
          <div className="relative h-[460px] overflow-hidden rounded-[0.9rem]">
            <MapPanel
              routes={routes}
              stops={mapStops}
              vehicles={mapVehicles}
              userPosition={userPosition}
            />
            <button
              type="button"
              onClick={locateMe}
              title="Afficher ma position"
              className="absolute right-3 top-3 z-[400] grid h-10 w-10 place-items-center rounded-xl bg-white text-ocean shadow-md hover:bg-sand"
            >
              <Crosshair size={18} />
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs text-ink-soft">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-mint" />
              {mapVehicles.length} bus en direct sur ce sens
            </span>
            {geoError ? <span className="text-rose-700">{geoError}</span> : null}
          </div>
        </div>

        <div className="space-y-5">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-extrabold text-ink">
              <Users size={18} className="text-ocean" /> Passagers en direct
            </h2>
            {mapVehicles.length === 0 ? (
              <p className="mt-2 text-sm text-ink-soft">
                Personne ne partage encore sa position sur ce sens.{' '}
                <Link
                  href={`/share?lineId=${line.id}`}
                  className="font-semibold text-ocean hover:underline"
                >
                  Soyez le premier !
                </Link>
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {mapVehicles.map((v) => (
                  <li
                    key={v.id}
                    className="flex items-center justify-between rounded-xl bg-sand px-3 py-2 text-sm"
                  >
                    <span className="font-semibold">
                      🚌 Bus · {v.sharers ?? 1} passager{(v.sharers ?? 1) > 1 ? 's' : ''}
                    </span>
                    <span className="text-ink-soft">
                      +{formatDuration(vehicles.find((x) => x.id === v.id)?.progressMinutes ?? 0)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-extrabold text-ink">
              <Clock size={18} className="text-ocean" /> Prochains départs aujourd&apos;hui
            </h2>
            {nextDepartures.length === 0 ? (
              <p className="mt-2 text-sm text-ink-soft">
                Aucun départ à venir pour ce sens aujourd&apos;hui.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {nextDepartures.map((m) => (
                  <span
                    key={m}
                    className="rounded-lg bg-ocean/10 px-3 py-1.5 text-sm font-bold text-ocean"
                  >
                    {minutesToClock(m)}
                  </span>
                ))}
              </div>
            )}
          </section>

          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-extrabold text-ink">
              <MapPin size={18} className="text-ocean" /> Arrêts du parcours
            </h2>
            <ol className="mt-3 space-y-0">
              {(direction?.stops ?? []).map((s, i, arr) => (
                <li key={`${s.directionId}-${s.sequence}`} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full border-2 border-ocean bg-white" />
                    {i < arr.length - 1 ? (
                      <span className="h-full min-h-8 w-0.5 bg-ocean/25" />
                    ) : null}
                  </div>
                  <div className="pb-3 text-sm">
                    <div className="font-semibold text-ink">{s.stop.nameFr}</div>
                    <div className="text-xs text-ink-soft">
                      +{formatDuration(s.minutesFromStart)} depuis le terminus
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      {/* Signalements de la ligne */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-ink">
            <Flag size={19} className="text-ocean" /> Signalements sur cette ligne
          </h2>
          <Link href="/reports" className="text-sm font-semibold text-ocean hover:underline">
            Signaler un problème
          </Link>
        </div>
        {reports.length === 0 ? (
          viewState === 'ready' ? (
            <p className="card p-6 text-center text-sm text-ink-soft">
              Aucun signalement actif sur cette ligne.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <ReportCardSkeleton />
              <ReportCardSkeleton />
            </div>
          )
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {reports.map((r) => (
              <ReportCard key={r.id} report={r} lineName={`${line.code} – ${line.nameFr}`} />
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-ink-soft">
          Dernière mise à jour des bus : {formatRelative(vehicles[0]?.updatedAt)}
        </p>
      </section>
    </div>
  );
}
