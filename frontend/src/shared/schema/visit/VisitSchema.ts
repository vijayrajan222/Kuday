import { z } from 'zod';

export const createVisitSchema = z.object({
  connectionId: z.string().min(1, 'Connection ID is required'),
  seekerId: z.string().min(1, 'Seeker ID is required'),
  hostId: z.string().min(1, 'Host ID is required'),
  roomId: z.string().optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  timeSlot: z.enum(['morning', 'afternoon', 'evening']),
  slotTime: z.string().default('02:00 PM'),
  message: z.string().max(500, 'Message cannot exceed 500 characters').optional(),
});

export type CreateVisitFormValues = z.infer<typeof createVisitSchema>;
