'use client';

import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';

import 'leaflet/dist/leaflet.css';

export interface MapRoute {
  id: string;
  color: string;
  /** Coordonnées GeoJSON [longitude, latitude]. */
  coordinates: [number, number][];
  opacity?: number;
}

export interface MapStop {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  minutesFromStart?: number;
}

export interface MapVehicle {
  id: string;
  latitude: number;
  longitude: number;
  color?: string;
  label?: string;
  sharers?: number;
}

export interface MapCanvasProps {
  routes?: MapRoute[];
  stops?: MapStop[];
  vehicles?: MapVehicle[];
  userPosition?: { latitude: number; longitude: number } | null;
  center?: [number, number];
  zoom?: number;
  className?: string;
}

const DEFAULT_CENTER: [number, number] = [35.47, 11.02];

function FitToContent({ routes, stops }: { routes: MapRoute[]; stops: MapStop[] }) {
  const map = useMap();
  const key = `${routes.length}:${routes[0]?.coordinates.length ?? 0}:${routes[0]?.coordinates[0]?.join(',') ?? ''}:${stops.length}`;

  useEffect(() => {
    const points: [number, number][] = [];
    for (const r of routes) {
      for (const [lng, lat] of r.coordinates) points.push([lat, lng]);
    }
    for (const s of stops) points.push([s.latitude, s.longitude]);
    if (points.length >= 2) {
      map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 14 });
    } else if (points.length === 1) {
      map.setView(points[0], 13);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);

  return null;
}

export default function MapCanvas({
  routes = [],
  stops = [],
  vehicles = [],
  userPosition = null,
  center = DEFAULT_CENTER,
  zoom = 12,
  className = '',
}: MapCanvasProps) {
  const busIcon = useMemo(
    () =>
      L.divIcon({
        className: 'buslive-div-icon',
        html: '<div class="bus-marker">🚌</div>',
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      }),
    [],
  );
  const userIcon = useMemo(
    () =>
      L.divIcon({
        className: 'buslive-div-icon',
        html: '<div class="user-marker"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      }),
    [],
  );

  return (
    <MapContainer
      center={center}
      zoom={zoom}
      scrollWheelZoom
      className={`buslive-map ${className}`}
      attributionControl={false}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution="&copy; OpenStreetMap"
      />
      <FitToContent routes={routes} stops={stops} />

      {routes.map((route) =>
        route.coordinates.length >= 2 ? (
          <Polyline
            key={route.id}
            positions={route.coordinates.map(([lng, lat]) => [lat, lng] as [number, number])}
            pathOptions={{
              color: route.color,
              weight: 6,
              opacity: route.opacity ?? 0.9,
              lineCap: 'round',
              lineJoin: 'round',
            }}
          />
        ) : null,
      )}

      {stops.map((stop) => (
        <CircleMarker
          key={stop.id}
          center={[stop.latitude, stop.longitude]}
          radius={5}
          pathOptions={{ color: '#0e7490', weight: 2.5, fillColor: '#ffffff', fillOpacity: 1 }}
        >
          <Popup>
            <strong>{stop.name}</strong>
            {stop.minutesFromStart !== undefined ? (
              <div className="text-xs text-slate-500">
                +{stop.minutesFromStart} min depuis le terminus
              </div>
            ) : null}
          </Popup>
        </CircleMarker>
      ))}

      {vehicles.map((v) => (
        <Marker key={v.id} position={[v.latitude, v.longitude]} icon={busIcon}>
          <Popup>
            <strong>{v.label || 'Bus en direct'}</strong>
            <div className="text-xs text-slate-500">
              Position partagée par {v.sharers ?? 1} passager{(v.sharers ?? 1) > 1 ? 's' : ''}
            </div>
          </Popup>
        </Marker>
      ))}

      {userPosition ? (
        <Marker position={[userPosition.latitude, userPosition.longitude]} icon={userIcon}>
          <Popup>Votre position</Popup>
        </Marker>
      ) : null}
    </MapContainer>
  );
}
