import { SetMetadata } from '@nestjs/common';

import type { Role } from '@buslive/shared';

/** Exige un rôle minimal sur une route (vérifié par RolesGuard). */
export const MIN_ROLE = 'minRole';
export const MinRole = (role: Role): MethodDecorator & ClassDecorator =>
  SetMetadata(MIN_ROLE, role);
