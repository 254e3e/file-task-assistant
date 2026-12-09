// Customer inquiry types are derived from the saved subject; follow-up status lives in catalog_items(kind='inquiries').
export const INQUIRY_TYPES = ['contact', 'price', 'quote', 'warranty', 'service', 'sales', 'product'] as const;
export type InquiryType = typeof INQUIRY_TYPES[number];
export const INQUIRY_TYPE_LABELS: Record<InquiryType, string> = { contact: 'Contact', price: 'Price Request', quote: 'Quotation', warranty: 'Warranty', service: 'Service', sales: 'Sales', product: 'Product' };
export const INQUIRY_STATUSES = ['new', 'in_progress', 'completed'] as const;
export type InquiryStatus = typeof INQUIRY_STATUSES[number];
export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = { new: 'New', in_progress: 'In Progress', completed: 'Completed' };

export function inquiryType(subject: string): InquiryType {
  const s = subject.toLowerCase();
  if (s.startsWith('price request —')) return 'price';
  if (/\bquot(e|ation)/.test(s)) return 'quote';
  if (s.includes('warranty')) return 'warranty';
  if (s.includes('service')) return 'service';
  if (s.includes('sales')) return 'sales';
  if (s.includes('product')) return 'product';
  return 'contact';
}

/** Saved status wins; older messages fall back to "in progress" once read, otherwise "new". */
export function inquiryStatus(saved: unknown, isRead: boolean): InquiryStatus {
  return (INQUIRY_STATUSES as readonly string[]).includes(String(saved)) ? saved as InquiryStatus : isRead ? 'in_progress' : 'new';
}
