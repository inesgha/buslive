'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Clock, Radio, Share2, User } from 'lucide-react';

import MapPanel, { type MapRoute, type MapStop, type MapVehicle } from '@/components/MapPanel';
import Notice from '@/components/Notice';
import { ShareSkeleton } from '@/components/Skeleton';
import { api } from '@/lib/api';
import { formatDuration, formatRelative } from '@/lib/format';
import { usePolling } from '@/lib/use-polling';

export default function SharedPositionPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;

  const {
    data: session,
    error,
    loading,
  } = usePolling(() => api.sharedSession(token), 3000, [token]);

  const routes = useMemo<MapRoute[]>(() => {
    if (!session?.shape?.coordinates?.length) return [];
    return [
      {
        id: 'shared-route',
        color: session.line?.color || '#0e7490',
        coordinates: session.shape.coordinates,
      },
    ];
  }, [session]);

  const stops = useMemo<MapStop[]>(
    () =>
      (session?.stops ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        latitude: s.lat,
        longitude: s.lng,
        minutesFromStart: s.minutesFromStart,
      })),
    [session],
  );

  const vehicles = useMemo<MapVehicle[]>(() => {
    if (!session || session.status !== 'ACTIVE' || !session.latitude || !session.longitude)
      return [];
    return [
      {
        id: 'shared-bus',
        latitude: session.latitude,
        longitude: session.longitude,
        color: session.line?.color,
        label: session.line?.name ?? 'Bus partagé',
      },
    ];
  }, [session]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ocean"
      >
        <ArrowLeft size={15} /> Accueil
      </Link>

      {loading ? (
        <ShareSkeleton />
      ) : error || !session ? (
        <div className="card p-10 text-center">
          <h1 className="text-2xl font-extrabold">Partage introuvable</h1>
          <p className="mt-2 text-sm text-ink-soft">
            Ce lien n&apos;existe pas ou le partage a expiré. Demandez un nouveau lien au passager.
          </p>
          <Link href="/" className="btn-primary mt-5">
            Retour à l&apos;accueil
          </Link>
        </div>
      ) : session.status === 'ENDED' ? (
        <div className="card flex flex-col items-center gap-3 p-10 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-ink/5 text-ink-soft">
            <Clock size={28} />
          </span>
          <h1 className="text-2xl font-extrabold">Ce partage est terminé</h1>
          <p className="text-sm text-ink-soft">
            {session.line?.name ?? 'Le bus'} · partagé par {session.sharerName}
            {session.endedAt ? ` · arrêté ${formatRelative(session.endedAt)}` : ''}
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Link href="/" className="btn-primary">
              Voir les bus en direct
            </Link>
            <Link href="/share" className="btn-secondary">
              <Share2 size={16} /> Partager ma position
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                <span className="h-2 w-2 animate-pulse rounded-full bg-mint" /> En direct
              </div>
              <h1 className="mt-2 text-2xl font-extrabold text-ink sm:text-3xl">
                {session.line?.name ?? 'Position du bus'}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-ink-soft">
                <span className="inline-flex items-center gap-1">
                  <User size={14} /> Partagé par {session.sharerName}
                </span>
                {session.shareLabel ? <span>· « {session.shareLabel} »</span> : null}
                <span className="inline-flex items-center gap-1">
                  <Clock size={14} /> Mis à jour {formatRelative(session.lastPositionAt)}
                </span>
              </p>
            </div>
            <div className="card px-5 py-3 text-center">
              <div className="text-xl font-extrabold text-ocean">
                {formatDuration(session.progressMinutes ?? 0)}
              </div>
              <div className="text-[11px] text-ink-soft">d&apos;avancement sur le parcours</div>
            </div>
          </div>

          <div className="card overflow-hidden p-1.5">
            <div className="h-[460px] overflow-hidden rounded-[0.9rem]">
              <MapPanel routes={routes} stops={stops} vehicles={vehicles} />
            </div>
          </div>

          <Notice tone="info">
            <Radio size={14} className="mr-1 inline" />
            Cette page se met à jour automatiquement toutes les 3 secondes. La position est celle du
            passager qui partage son trajet ; elle disparaît à la fin du partage ou après 10 minutes
            d&apos;inactivité.
          </Notice>
        </>
      )}
    </div>
  );
}
