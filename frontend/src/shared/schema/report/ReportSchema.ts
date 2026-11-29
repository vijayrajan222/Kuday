import { z } from 'zod';

export const reportUserSchema = z.object({
  reportedUserId: z.string().min(1, 'Target user ID is required'),
  reason: z.string().trim().min(2, 'Please select a valid reason for reporting'),
  message: z
    .string()
    .trim()
    .min(3, 'Please provide an explanation (at least 3 characters)')
    .max(1000, 'Report message cannot exceed 1000 characters'),
  screenshotBase64: z.string().optional(),
});

export type ReportUserFormValues = z.infer<typeof reportUserSchema>;
