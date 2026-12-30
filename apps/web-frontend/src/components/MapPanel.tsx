'use client';

import dynamic from 'next/dynamic';
import type { MapCanvasProps } from './MapCanvas';

export type { MapRoute, MapStop, MapVehicle } from './MapCanvas';

/** Leaflet utilise window : on ne le charge que côté navigateur. */
const MapCanvas = dynamic(() => import('./MapCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#e8f1f2] text-sm text-ink-soft">
      Chargement de la carte…
    </div>
  ),
});

export default function MapPanel(props: MapCanvasProps) {
  return <MapCanvas {...props} />;
}
