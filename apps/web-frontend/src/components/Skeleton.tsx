/**
 * Squelettes de chargement.
 *
 * Ils reprennent la forme exacte du contenu réel (mêmes hauteurs, même grille)
 * pour éviter le saut de mise en page quand les données arrivent. Tous sont
 * décoratifs : `aria-hidden` + un texte lisible par les lecteurs d'écran porté
 * par le conteneur appelant.
 */

export function Skeleton({ className = '', dark = false }: { className?: string; dark?: boolean }) {
  return <span aria-hidden className={`skeleton ${dark ? 'skeleton-dark' : ''} ${className}`} />;
}

/** Carte d'une ligne (accueil). */
export function LineCardSkeleton() {
  return (
    <div className="card flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <Skeleton className="h-11 w-11 rounded-xl" />
        <div className="flex flex-col items-end gap-1.5">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-3 w-14" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
      </div>
      <div className="flex items-center justify-between border-t border-ink/5 pt-3">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-3.5 w-3.5 rounded" />
      </div>
    </div>
  );
}

/** Ligne de statistique du héros. */
export function StatSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton dark className="h-7 w-12" />
      <Skeleton dark className="h-3 w-20" />
    </div>
  );
}

/** Bloc carte (Leaflet) en attente. */
export function MapSkeleton() {
  return (
    <div className="relative h-full w-full overflow-hidden rounded-[0.9rem] bg-[#e8f1f2]">
      <div className="absolute inset-0 opacity-60 [background-image:linear-gradient(rgb(11_33_54/6%)_1px,transparent_1px),linear-gradient(90deg,rgb(11_33_54/6%)_1px,transparent_1px)] [background-size:38px_38px]" />
      <Skeleton className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full" />
      <Skeleton className="absolute bottom-4 left-1/2 h-3 w-40 -translate-x-1/2" />
    </div>
  );
}

/** Carte de signalement. */
export function ReportCardSkeleton() {
  return (
    <div className="card space-y-3 p-5">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-6 w-28 rounded-full" />
        <Skeleton className="h-3 w-16" />
      </div>
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-3 w-1/3" />
      <div className="flex gap-2 border-t border-ink/5 pt-3">
        <Skeleton className="h-9 w-24 rounded-xl" />
        <Skeleton className="h-9 w-24 rounded-xl" />
      </div>
    </div>
  );
}

export function ReportListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {Array.from({ length: count }, (_, i) => (
        <ReportCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function LineGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <LineCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Page de détail d'une ligne (titre, carte et panneaux latéraux). */
export function LineDetailSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <Skeleton className="h-4 w-32" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Skeleton className="h-14 w-14 rounded-2xl" />
          <div className="space-y-2">
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-3.5 w-40" />
          </div>
        </div>
        <Skeleton className="h-11 w-44 rounded-[0.85rem]" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-9 w-40 rounded-xl" />
        <Skeleton className="h-9 w-40 rounded-xl" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="card overflow-hidden p-1.5">
          <div className="h-[460px] overflow-hidden rounded-[0.9rem]">
            <MapSkeleton />
          </div>
        </div>
        <div className="space-y-5">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="card space-y-3 p-5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-5/6" />
              <Skeleton className="h-3.5 w-2/3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Page de partage (carte + informations du bus). */
export function ShareSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-3.5 w-32" />
        </div>
        <Skeleton className="h-10 w-36 rounded-[0.85rem]" />
      </div>
      <div className="card overflow-hidden p-1.5">
        <div className="h-[420px] overflow-hidden rounded-[0.9rem]">
          <MapSkeleton />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-3 p-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-4/5" />
        </div>
        <div className="card space-y-3 p-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-3/5" />
        </div>
      </div>
    </div>
  );
}

/** Page générique (titre + contenu) en attente d'authentification ou de données. */
export function PageSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-12 sm:px-6" aria-hidden>
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-80" />
      <div className="card space-y-4 p-6">
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-11 w-40 rounded-[0.85rem]" />
      </div>
    </div>
  );
}
