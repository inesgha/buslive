/**
 * Seed du backend web BusLive (démo Mahdia / Ksour Essef).
 * Données de test — coordonnées et horaires approximatifs.
 *
 * Usage : pnpm --filter @buslive/web-backend db:seed
 */
import { hash } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { timeToMinutes } from '@buslive/shared';
import { PrismaClient } from '../src/generated/prisma/client';

// Prisma 7 : la connexion passe par un « driver adapter » (pilote « pg »).
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL est requis pour lancer le seed.');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

// --- Données de démonstration (sous-ensemble du réseau Mahdia) ---------------

const GOVERNORATE = { code: 'TN-53', nameFr: 'Mahdia', nameAr: 'المهدية' };

const LOCALITIES = [
  { code: 'mahdia', nameFr: 'Mahdia', nameAr: 'المهدية' },
  { code: 'rejiche', nameFr: 'Rejiche', nameAr: 'رجيش' },
  { code: 'ksour-essef', nameFr: 'Ksour Essef', nameAr: 'قصور الساف' },
  { code: 'salakta', nameFr: 'Salakta', nameAr: 'سلقطة' },
];

const OPERATOR = { code: 'DEMO', name: 'Opérateur de démonstration' };

const STOPS: {
  code: string;
  localityCode: string;
  nameFr: string;
  nameAr: string;
  latitude: number;
  longitude: number;
}[] = [
  {
    code: 'mahdia-gare-routiere',
    localityCode: 'mahdia',
    nameFr: 'Mahdia – Gare routière',
    nameAr: 'المهدية – المحطة البرية',
    latitude: 35.4978,
    longitude: 11.0473,
  },
  {
    code: 'mahdia-centre-ville',
    localityCode: 'mahdia',
    nameFr: 'Mahdia – Centre-ville',
    nameAr: 'المهدية – وسط المدينة',
    latitude: 35.5036,
    longitude: 11.056,
  },
  {
    code: 'mahdia-skifa-kahla',
    localityCode: 'mahdia',
    nameFr: 'Skifa El Kahla',
    nameAr: 'السقيفة الكحلة',
    latitude: 35.5031,
    longitude: 11.0647,
  },
  {
    code: 'mahdia-cap-afrique',
    localityCode: 'mahdia',
    nameFr: 'Cap Afrique',
    nameAr: 'رأس إفريقيا',
    latitude: 35.4993,
    longitude: 11.0727,
  },
  {
    code: 'mahdia-hopital',
    localityCode: 'mahdia',
    nameFr: 'Hôpital Tahar Sfar',
    nameAr: 'مستشفى الطاهر صفر',
    latitude: 35.5088,
    longitude: 11.0441,
  },
  {
    code: 'mahdia-hiboun',
    localityCode: 'mahdia',
    nameFr: 'Hiboun',
    nameAr: 'هيبون',
    latitude: 35.517,
    longitude: 11.0392,
  },
  {
    code: 'mahdia-zone-touristique',
    localityCode: 'mahdia',
    nameFr: 'Zone touristique',
    nameAr: 'المنطقة السياحية',
    latitude: 35.529,
    longitude: 11.0262,
  },
  {
    code: 'mahdia-sidi-messaoud',
    localityCode: 'mahdia',
    nameFr: 'Sidi Messaoud',
    nameAr: 'سيدي مسعود',
    latitude: 35.5236,
    longitude: 11.0121,
  },
  {
    code: 'rejiche-centre',
    localityCode: 'rejiche',
    nameFr: 'Rejiche – Centre',
    nameAr: 'رجيش – المركز',
    latitude: 35.4705,
    longitude: 11.0336,
  },
  {
    code: 'ksour-essef-station',
    localityCode: 'ksour-essef',
    nameFr: 'Ksour Essef – Station',
    nameAr: 'قصور الساف – المحطة',
    latitude: 35.4207,
    longitude: 10.9889,
  },
  {
    code: 'ksour-essef-centre',
    localityCode: 'ksour-essef',
    nameFr: 'Ksour Essef – Centre',
    nameAr: 'قصور الساف – المركز',
    latitude: 35.4181,
    longitude: 10.9947,
  },
  {
    code: 'ksour-essef-lycee',
    localityCode: 'ksour-essef',
    nameFr: 'Ksour Essef – Lycée',
    nameAr: 'قصور الساف – المعهد الثانوي',
    latitude: 35.4149,
    longitude: 11.0012,
  },
  {
    code: 'salakta-centre',
    localityCode: 'salakta',
    nameFr: 'Salakta – Centre',
    nameAr: 'سلقطة – المركز',
    latitude: 35.3937,
    longitude: 11.042,
  },
  {
    code: 'salakta-plage',
    localityCode: 'salakta',
    nameFr: 'Salakta – Plage',
    nameAr: 'سلقطة – الشاطئ',
    latitude: 35.3912,
    longitude: 11.0465,
  },
];

