import { z } from "zod";

export const createSeekerPreferenceSchema = z.object({
    userId: z.string().min(1, "User ID is required"),
    preferredLocation: z
        .string()
        .trim()
        .min(2, "Preferred location must be at least 2 characters")
        .max(200, "Preferred location cannot exceed 200 characters"),
    maxBudget: z.coerce
        .number()
        .min(500, "Maximum budget must be at least ₹500")
        .max(1000000, "Maximum budget cannot exceed ₹10,00,000"),
    roomTypePreference: z.string().optional(),
    requiredAmenities: z.array(z.string()).optional(),
});

export type CreateSeekerPreferenceRequest = z.infer<typeof createSeekerPreferenceSchema>;
