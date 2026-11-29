import { z } from "zod";

export const createAgreementSchema = z.object({
    hostId: z.string().min(1, "hostId is required"),
    seekerId: z.string().min(1, "seekerId is required"),
    roomId: z.string().min(1, "roomId is required"),
});

export const checkUnlockSchema = z.object({
    hostId: z.string().min(1, "hostId query parameter is required"),
    seekerId: z.string().min(1, "seekerId query parameter is required"),
    roomId: z.string().min(1, "roomId query parameter is required"),
});

export const commonTermsSchema = z.object({
    rent: z.number().min(500, "Rent must be at least ₹500").max(1000000, "Rent cannot exceed ₹10,00,000"),
    deposit: z.number().min(0, "Deposit cannot be negative").max(5000000, "Deposit cannot exceed ₹50,00,000"),
    moveInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Move-in date must be in YYYY-MM-DD format"),
    durationMonths: z.number().int("Duration must be a whole number").min(1, "Duration must be at least 1 month").max(36, "Duration cannot exceed 36 months"),
    noticePeriodDays: z.number().int("Notice period must be a whole number").min(0, "Notice period cannot be negative").max(90, "Notice period cannot exceed 90 days"),
    paymentDueDay: z.number().int("Payment due day must be a whole number").min(1, "Payment due day must be between 1 and 31").max(31, "Payment due day must be between 1 and 31"),
    utilities: z.string().trim().min(2, "Utilities description must be at least 2 characters").max(500, "Utilities description cannot exceed 500 characters"),
});

export const customClauseItemSchema = z.object({
    id: z.string().optional(),
    proposedBy: z.string().min(1, "proposedBy is required"),
    originalText: z.string().max(500),
    aiDraftText: z.string().max(1000).optional(),
    finalText: z.string().trim().min(3, "Clause text must be at least 3 characters").max(1000, "Clause text cannot exceed 1000 characters"),
    status: z.enum(["proposed", "accepted", "rejected", "countered"]).default("accepted"),
    createdAt: z.string().optional(),
});

export const submitAgreementProposalSchema = z.object({
    revision: z.number().int().min(1, "Valid revision number is required"),
    commonTerms: commonTermsSchema.optional(),
    customClauses: z.array(customClauseItemSchema).max(25, "Maximum 25 custom clauses allowed").optional(),
});

export const acceptAgreementProposalSchema = z.object({
    revision: z.number().int().min(1, "Valid revision number is required"),
});

export const draftClauseSchema = z.object({
    userNeed: z
        .string()
        .min(1, "Clause description is required")
        .max(500, "Clause description must not exceed 500 characters"),
});

export const verifyAgreementPaymentSchema = z.object({
    orderId: z.string().min(1, "orderId is required"),
    paymentId: z.string().min(1, "paymentId is required"),
    signature: z.string().optional(),
});

export const terminateAgreementSchema = z.object({
    status: z.enum(["ended", "cancelled"]),
    reason: z.string().max(500).optional(),
});
