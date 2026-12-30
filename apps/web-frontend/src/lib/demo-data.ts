/**
 * Aperçu hors ligne du réseau de démonstration Mahdia / Ksour Essef.
 * Reproduit les lignes du seed (apps/web-backend/prisma/seed.ts) pour que
 * l'interface reste explorable quand l'API n'est pas encore démarrée.
 * Aucune donnée « live » n'est simulée : les bus et signalements restent vides.
 */
import type { Governorate, Line, LineDirection, LineStop, Stop } from './types';

export const DEMO_GOV: Governorate = {
  id: '00000000-0000-4000-8000-000000000053',
  code: 'TN-53',
  nameFr: 'Mahdia',
  nameAr: 'المهدية',
  isActive: true,
};

const RAW_STOPS: [string, string, number, number][] = [
  ['mahdia-gare-routiere', 'Mahdia – Gare routière', 35.4978, 11.0473],
  ['mahdia-centre-ville', 'Mahdia – Centre-ville', 35.5036, 11.056],
  ['mahdia-skifa-kahla', 'Skifa El Kahla', 35.5031, 11.0647],
  ['mahdia-cap-afrique', 'Cap Afrique', 35.4993, 11.0727],
  ['mahdia-hopital', 'Hôpital Tahar Sfar', 35.5088, 11.0441],
  ['mahdia-hiboun', 'Hiboun', 35.517, 11.0392],
  ['mahdia-zone-touristique', 'Zone touristique', 35.529, 11.0262],
  ['mahdia-sidi-messaoud', 'Sidi Messaoud', 35.5236, 11.0121],
  ['rejiche-centre', 'Rejiche – Centre', 35.4705, 11.0336],
  ['ksour-essef-station', 'Ksour Essef – Station', 35.4207, 10.9889],
  ['ksour-essef-centre', 'Ksour Essef – Centre', 35.4181, 10.9947],
  ['ksour-essef-lycee', 'Ksour Essef – Lycée', 35.4149, 11.0012],
  ['salakta-centre', 'Salakta – Centre', 35.3937, 11.042],
  ['salakta-plage', 'Salakta – Plage', 35.3912, 11.0465],
];

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

export const DEMO_STOPS: Stop[] = RAW_STOPS.map(([code, nameFr, latitude, longitude], i) => ({
  id: uuid(100 + i),
  code,
  governorateId: DEMO_GOV.id,
  localityId: null,
  nameFr,
  nameAr: nameFr,
  latitude,
  longitude,
}));

const stopByCode = new Map(DEMO_STOPS.map((s) => [s.code, s]));

function makeDirection(
  id: string,
  lineId: string,
  direction: 'OUTBOUND' | 'INBOUND',
  headsignFr: string,
  codes: [string, number][],
): LineDirection {
  const stops: LineStop[] = codes.map(([code, minutesFromStart], i) => ({
    directionId: id,
    sequence: i + 1,
    stopId: stopByCode.get(code)!.id,
    minutesFromStart,
    stop: stopByCode.get(code)!,
  }));
  return {
    id,
    lineId,
    direction,
    headsignFr,
    headsignAr: headsignFr,
    shape: {
      type: 'LineString',
      coordinates: stops.map((s) => [s.stop.longitude, s.stop.latitude] as [number, number]),
    },
    stops,
  };
}

const RAW_LINES: {
  code: string;
  nameFr: string;
  type: Line['type'];
  color: string;
  out: [string, [string, number][]];
}[] = [
  {
    code: '1',
    nameFr: 'Gare routière – Cap Afrique',
    type: 'URBAN',
    color: '#1D4ED8',
    out: [
      'vers Cap Afrique',
      [
        ['mahdia-gare-routiere', 0],
        ['mahdia-centre-ville', 4],
        ['mahdia-skifa-kahla', 8],
        ['mahdia-cap-afrique', 12],
      ],
    ],
  },
  {
    code: '2',
    nameFr: 'Gare routière – Sidi Messaoud',
    type: 'URBAN',
    color: '#7C3AED',
    out: [
      'vers Sidi Messaoud',
      [
        ['mahdia-gare-routiere', 0],
        ['mahdia-hopital', 5],
        ['mahdia-hiboun', 10],
        ['mahdia-zone-touristique', 16],
        ['mahdia-sidi-messaoud', 22],
      ],
    ],
  },
  {
    code: '10',
    nameFr: 'Mahdia – Ksour Essef',
    type: 'SUBURBAN',
    color: '#0E7490',
    out: [
      'vers Ksour Essef',
      [
        ['mahdia-gare-routiere', 0],
        ['rejiche-centre', 12],
        ['ksour-essef-station', 27],
        ['ksour-essef-centre', 30],
        ['ksour-essef-lycee', 34],
      ],
    ],
  },
  {
    code: '11',
    nameFr: 'Ksour Essef – Salakta',
    type: 'SUBURBAN',
    color: '#BE185D',
    out: [
      'vers Salakta',
      [
        ['ksour-essef-centre', 0],
        ['salakta-centre', 10],
        ['salakta-plage', 13],
      ],
    ],
  },
];

export const DEMO_LINES: Line[] = RAW_LINES.map((raw, idx) => {
  const lineId = uuid(200 + idx);
  const total = raw.out[1][raw.out[1].length - 1][1];
  const reversed: [string, number][] = [...raw.out[1]]
    .reverse()
    .map(([code, m]) => [code, total - m]);
  return {
    id: lineId,
    code: raw.code,
    governorateId: DEMO_GOV.id,
    operatorId: null,
    nameFr: raw.nameFr,
    nameAr: raw.nameFr,
    type: raw.type,
    color: raw.color,
    status: 'ACTIVE',
    governorate: DEMO_GOV,
    directions: [
      makeDirection(uuid(300 + idx * 2), lineId, 'OUTBOUND', raw.out[0], raw.out[1]),
      makeDirection(uuid(301 + idx * 2), lineId, 'INBOUND', 'vers le terminus inverse', reversed),
    ],
  };
});
