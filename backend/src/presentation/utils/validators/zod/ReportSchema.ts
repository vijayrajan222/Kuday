import { z } from "zod";

export const createReportSchema = z.object({
    reportedUserId: z.string().min(1, "Target reported user ID is required"),
    reason: z.string().trim().min(2, "A valid reason for reporting must be selected"),
    message: z
        .string()
        .trim()
        .min(3, "Please provide an explanation or message for reporting (at least 3 characters)")
        .max(1000, "Report message cannot exceed 1000 characters"),
    screenshotBase64: z.string().optional(),
    screenshotUrl: z.string().optional(),
});

export type CreateReportRequest = z.infer<typeof createReportSchema>;
