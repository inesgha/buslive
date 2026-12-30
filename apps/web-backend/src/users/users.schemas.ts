import { z } from 'zod';
import { LOCALES } from '@buslive/shared';

export const UpdateProfileSchema = z.object({
  displayName: z.string().min(1).max(80).optional(),
  locale: z.enum(LOCALES).optional(),
});

export const ChangePasswordSchema = z.object({
  oldPassword: z.string().min(1),
  newPassword: z.string().min(8).max(200),
});

export const SetRoleSchema = z.object({
  role: z.enum(['USER', 'MODERATOR', 'ADMIN']),
});
