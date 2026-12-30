import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { distanceMeters } from '@buslive/shared';
import type { CreateReportInput } from './reports.schemas';

/** Poids d'un vote selon la confiance de l'utilisateur (1 → ~3). */
function voteWeight(trustScore: number): number {
  return Math.max(0.5, Math.min(3, 1 + Math.max(0, trustScore) / 20));
}

const CONFIRM_THRESHOLD = 3;
const DENY_THRESHOLD = 3;
const REPORT_TTL_MS = 90 * 60_000; // 90 minutes

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async createReport(userId: string, input: CreateReportInput) {
    let reporterDistanceMeters: number | null = null;
    if (input.reporterLocation && input.stopId) {
      const stop = await this.prisma.stop.findUnique({ where: { id: input.stopId } });
      if (stop) {
        reporterDistanceMeters = Math.round(
          distanceMeters(
            { latitude: input.reporterLocation.lat, longitude: input.reporterLocation.lng },
            { latitude: stop.latitude, longitude: stop.longitude },
          ),
        );
      }
    }

    const report = await this.prisma.report.create({
      data: {
        userId,
        type: input.type,
        lineId: input.lineId,
        directionId: input.directionId,
        stopId: input.stopId,
        serviceDate: input.serviceDate ? new Date(input.serviceDate) : null,
        scheduledMinutes: input.scheduledMinutes,
        delayMinutes: input.delayMinutes,
        reporterDistanceMeters,
        expiresAt: new Date(Date.now() + REPORT_TTL_MS),
        confirmWeight: 1,
        denyWeight: 0,
      },
      // toView attend les votes : le rapport vient d'être créé, il n'en a aucun.
      include: { votes: true },
    });
    return this.toView(report, userId);
  }

  async listReports(opts: {
    lineId?: string;
    stopId?: string;
    directionId?: string;
    userId?: string;
  }) {
    await this.expireReports();
    const reports = await this.prisma.report.findMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { gt: new Date() },
        ...(opts.lineId ? { lineId: opts.lineId } : {}),
        ...(opts.stopId ? { stopId: opts.stopId } : {}),
        ...(opts.directionId ? { directionId: opts.directionId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: { votes: true },
    });
    return reports.map((r) => this.toView(r, opts.userId));
  }

  async vote(userId: string, reportId: string, value: 'CONFIRM' | 'DENY') {
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report || report.status !== 'ACTIVE')
      throw new NotFoundException('Signalement introuvable.');
    if (report.userId === userId)
      throw new BadRequestException('Vous ne pouvez pas voter votre propre signalement.');

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Utilisateur introuvable.');
    const weight = voteWeight(user.trustScore);

    // Un seul vote par utilisateur : on le remplace s'il existait déjà.
    const existing = await this.prisma.reportVote.findUnique({
      where: { reportId_userId: { reportId, userId } },
    });
    if (existing) {
      await this.prisma.reportVote.delete({ where: { id: existing.id } });
      if (existing.value === 'CONFIRM') report.confirmWeight -= existing.weight;
      else report.denyWeight -= existing.weight;
    }
    await this.prisma.reportVote.create({
      data: { reportId, userId, value, weight, source: 'USER' },
    });
    report.confirmWeight += value === 'CONFIRM' ? weight : 0;
    report.denyWeight += value === 'DENY' ? weight : 0;
    report.confirmCount += value === 'CONFIRM' ? 1 : 0;
    report.denyCount += value === 'DENY' ? 1 : 0;

    let resolved = false;
    if (report.confirmWeight >= CONFIRM_THRESHOLD) {
      await this.resolve(report.id, 'CONFIRMED', userId);
      resolved = true;
    } else if (report.denyWeight >= DENY_THRESHOLD) {
      await this.resolve(report.id, 'REJECTED', userId);
      resolved = true;
    }

    if (!resolved) {
      await this.prisma.report.update({
        where: { id: report.id },
        data: {
          confirmWeight: report.confirmWeight,
          denyWeight: report.denyWeight,
          confirmCount: report.confirmCount,
          denyCount: report.denyCount,
        },
      });
    }

    const updated = await this.prisma.report.findUnique({
      where: { id: report.id },
      include: { votes: true },
    });
    return this.toView(updated!, userId);
  }

  // --- Internes -------------------------------------------------------------

  private async resolve(reportId: string, status: 'CONFIRMED' | 'REJECTED', voterId: string) {
    await this.prisma.report.update({
      where: { id: reportId },
      data: { status, hidden: false },
    });
    // Confiance : le rapporteur gagne (ou perd) selon l'issue.
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) return;
    const reporterDelta = status === 'CONFIRMED' ? 5 : -3;
    await this.prisma.user.update({
      where: { id: report.userId! },
      data: { trustScore: { increment: reporterDelta } },
    });
    await this.prisma.trustEvent.create({
      data: {
        userId: report.userId!,
        delta: reporterDelta,
        reason: status === 'CONFIRMED' ? 'REPORT_CONFIRMED' : 'REPORT_REJECTED',
        reportId,
      },
    });
    // Le votant gagne un peu de confiance pour sa participation.
    await this.prisma.user.update({
      where: { id: voterId },
      data: { trustScore: { increment: 1 } },
    });
    await this.prisma.trustEvent.create({
      data: { userId: voterId, delta: 1, reason: 'VOTE_CORRECT', reportId },
    });
  }

  private async expireReports(): Promise<void> {
    await this.prisma.report.updateMany({
      where: { status: 'ACTIVE', expiresAt: { lt: new Date() } },
      data: { status: 'EXPIRED' },
    });
  }

  private toView(
    report: {
      id: string;
      type: string;
      status: string;
      lineId: string;
      directionId: string | null;
      stopId: string | null;
      delayMinutes: number | null;
      reporterDistanceMeters: number | null;
      confirmCount: number;
      denyCount: number;
      confirmWeight: number;
      denyWeight: number;
      createdAt: Date;
      expiresAt: Date;
      // userId est nullable : un votant peut supprimer son compte.
      votes: { userId: string | null; value: string; weight: number }[];
    },
    userId?: string,
  ) {
    const myVote = userId ? (report.votes.find((v) => v.userId === userId)?.value ?? null) : null;
    return {
      id: report.id,
      type: report.type,
      status: report.status,
      lineId: report.lineId,
      directionId: report.directionId,
      stopId: report.stopId,
      delayMinutes: report.delayMinutes,
      reporterDistanceMeters: report.reporterDistanceMeters,
      confirmCount: report.confirmCount,
      denyCount: report.denyCount,
      confirmWeight: Math.round(report.confirmWeight * 10) / 10,
      denyWeight: Math.round(report.denyWeight * 10) / 10,
      myVote,
      createdAt: report.createdAt.toISOString(),
      expiresAt: report.expiresAt.toISOString(),
    };
  }
}
