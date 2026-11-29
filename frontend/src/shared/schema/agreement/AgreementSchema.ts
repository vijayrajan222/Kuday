import { z } from 'zod';

export const commonTermsSchema = z.object({
  rent: z.coerce
    .number()
    .min(500, 'Rent must be at least ₹500')
    .max(1000000, 'Rent cannot exceed ₹10,00,000'),
  deposit: z.coerce
    .number()
    .min(0, 'Deposit cannot be negative')
    .max(5000000, 'Deposit cannot exceed ₹50,00,000'),
  moveInDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Move-in date must be in YYYY-MM-DD format'),
  durationMonths: z.coerce
    .number()
    .int('Duration must be a whole number of months')
    .min(1, 'Duration must be at least 1 month')
    .max(36, 'Duration cannot exceed 36 months'),
  noticePeriodDays: z.coerce
    .number()
    .int('Notice period must be a whole number of days')
    .min(0, 'Notice period cannot be negative')
    .max(90, 'Notice period cannot exceed 90 days'),
  paymentDueDay: z.coerce
    .number()
    .int('Payment due day must be an integer')
    .min(1, 'Payment due day must be between 1 and 31')
    .max(31, 'Payment due day must be between 1 and 31'),
  utilities: z
    .string()
    .trim()
    .min(2, 'Utilities description must be at least 2 characters')
    .max(500, 'Utilities description cannot exceed 500 characters'),
});

export const customClauseItemSchema = z.object({
  id: z.string().optional(),
  proposedBy: z.string().min(1, 'Proposer ID is required'),
  originalText: z.string().max(500).optional(),
  aiDraftText: z.string().max(1000).optional(),
  finalText: z
    .string()
    .trim()
    .min(3, 'Clause text must be at least 3 characters')
    .max(1000, 'Clause text cannot exceed 1000 characters'),
  status: z.enum(['proposed', 'accepted', 'rejected', 'countered']).default('accepted'),
  createdAt: z.string().optional(),
});

export const draftClauseSchema = z.object({
  userNeed: z
    .string()
    .trim()
    .min(3, 'Clause requirement must be at least 3 characters')
    .max(500, 'Clause requirement cannot exceed 500 characters'),
});

export const submitAgreementProposalSchema = z.object({
  revision: z.number().int().min(1, 'Valid revision number is required'),
  commonTerms: commonTermsSchema.optional(),
  customClauses: z.array(customClauseItemSchema).max(25, 'Maximum 25 custom clauses allowed').optional(),
});

export type CommonTermsFormValues = z.infer<typeof commonTermsSchema>;
export type CustomClauseFormValues = z.infer<typeof customClauseItemSchema>;
export type DraftClauseFormValues = z.infer<typeof draftClauseSchema>;
