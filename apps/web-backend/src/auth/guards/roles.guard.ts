import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasMinRole, type Role } from '@buslive/shared';

import type { AuthenticatedUser } from '../auth.types';
import { MIN_ROLE } from '../decorators/min-role.decorator';

/** Vérifie le rôle minimal exigé par @MinRole. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const minRole = this.reflector.getAllAndOverride<Role | undefined>(MIN_ROLE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!minRole) return true;

    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user) return false;
    if (!hasMinRole(user.role, minRole)) throw new UnauthorizedException('Droits insuffisants.');
    return true;
  }
}
