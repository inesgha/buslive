/** DTOs alignés sur les réponses JSON de apps/web-backend (/api/v1). */

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: 'USER' | 'MODERATOR' | 'ADMIN';
  locale: 'fr' | 'ar';
  trustScore?: number;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface Governorate {
  id: string;
  code: string;
  nameFr: string;
  nameAr: string;
  isActive: boolean;
}

export interface Stop {
  id: string;
  code: string;
  governorateId: string;
  localityId?: string | null;
  nameFr: string;
  nameAr: string;
  latitude: number;
  longitude: number;
}

export interface LineStop {
  directionId: string;
  sequence: number;
  stopId: string;
  minutesFromStart: number;
  stop: Stop;
}

export interface Departure {
  id: string;
  directionId: string;
  calendarId: string;
  departureMinutes: number;
}

export interface LineDirection {
  id: string;
  lineId: string;
  direction: 'OUTBOUND' | 'INBOUND';
  headsignFr: string;
  headsignAr: string;
  /** GeoJSON LineString : { type:'LineString', coordinates:[lng,lat][] } */
  shape: { type?: string; coordinates: [number, number][] } | null;
  stops: LineStop[];
  departures?: Departure[];
  trips?: Trip[];
}

export interface Line {
  id: string;
  code: string;
  governorateId: string;
  operatorId?: string | null;
  nameFr: string;
  nameAr: string;
  type: 'URBAN' | 'SUBURBAN' | 'INTERCITY';
  color: string;
  status: string;
  governorate: Governorate;
  directions: LineDirection[];
}

export interface Trip {
  id: string;
  directionId: string;
  calendarId: string;
  startTime: string;
  serviceDays: string[];
  stopTimes?: {
    stopId: string;
    arrivalMinutes: number;
    stop?: Stop;
  }[];
}

export interface LiveVehicle {
  id: string;
  lineId: string;
  directionId: string;
  latitude: number;
  longitude: number;
  progressMinutes: number;
  sharers: number;
  updatedAt: string;
}

export type Vehicle = LiveVehicle;

export interface VehiclesResponse {
  lineId: string;
  vehicles: LiveVehicle[];
}

export interface CreateSessionResponse {
  sessionId: string;
  shareToken: string;
  shareUrl: string;
  lineId: string;
  directionId: string;
  distanceAlongMeters: number;
  progressMinutes: number;
  createdAt: string;
}

export interface PositionSample {
  latitude: number;
  longitude: number;
  accuracy: number;
  recordedAt: string;
}

export interface UpdatePositionsResponse {
  accepted: number;
  rejected: number;
  onRoute: boolean;
  progressMinutes: number;
  distanceAlongMeters: number;
  directionId: string;
}

export interface MySession {
  id: string;
  status: 'ACTIVE' | 'ENDED';
  shareToken: string;
  shareUrl: string;
  shareLabel: string | null;
  lineId: string;
  lineName: string;
  directionHeadsign: string;
  progressMinutes: number;
  lastPositionAt: string | null;
  startedAt: string;
}

export interface SharedSession {
  status: 'ACTIVE' | 'ENDED';
  lineId: string;
  directionId: string;
  shareLabel: string | null;
  locale: string;
  sharerName: string;
  startedAt: string;
  endedAt?: string | null;
  lastPositionAt?: string;
  latitude?: number;
  longitude?: number;
  progressMinutes?: number;
  line?: { name: string; color: string; headsign: string };
  stops?: {
    id: string;
    code: string;
    name: string;
    lat: number;
    lng: number;
    minutesFromStart: number;
  }[];
  shape?: { type?: string; coordinates: [number, number][] } | null;
}

export type ReportType = 'NOT_CAME' | 'PASSED' | 'FULL' | 'DELAYED' | 'BREAKDOWN' | 'STOP_MOVED';

export interface Report {
  id: string;
  type: ReportType;
  status: 'ACTIVE' | 'CONFIRMED' | 'REJECTED' | 'EXPIRED';
  lineId: string;
  directionId: string | null;
  stopId: string | null;
  delayMinutes: number | null;
  reporterDistanceMeters: number | null;
  confirmCount: number;
  denyCount: number;
  confirmWeight: number;
  denyWeight: number;
  myVote: 'CONFIRM' | 'DENY' | null;
  createdAt: string;
  expiresAt: string;
}
