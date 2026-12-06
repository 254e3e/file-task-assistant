import { z } from 'zod';

export const checkoutConsentSchema = z.object({
  privacy_accepted: z.literal(true, { error: 'Please accept the Privacy Policy before placing your order.' }),
});