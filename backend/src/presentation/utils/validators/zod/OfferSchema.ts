import { z } from "zod";

export const createOfferSchema = z.object({
    name: z.string().trim().min(2, "Offer name must be at least 2 characters").max(100, "Offer name cannot exceed 100 characters"),
    description: z.string().trim().max(500, "Description cannot exceed 500 characters").optional(),
    discountPercentage: z.coerce
        .number()
        .min(1, "Discount percentage must be at least 1%")
        .max(100, "Discount percentage cannot exceed 100%"),
    applicableTo: z.enum(["all", "premium", "agreement"]).default("all"),
    isActive: z.boolean().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
});

export const updateOfferSchema = createOfferSchema.partial();

export type CreateOfferRequest = z.infer<typeof createOfferSchema>;
export type UpdateOfferRequest = z.infer<typeof updateOfferSchema>;