interface StopRef {
  code: string;
  minutesFromStart: number;
}
interface DirData {
  headsignFr: string;
  headsignAr: string;
  stops: StopRef[];
  departures: Record<string, number[]>;
}
interface LineData {
  code: string;
  nameFr: string;
  nameAr: string;
  type: 'URBAN' | 'SUBURBAN' | 'INTERCITY';
  color: string;
  outbound: DirData;
  inbound: { headsignFr: string; headsignAr: string; departures: Record<string, number[]> };
}

type CalendarSeed = {
  code: string;
  nameFr: string;
  nameAr: string;
  monday: boolean;
  tuesday: boolean;
  wednesday: boolean;
  thursday: boolean;
  friday: boolean;
  saturday: boolean;
  sunday: boolean;
  startDate: Date | null;
  endDate: Date | null;
  priority: number;
};

/** Calendriers de service : un booléen par jour, comme dans le schéma Prisma. */
function calendar(code: string, nameFr: string, nameAr: string, days: string[]): CalendarSeed {
  return {
    code,
    nameFr,
    nameAr,
    monday: days.includes('monday'),
    tuesday: days.includes('tuesday'),
    wednesday: days.includes('wednesday'),
    thursday: days.includes('thursday'),
    friday: days.includes('friday'),
    saturday: days.includes('saturday'),
    sunday: days.includes('sunday'),
    startDate: null,
    endDate: null,
    priority: 0,
  };
}

const CALENDARS: CalendarSeed[] = [
  calendar('SEMAINE', 'Semaine (lundi–vendredi)', 'أيام الأسبوع', [
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
  ]),
  calendar('SAMEDI', 'Samedi', 'السبت', ['saturday']),
  calendar('DIMANCHE', 'Dimanche', 'الأحد', ['sunday']),
];

const LINES: LineData[] = [
  {
    code: '1',
    nameFr: 'Gare routière – Cap Afrique',
    nameAr: 'المحطة البرية – رأس إفريقيا',
    type: 'URBAN',
    color: '#1D4ED8',
    outbound: {
      headsignFr: 'vers Cap Afrique',
      headsignAr: 'نحو رأس إفريقيا',
      stops: [
        ['mahdia-gare-routiere', 0],
        ['mahdia-centre-ville', 4],
        ['mahdia-skifa-kahla', 8],
        ['mahdia-cap-afrique', 12],
      ].map(([code, m]) => ({ code, minutesFromStart: m })),
      departures: {
        SEMAINE: every('06:00', '20:00', 20),
        SAMEDI: every('07:00', '19:00', 30),
        DIMANCHE: every('07:00', '19:00', 60),
      },
    },
    inbound: {
      headsignFr: 'vers Gare routière',
      headsignAr: 'نحو المحطة البرية',
      departures: {
        SEMAINE: every('06:10', '20:10', 20),
        SAMEDI: every('07:15', '19:15', 30),
        DIMANCHE: every('07:20', '19:20', 60),
      },
    },
  },
  {
    code: '2',
    nameFr: 'Gare routière – Sidi Messaoud',
    nameAr: 'المحطة البرية – سيدي مسعود',
    type: 'URBAN',
    color: '#7C3AED',
    outbound: {
      headsignFr: 'vers Sidi Messaoud',
      headsignAr: 'نحو سيدي مسعود',
      stops: [
        ['mahdia-gare-routiere', 0],
        ['mahdia-hopital', 5],
        ['mahdia-hiboun', 10],
        ['mahdia-zone-touristique', 16],
        ['mahdia-sidi-messaoud', 22],
      ].map(([code, m]) => ({ code, minutesFromStart: m })),
      departures: { SEMAINE: every('06:30', '19:30', 30), SAMEDI: every('07:00', '19:00', 60) },
    },
    inbound: {
      headsignFr: 'vers Gare routière',
      headsignAr: 'نحو المحطة البرية',
      departures: { SEMAINE: every('07:00', '20:00', 30), SAMEDI: every('07:30', '19:30', 60) },
    },
  },
  {
    code: '10',
    nameFr: 'Mahdia – Ksour Essef',
    nameAr: 'المهدية – قصور الساف',
    type: 'SUBURBAN',
    color: '#0E7490',
    outbound: {
      headsignFr: 'vers Ksour Essef',
      headsignAr: 'نحو قصور الساف',
      stops: [
        ['mahdia-gare-routiere', 0],
        ['rejiche-centre', 12],
        ['ksour-essef-station', 27],
        ['ksour-essef-centre', 30],
        ['ksour-essef-lycee', 34],
      ].map(([code, m]) => ({ code, minutesFromStart: m })),
      departures: {
        SEMAINE: at(
          '06:00',
          '07:00',
          '08:30',
          '10:00',
          '12:00',
          '13:30',
          '15:00',
          '17:00',
          '18:30',
        ),
        SAMEDI: at('07:00', '09:00', '12:00', '15:00', '18:00'),
        DIMANCHE: at('08:00', '12:00', '17:00'),
      },
    },
    inbound: {
      headsignFr: 'vers Mahdia',
      headsignAr: 'نحو المهدية',
      departures: {
        SEMAINE: at(
          '06:30',
          '07:30',
          '09:15',
          '11:00',
          '12:45',
          '14:15',
          '16:00',
          '17:45',
          '19:15',
        ),
        SAMEDI: at('07:45', '10:00', '13:00', '16:00', '19:00'),
        DIMANCHE: at('09:00', '13:00', '18:00'),
      },
    },
  },
  {
    code: '11',
    nameFr: 'Ksour Essef – Salakta',
    nameAr: 'قصور الساف – سلقطة',
    type: 'SUBURBAN',
    color: '#BE185D',
    outbound: {
      headsignFr: 'vers Salakta',
      headsignAr: 'نحو سلقطة',
      stops: [
        ['ksour-essef-centre', 0],
        ['salakta-centre', 10],
        ['salakta-plage', 13],
      ].map(([code, m]) => ({ code, minutesFromStart: m })),
      departures: {
        SEMAINE: at('07:00', '09:00', '12:00', '15:00', '17:30'),
        SAMEDI: at('08:00', '12:00', '16:00'),
      },
    },
    inbound: {
      headsignFr: 'vers Ksour Essef',
      headsignAr: 'نحو قصور الساف',
      departures: {
        SEMAINE: at('07:30', '09:30', '12:30', '15:30', '18:00'),
        SAMEDI: at('08:30', '12:30', '16:30'),
      },
    },
  },
];

