import { z } from 'zod';

const text = z.string().trim().max(3000).default('');
const common = z.object({ name: z.string().trim().min(2).max(120), email: z.string().trim().email().max(200), phone: z.string().trim().min(6).max(30), code: z.string().regex(/^\+\d{1,4}$/), address: z.string().trim().min(1).max(300), country: text });
const yesNo = z.enum(['Yes', 'No', 'Not Aware']);
export const inquirySchema = z.discriminatedUnion('kind', [
  common.extend({ kind: z.literal('quote'), message: text }),
  common.extend({ kind: z.literal('service'), type: z.enum(['Service Request', 'Warranty Claim']), product: z.string().trim().min(1).max(200), contact_pt: z.string().trim().min(1).max(200), details: z.string().trim().min(1).max(3000), part: text, invoice: text, date: text, company: text, q1: yesNo, q2: yesNo, q3: yesNo, q4: yesNo, q5: z.enum(['Purchased directly from supplier', 'Purchased from Captain Marine', 'Sample invoice']), accept: z.literal('on'), boat: text, na: text, person: text, berth: text, location: text }),
]);
export function inquiryMessage(raw: unknown) {
  const data = inquirySchema.parse(raw);
  const title = data.kind === 'quote' ? 'Quote Request' : data.type;
  const labels: Record<string, string> = { name: 'Name / Company', email: 'Email', address: 'Address', country: 'Country', message: 'Requirements', product: 'Product Name', contact_pt: 'Point of Contact', details: 'Request Details', part: 'Part Number', invoice: 'Invoice Number', date: 'Date of Purchase', company: 'Company', q1: 'Installed per manual', q2: 'Operated per manual', q3: 'Troubleshooting attempted', q4: 'Equipment opened', q5: 'Purchase type', accept: 'Accepted terms', boat: 'Boat Name', na: 'Not Applicable', person: 'Contact Person', berth: 'Berth Number', location: 'Boat Location' };
  return { name: data.name, email: data.email, phone: `${data.code} ${data.phone}`, subject: `${title} — ${data.name}`, message: [title, ...Object.entries(data).filter(([k, v]) => labels[k] && v).map(([k, v]) => `${labels[k]}: ${v === 'on' ? 'Yes' : v}`)].join('\n') };
}
export const attachmentTypes: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'application/pdf': 'pdf', 'application/msword': 'doc', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx', 'application/vnd.ms-excel': 'xls', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx' };