import { z } from 'zod';
import { LIVE_RULES } from '@buslive/shared';

export const PositionInputSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().nonnegative(),
  recordedAt: z.string().datetime(),
});
export type PositionInput = z.infer<typeof PositionInputSchema>;

export const CreateSessionSchema = z.object({
  label: z.string().min(1).max(80).optional(),
  lineId: z.string().uuid().optional(),
  position: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    accuracy: z.number().nonnegative().optional(),
  }),
});
export type CreateSessionInput = z.infer<typeof CreateSessionSchema>;

export const UpdatePositionsSchema = z.object({
  sessionId: z.string().uuid(),
  positions: z.array(PositionInputSchema).min(1).max(LIVE_RULES.maxBatchSize),
});
export type UpdatePositionsInput = z.infer<typeof UpdatePositionsSchema>;