function every(from: string, to: string, step: number): number[] {
  const out: number[] = [];
  for (let m = timeToMinutes(from); m <= timeToMinutes(to); m += step) out.push(m);
  return out;
}
function at(...times: string[]): number[] {
  return times.map(timeToMinutes);
}

function geoJsonLine(stopCodes: string[]): { coordinates: [number, number][] } {
  return {
    type: 'LineString',
    coordinates: stopCodes.map((code) => {
      const s = STOPS.find((x) => x.code === code)!;
      return [s.longitude, s.latitude] as [number, number];
    }),
  };
}

async function main(): Promise<void> {
  console.log('🌱 Seed du backend web BusLive…');

  await prisma.governorate.upsert({
    where: { code: GOVERNORATE.code },
    update: { ...GOVERNORATE, isActive: true },
    create: { ...GOVERNORATE, isActive: true },
  });
  const gov = await prisma.governorate.findUniqueOrThrow({ where: { code: GOVERNORATE.code } });

  for (const loc of LOCALITIES) {
    await prisma.locality.upsert({
      where: { code: loc.code },
      update: { governorateId: gov.id, nameFr: loc.nameFr, nameAr: loc.nameAr },
      create: { code: loc.code, governorateId: gov.id, nameFr: loc.nameFr, nameAr: loc.nameAr },
    });
  }
  const localities = await prisma.locality.findMany({ where: { governorateId: gov.id } });
  const localityId = (code: string) => localities.find((l) => l.code === code)!.id;

  await prisma.operator.upsert({
    where: { code: OPERATOR.code },
    update: { name: OPERATOR.name },
    create: { ...OPERATOR },
  });
  const operator = await prisma.operator.findUniqueOrThrow({ where: { code: OPERATOR.code } });

  for (const s of STOPS) {
    await prisma.stop.upsert({
      where: { code: s.code },
      update: {
        governorateId: gov.id,
        localityId: localityId(s.localityCode),
        nameFr: s.nameFr,
        nameAr: s.nameAr,
        latitude: s.latitude,
        longitude: s.longitude,
        status: 'ACTIVE',
      },
      create: {
        code: s.code,
        governorateId: gov.id,
        localityId: localityId(s.localityCode),
        nameFr: s.nameFr,
        nameAr: s.nameAr,
        latitude: s.latitude,
        longitude: s.longitude,
        status: 'ACTIVE',
      },
    });
  }
  const stops = await prisma.stop.findMany({});
  const stopId = (code: string) => stops.find((s) => s.code === code)!.id;

  for (const cal of CALENDARS) {
    await prisma.serviceCalendar.upsert({
      where: { code: cal.code },
      update: cal,
      create: cal,
    });
  }
  const calendars = await prisma.serviceCalendar.findMany({});
  const calendarId = (code: string) => calendars.find((c) => c.code === code)!.id;

  // Lignes + directions + arrêts + départs.
  for (const line of LINES) {
    const created = await prisma.line.upsert({
      where: { governorateId_code: { governorateId: gov.id, code: line.code } },
      update: {
        nameFr: line.nameFr,
        nameAr: line.nameAr,
        type: line.type,
        color: line.color,
        operatorId: operator.id,
        status: 'ACTIVE',
      },
      create: {
        code: line.code,
        governorateId: gov.id,
        operatorId: operator.id,
        nameFr: line.nameFr,
        nameAr: line.nameAr,
        type: line.type,
        color: line.color,
        status: 'ACTIVE',
      },
    });

    const directions: { dir: 'OUTBOUND' | 'INBOUND'; data: DirData }[] = [
      { dir: 'OUTBOUND', data: line.outbound },
      { dir: 'INBOUND', data: makeInbound(line) },
    ];

    for (const { dir, data } of directions) {
      const stopCodes = data.stops.map((s) => s.code);
      const shape = geoJsonLine(stopCodes);
      const direction = await prisma.lineDirection.upsert({
        where: { lineId_direction: { lineId: created.id, direction: dir } },
        update: { headsignFr: data.headsignFr, headsignAr: data.headsignAr, shape },
        create: {
          lineId: created.id,
          direction: dir,
          headsignFr: data.headsignFr,
          headsignAr: data.headsignAr,
          shape,
        },
      });

      // Arrêts (séquencés) avec temps depuis le terminus.
      for (let i = 0; i < data.stops.length; i += 1) {
        const ref = data.stops[i]!;
        await prisma.lineStop.upsert({
          where: { directionId_sequence: { directionId: direction.id, sequence: i + 1 } },
          update: { stopId: stopId(ref.code), minutesFromStart: ref.minutesFromStart },
          create: {
            directionId: direction.id,
            sequence: i + 1,
            stopId: stopId(ref.code),
            minutesFromStart: ref.minutesFromStart,
          },
        });
      }

      // Départs par calendrier.
      for (const [calCode, minutes] of Object.entries(data.departures)) {
        const cid = calendarId(calCode);
        if (!cid) continue;
        for (const m of minutes) {
          await prisma.departure.upsert({
            where: {
              directionId_calendarId_departureMinutes: {
                directionId: direction.id,
                calendarId: cid,
                departureMinutes: m,
              },
            },
            update: {},
            create: { directionId: direction.id, calendarId: cid, departureMinutes: m },
          });
        }
      }
    }
  }

  // Utilisateurs de démonstration.
  const demoPassword = await hash('Demo1234');
  await prisma.user.upsert({
    where: { email: 'demo@buslive.app' },
    update: {
      passwordHash: demoPassword,
      displayName: 'Démo BusLive',
      role: 'ADMIN',
      locale: 'fr',
    },
    create: {
      email: 'demo@buslive.app',
      passwordHash: demoPassword,
      displayName: 'Démo BusLive',
      role: 'ADMIN',
      locale: 'fr',
    },
  });
  await prisma.user.upsert({
    where: { email: 'user@buslive.app' },
    update: { passwordHash: demoPassword, displayName: 'Utilisateur', role: 'USER', locale: 'fr' },
    create: {
      email: 'user@buslive.app',
      passwordHash: demoPassword,
      displayName: 'Utilisateur',
      role: 'USER',
      locale: 'fr',
    },
  });

  console.log('✅ Seed terminé.');
  console.log(
    '   Comptes de démo : demo@buslive.app / Demo1234 (admin), user@buslive.app / Demo1234',
  );
}

/** L’aller-retour : mêmes arrêts en sens inverse, temps déduit de l’aller. */
function makeInbound(line: LineData) {
  const out = line.outbound.stops;
  const total = Math.max(...out.map((s) => s.minutesFromStart));
  const reversed = [...out].reverse().map((s) => ({
    code: s.code,
    minutesFromStart: total - s.minutesFromStart,
  }));
  return {
    headsignFr: line.inbound.headsignFr,
    headsignAr: line.inbound.headsignAr,
    stops: reversed,
    departures: line.inbound.departures,
  };
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
