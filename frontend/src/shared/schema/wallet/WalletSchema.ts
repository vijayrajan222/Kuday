import { z } from 'zod';

export const walletTopUpSchema = z.object({
  amount: z.coerce
    .number()
    .min(10, 'Minimum top-up amount is ₹10')
    .max(50000, 'Maximum top-up amount is ₹50,00,000 per transaction'),
});

export type WalletTopUpFormValues = z.infer<typeof walletTopUpSchema>;
