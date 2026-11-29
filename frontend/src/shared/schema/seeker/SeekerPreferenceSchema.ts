import { z } from 'zod';

export const seekerPreferenceSchema = z.object({
  preferredLocation: z
    .string()
    .trim()
    .min(2, 'Preferred city / location must be at least 2 characters')
    .max(200, 'Preferred location cannot exceed 200 characters'),
  maxBudget: z.coerce
    .number()
    .min(500, 'Maximum monthly budget must be at least ₹500')
    .max(1000000, 'Maximum monthly budget cannot exceed ₹10,00,000'),
  roomTypePreference: z.string().optional(),
  requiredAmenities: z.array(z.string()).optional(),
});

export type SeekerPreferenceFormValues = z.infer<typeof seekerPreferenceSchema>;
