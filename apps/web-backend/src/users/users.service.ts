import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from '../auth/password.service';
import { LOCALES, ROLES, type Locale, type Role } from '@buslive/shared';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly password: PasswordService,
  ) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Utilisateur introuvable.');
    return this.serialize(user);
  }

  async updateProfile(userId: string, data: { displayName?: string; locale?: Locale }) {
    if (data.locale !== undefined && !LOCALES.includes(data.locale)) {
      throw new BadRequestException('Locale invalide.');
    }
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        displayName: data.displayName,
        locale: data.locale,
      },
    });
    return this.serialize(user);
  }

  async changePassword(userId: string, oldPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Utilisateur introuvable.');
    if (!(await this.password.verify(user.passwordHash, oldPassword))) {
      throw new BadRequestException('Ancien mot de passe incorrect.');
    }
    if (newPassword.length < 8) {
      throw new BadRequestException('Le nouveau mot de passe doit faire au moins 8 caractères.');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await this.password.hash(newPassword) },
    });
    return { success: true };
  }

  async listUsers() {
    const users = await this.prisma.user.findMany({ orderBy: { createdAt: 'desc' } });
    return users.map((u) => this.serialize(u));
  }

  async setRole(userId: string, role: Role) {
    if (!ROLES.includes(role)) throw new BadRequestException('Rôle invalide.');
    const user = await this.prisma.user.update({ where: { id: userId }, data: { role } });
    return this.serialize(user);
  }

  async suspendUser(userId: string, suspend: boolean) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { suspendedAt: suspend ? new Date() : null },
    });
    return this.serialize(user);
  }

  private serialize(user: {
    id: string;
    email: string;
    displayName: string;
    role: 'USER' | 'MODERATOR' | 'ADMIN';
    locale: 'fr' | 'ar';
    suspendedAt: Date | null;
    createdAt: Date;
  }) {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      locale: user.locale,
      suspended: Boolean(user.suspendedAt),
      createdAt: user.createdAt.toISOString(),
    };
  }
}
