import { z } from 'zod/v3';

export const priceRequestSchema = z.object({
  submission_id: z.string().uuid(),
  product_id: z.string().trim().min(1).max(100),
  variation_id: z.string().trim().max(60).regex(/^[\w-]*$/).default(''),
  first_name: z.string().trim().min(1, 'Enter your first name.').max(60),
  last_name: z.string().trim().min(1, 'Enter your last name.').max(60),
  email: z.string().trim().email('Enter a valid email address.').max(200),
  phone: z.string().trim().max(30).regex(/^[+\d\s()-]*$/, 'Enter a valid mobile number.').default(''),
  quantity: z.coerce.number().int().min(1).max(999),
  comments: z.string().trim().max(2000).default(''),
  website: z.string().max(0).default(''),
});

/** Explicit request mode overrides every option; otherwise the actual selected price decides. */
export function requiresPriceRequest(product: Record<string, unknown>, price: unknown = product['price']) {
  return product['price_on_request'] === true || Number(price) === 0;
}

export function priceRequestMessage(input: z.infer<typeof priceRequestSchema>, product: Record<string, unknown>, option = '') {
  return {
    id: input.submission_id,
    name: `${input.first_name} ${input.last_name}`,
    email: input.email.toLowerCase(), phone: input.phone,
    subject: `Price Request — ${String(product['name']).slice(0, 175)}`,
    message: [ 'Price Request', `Product: ${product['name']}`, `Product ID: ${product['id']}`, `Product link: /product/${product['slug']}`,
      `SKU: ${product['sku'] || '—'}`, ...(option ? [`Selected option: ${option}`, `Variation ID: ${input.variation_id}`] : []),
      `Quantity: ${input.quantity}`, `Comments: ${input.comments || '—'}` ].join('\n'),
  };
}