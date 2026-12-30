import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';

import { PrismaService } from '../prisma/prisma.service';
import { NetworkService } from '../network/network.service';
import type { Env } from '../config/env.schema';
import {
  groupIntoVehicles,
  isSpeedPlausible,
  LIVE_RULES,
  progressMinutes,
  projectOnRoute,
  stopMilestones,
  type GeoPoint,
  type LiveVehicle,
  type SharerState,
} from '@buslive/shared';
import type { CreateSessionInput, UpdatePositionsInput } from './live.schemas';

const MAX_OUT_OF_WINDOW_REFUSALS = 3;

@Injectable()
export class LiveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly network: NetworkService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  // --- Création d'un partage -------------------------------------------------

  async createSession(userId: string, input: CreateSessionInput) {
    const nearest = await this.network.findNearestDirection(
      input.position.lat,
      input.position.lng,
      {
        lineId: input.lineId,
      },
    );
    const direction = await this.network.findDirectionById(nearest.directionId);
    const proj = await this.project(direction, input.position.lat, input.position.lng);

    const shareToken = randomUUID();
    const session = await this.prisma.liveSession.create({
      data: {
        userId,
        lineId: nearest.lineId,
        directionId: nearest.directionId,
        shareToken,
        shareLabel: input.label,
        locale: 'fr',
        lastLatitude: input.position.lat,
        lastLongitude: input.position.lng,
        lastPositionAt: new Date(),
        lastDistanceAlongMeters: proj.distanceAlongMeters,
        lastProgressMinutes: proj.progressMinutes,
        acceptedPositions: 1,
      },
    });

    return {
      sessionId: session.id,
      shareToken: session.shareToken,
      shareUrl: this.shareUrl(session.shareToken),
      lineId: session.lineId,
      directionId: session.directionId,
      distanceAlongMeters: proj.distanceAlongMeters,
      progressMinutes: proj.progressMinutes,
      createdAt: session.startedAt.toISOString(),
    };
  }

  // --- Réception des positions (DB-backed, pas de RAM) ----------------------

  async updatePositions(userId: string, input: UpdatePositionsInput) {
    const session = await this.prisma.liveSession.findUnique({
      where: { id: input.sessionId },
      include: {
        direction: { include: { stops: { include: { stop: true } } } },
      },
    });
    if (!session) throw new NotFoundException('Partage introuvable.');
    if (session.userId !== userId) throw new UnauthorizedException('Partage non autorisé.');
    if (session.status !== 'ACTIVE') throw new BadRequestException('Partage terminé.');

    const points = this.parseShape(session.direction.shape);
    const stops = session.direction.stops.map((s) => ({
      latitude: s.stop.latitude,
      longitude: s.stop.longitude,
      minutesFromStart: s.minutesFromStart,
    }));
    const milestones = stopMilestones(points, stops);

    const sorted = [...input.positions].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));

    let prev: { point: GeoPoint; at: number } | null = session.lastLatitude
      ? {
          point: { latitude: session.lastLatitude, longitude: session.lastLongitude! },
          at: session.lastPositionAt!.getTime(),
        }
      : null;
    let accepted = 0;
    let rejected = 0;
    let refusals = 0;
    let lastAccepted: {
      lat: number;
      lng: number;
      distanceAlong: number;
      progress: number;
      at: number;
    } | null = null;

    for (const p of sorted) {
      const at = Date.parse(p.recordedAt);
      const proj = projectOnRoute({ latitude: p.latitude, longitude: p.longitude }, points);
      const progress = progressMinutes(proj.distanceAlongMeters, milestones);

      // Précision GPS insuffisante : on rejette (on ne peut pas faire confiance).
      if (p.accuracy > LIVE_RULES.maxAccuracyMeters) {
        rejected += 1;
        continue;
      }
      // Intervalle minimal non respecté.
      if (prev && at - prev.at < LIVE_RULES.minIntervalSeconds * 1000) {
        rejected += 1;
        continue;
      }
      // Vitesse impossible pour un bus (hors petit bruit GPS).
      if (
        prev &&
        Math.hypot(p.latitude - prev.point.latitude, p.longitude - prev.point.longitude) >=
          LIVE_RULES.speedCheckMinDistanceMeters
      ) {
        if (
          !isSpeedPlausible(
            { point: prev.point, at: prev.at },
            { point: { latitude: p.latitude, longitude: p.longitude }, at },
          )
        ) {
          rejected += 1;
          refusals += 1;
          continue;
        }
      }
      // Trop loin du tracé de la ligne.
      if (proj.distanceToRouteMeters > LIVE_RULES.maxDistanceToRouteMeters) {
        rejected += 1;
        continue;
      }

      accepted += 1;
      prev = { point: { latitude: p.latitude, longitude: p.longitude }, at };
      lastAccepted = {
        lat: p.latitude,
        lng: p.longitude,
        distanceAlong: proj.distanceAlongMeters,
        progress,
        at,
      };
    }

    const updateData: {
      acceptedPositions: { increment: number };
      rejectedPositions: { increment: number };
      lastLatitude?: number;
      lastLongitude?: number;
      lastPositionAt?: Date;
      lastDistanceAlongMeters?: number;
      lastProgressMinutes?: number;
      status?: 'ENDED';
      endReason?: 'INACTIVE';
      endedAt?: Date;
    } = {
      acceptedPositions: { increment: accepted },
      rejectedPositions: { increment: rejected },
    };
    if (lastAccepted) {
      updateData.lastLatitude = lastAccepted.lat;
      updateData.lastLongitude = lastAccepted.lng;
      updateData.lastPositionAt = new Date(lastAccepted.at);
      updateData.lastDistanceAlongMeters = lastAccepted.distanceAlong;
      updateData.lastProgressMinutes = lastAccepted.progress;
    }
    if (refusals >= MAX_OUT_OF_WINDOW_REFUSALS) {
      updateData.status = 'ENDED';
      updateData.endReason = 'INACTIVE';
      updateData.endedAt = new Date();
    }
    await this.prisma.liveSession.update({ where: { id: session.id }, data: updateData });

    return {
      accepted,
      rejected,
      onRoute: lastAccepted
        ? (await this.project(session.direction, lastAccepted.lat, lastAccepted.lng))
            .distanceToRouteMeters <= LIVE_RULES.maxDistanceToRouteMeters
        : false,
      progressMinutes: lastAccepted?.progress ?? session.lastProgressMinutes ?? 0,
      distanceAlongMeters: lastAccepted?.distanceAlong ?? session.lastDistanceAlongMeters ?? 0,
      directionId: session.directionId,
    };
  }

  async endSession(userId: string, sessionId: string) {
    await this.prisma.liveSession.updateMany({
      where: { id: sessionId, userId, status: 'ACTIVE' },
      data: { status: 'ENDED', endReason: 'USER', endedAt: new Date() },
    });
    return { success: true };
  }

  // --- Lecture publique -----------------------------------------------------

  /** Liste les bus en direct d'une ligne (récalculé à chaque appel depuis Neon). */
  async getVehicles(lineId: string): Promise<{ lineId: string; vehicles: LiveVehicle[] }> {
    await this.expireInactiveSessions();
    const staleAt = new Date(Date.now() - LIVE_RULES.staleAfterSeconds * 1000);
    const sessions = await this.prisma.liveSession.findMany({
      where: { lineId, status: 'ACTIVE', lastPositionAt: { gte: staleAt } },
      select: {
        id: true,
        directionId: true,
        lastLatitude: true,
        lastLongitude: true,
        lastDistanceAlongMeters: true,
        lastProgressMinutes: true,
        lastPositionAt: true,
      },
    });

    const sharers: SharerState[] = sessions
      .filter((s) => s.lastLatitude !== null && s.lastLongitude !== null)
      .map((s) => ({
        sessionId: s.id,
        directionId: s.directionId,
        position: { latitude: s.lastLatitude!, longitude: s.lastLongitude! },
        distanceAlongMeters: s.lastDistanceAlongMeters ?? 0,
        progressMinutes: s.lastProgressMinutes ?? 0,
        updatedAt: s.lastPositionAt!.getTime(),
      }));

    const vehicles = groupIntoVehicles(sharers).map<LiveVehicle>((v) => ({
      id: v.id,
      lineId,
      directionId: v.directionId,
      latitude: v.position.latitude,
      longitude: v.position.longitude,
      progressMinutes: v.progressMinutes,
      sharers: v.sharers,
      updatedAt: new Date(v.updatedAt).toISOString(),
    }));

    return { lineId, vehicles };
  }

  /** Vue publique d'un partage (sans authentification). */
  async getSessionByToken(token: string) {
    await this.expireInactiveSessions();
    const session = await this.prisma.liveSession.findUnique({
      where: { shareToken: token },
      include: {
        user: true,
        line: true,
        direction: { include: { stops: { include: { stop: true } } } },
      },
    });
    if (!session) throw new NotFoundException('Partage introuvable.');
    if (session.status !== 'ACTIVE' || !session.lastLatitude) {
      return {
        status: 'ENDED' as const,
        lineId: session.lineId,
        directionId: session.directionId,
        shareLabel: session.shareLabel,
        locale: session.locale,
        sharerName: session.user.displayName,
        startedAt: session.startedAt.toISOString(),
        endedAt: session.endedAt?.toISOString() ?? null,
      };
    }
    return {
      status: 'ACTIVE' as const,
      lineId: session.lineId,
      directionId: session.directionId,
      shareLabel: session.shareLabel,
      locale: session.locale,
      sharerName: session.user.displayName,
      startedAt: session.startedAt.toISOString(),
      lastPositionAt: session.lastPositionAt!.toISOString(),
      latitude: session.lastLatitude,
      longitude: session.lastLongitude!,
      progressMinutes: session.lastProgressMinutes ?? 0,
      line: {
        name: session.line.nameFr,
        color: session.line.color,
        headsign: session.direction.headsignFr,
      },
      stops: session.direction.stops.map((s) => ({
        id: s.stop.id,
        code: s.stop.code,
        name: s.stop.nameFr,
        lat: s.stop.latitude,
        lng: s.stop.longitude,
        minutesFromStart: s.minutesFromStart,
      })),
      shape: session.direction.shape,
    };
  }

  async listMySessions(userId: string) {
    await this.expireInactiveSessions();
    const sessions = await this.prisma.liveSession.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      include: { line: true, direction: true },
      take: 20,
    });
    return sessions.map((s) => ({
      id: s.id,
      status: s.status,
      shareToken: s.shareToken,
      shareUrl: this.shareUrl(s.shareToken),
      shareLabel: s.shareLabel,
      lineId: s.lineId,
      lineName: s.line.nameFr,
      directionHeadsign: s.direction.headsignFr,
      progressMinutes: s.lastProgressMinutes ?? 0,
      lastPositionAt: s.lastPositionAt?.toISOString() ?? null,
      startedAt: s.startedAt.toISOString(),
    }));
  }

  // --- Helpers internes -----------------------------------------------------

  private shareUrl(token: string): string {
    const base =
      this.config.get('FRONTEND_URL', { infer: true }) ||
      this.config.get('PUBLIC_URL', { infer: true });
    return `${base}/share/${token}`;
  }

  /** Clôture automatique des partages inactifs ou trop longs (état en base). */
  private async expireInactiveSessions(): Promise<void> {
    const now = Date.now();
    const inactiveAt = new Date(now - LIVE_RULES.inactiveAfterMinutes * 60_000);
    const maxAgeAt = new Date(now - LIVE_RULES.maxDurationMinutes * 60_000);
    await this.prisma.liveSession.updateMany({
      where: {
        status: 'ACTIVE',
        OR: [{ lastPositionAt: { lt: inactiveAt } }, { startedAt: { lt: maxAgeAt } }],
      },
      data: { status: 'ENDED', endReason: 'INACTIVE', endedAt: new Date() },
    });
  }

  private async project(
    direction: {
      shape: unknown;
      stops: { stop: { latitude: number; longitude: number }; minutesFromStart: number }[];
    },
    lat: number,
    lng: number,
  ): Promise<{
    distanceAlongMeters: number;
    distanceToRouteMeters: number;
    progressMinutes: number;
  }> {
    const points = this.parseShape(direction.shape);
    const stops = direction.stops.map((s) => ({
      latitude: s.stop.latitude,
      longitude: s.stop.longitude,
      minutesFromStart: s.minutesFromStart,
    }));
    const milestones = stopMilestones(points, stops);
    const proj = projectOnRoute({ latitude: lat, longitude: lng }, points);
    return {
      distanceAlongMeters: proj.distanceAlongMeters,
      distanceToRouteMeters: proj.distanceToRouteMeters,
      progressMinutes: progressMinutes(proj.distanceAlongMeters, milestones),
    };
  }

  private parseShape(shape: unknown): GeoPoint[] {
    try {
      const raw = shape as { coordinates?: [number, number][] };
      return (raw?.coordinates ?? []).map(([lng, lat]) => ({ latitude: lat, longitude: lng }));
    } catch {
      return [];
    }
  }
}
