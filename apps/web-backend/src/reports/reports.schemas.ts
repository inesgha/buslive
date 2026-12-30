import { z } from 'zod';
import { REPORT_TYPES } from '@buslive/shared';

export const CreateReportSchema = z.object({
  type: z.enum(REPORT_TYPES),
  lineId: z.string().uuid(),
  directionId: z.string().uuid().optional(),
  stopId: z.string().uuid().optional(),
  serviceDate: z.string().date().optional(),
  scheduledMinutes: z.number().int().nonnegative().optional(),
  delayMinutes: z.number().int().optional(),
  reporterLocation: z
    .object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
    .optional(),
});
export type CreateReportInput = z.infer<typeof CreateReportSchema>;

export const VoteSchema = z.object({
  reportId: z.string().uuid(),
  value: z.enum(['CONFIRM', 'DENY']),
});
export type VoteInput = z.infer<typeof VoteSchema>;
