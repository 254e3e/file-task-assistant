import { z } from 'zod';

export const checkoutConsentSchema = z.object({
  privacy_accepted: z.literal(true, { errorMap: () => ({ message: 'Please accept the Privacy Policy before placing your order.' }) }),
});