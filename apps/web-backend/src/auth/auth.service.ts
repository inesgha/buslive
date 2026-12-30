import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';

import type { Env } from '../config/env.schema';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';
import type { AuthenticatedUser } from './auth.types';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly password: PasswordService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private issueAccessToken(sub: string): string {
    return this.jwt.sign(
      { sub },
      {
        secret: this.config.get('JWT_ACCESS_SECRET', { infer: true }),
        expiresIn: this.config.get('JWT_ACCESS_TTL_SECONDS', { infer: true }),
      },
    );
  }

  /** Jeton opaque : on ne stocke que son empreinte SHA-256. */
  private makeRefreshToken(): { token: string; tokenHash: string; expiresAt: Date } {
    const token = randomBytes(48).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const ttlDays = this.config.get('JWT_REFRESH_TTL_DAYS', { infer: true });
    const expiresAt = new Date(Date.now() + ttlDays * 86_400_000);
    return { token, tokenHash, expiresAt };
  }

  private toAuthenticatedUser(user: {
    id: string;
    email: string;
    displayName: string;
    role: 'USER' | 'MODERATOR' | 'ADMIN';
    locale: 'fr' | 'ar';
    suspendedAt: Date | null;
  }): AuthenticatedUser {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      locale: user.locale,
    };
  }

  private async issueTokens(userId: string): Promise<TokenPair> {
    const { token, tokenHash, expiresAt } = this.makeRefreshToken();
    await this.prisma.refreshToken.create({
      data: { tokenHash, userId, expiresAt, lastUsedAt: new Date() },
    });
    return { accessToken: this.issueAccessToken(userId), refreshToken: token };
  }

  async login(email: string, password: string): Promise<TokenPair> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !(await this.password.verify(user.passwordHash, password))) {
      throw new UnauthorizedException('Identifiants invalides.');
    }
    if (user.suspendedAt) throw new UnauthorizedException('Compte suspendu.');
    return this.issueTokens(user.id);
  }

  /** Vérifie le jeton opaque et émet une nouvelle paire (rotation). */
  async refresh(refreshToken: string): Promise<TokenPair> {
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const record = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!record || record.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Session expirée.');
    }
    await this.prisma.refreshToken.delete({ where: { id: record.id } });
    const user = await this.prisma.user.findUnique({ where: { id: record.userId } });
    if (!user || user.suspendedAt) throw new UnauthorizedException('Compte suspendu.');
    return this.issueTokens(user.id);
  }

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    await this.prisma.refreshToken.deleteMany({ where: { tokenHash } });
  }

  async logoutAll(userId: string): Promise<void> {
    await this.prisma.refreshToken.deleteMany({ where: { userId } });
  }

  getMe(userId: string): Promise<AuthenticatedUser | null> {
    return this.prisma.user
      .findUnique({ where: { id: userId } })
      .then((user) => (user ? this.toAuthenticatedUser(user) : null));
  }
}
