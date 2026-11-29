import { z } from "zod";

export const createTopUpOrderSchema = z
    .object({
        amountPaise: z.number().int().min(1000, "Minimum top-up is ₹10 (1000 paise)").max(5000000, "Maximum top-up is ₹50,000 per transaction").optional(),
        amount: z.number().min(10, "Minimum top-up is ₹10").max(50000, "Maximum top-up is ₹50,000 per transaction").optional(),
        idempotencyKey: z.string().optional(),
    })
    .refine((data) => data.amountPaise !== undefined || data.amount !== undefined, {
        message: "Top-up amount is required",
    });

export type CreateTopUpOrderRequest = z.infer<typeof createTopUpOrderSchema>;
