import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { AuthenticatedUser } from '../auth.types';

/** Injecte l'utilisateur authentifié (mis en place par JwtAuthGuard). */
export const CurrentUser = createParamDecorator<unknown, AuthenticatedUser | undefined>(
  (_data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    return request.user;
  },
);
