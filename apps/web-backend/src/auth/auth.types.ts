import type { Locale, Role } from '@buslive/shared';

/** Utilisateur authentifié, attaché à `request.user` par JwtAuthGuard. */
export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  locale: Locale;
}
