import { websitePages, type PageKey } from './page-content';

type Group = { title: string; start: number; end: number };
export const pageEditorGroups: Record<PageKey, Group[]> = {
  contact: [
    { title: 'Page banner', start: 0, end: 5 },
    { title: 'Service highlights', start: 6, end: 13 },
    { title: 'Location & contact headings', start: 14, end: 19 },
    { title: 'Sales team introduction', start: 20, end: 23 },
    { title: 'Message form', start: 24, end: 41 },
    { title: 'Office image & location', start: 42, end: 45 },
  ],
  about: [
    { title: 'Page banner & introduction', start: 0, end: 8 },
    { title: 'Product range', start: 9, end: 12 },
    { title: 'Category links', start: 13, end: 30 },
    { title: 'Vessel solutions', start: 31, end: 36 },
    { title: 'Business & wholesale', start: 37, end: 40 },
    { title: 'Quality & reliability', start: 41, end: 44 },
    { title: 'Marine supply', start: 45, end: 48 },
    { title: 'Why choose us', start: 49, end: 60 },
    { title: 'Closing text & buttons', start: 61, end: 67 },
  ],
  privacy: [
    { title: 'Page heading', start: 0, end: 3 },
    { title: 'Privacy policy', start: 4, end: 5 },
    { title: 'Returns & exchanges', start: 6, end: 7 },
    { title: 'Shipping & delivery', start: 8, end: 9 },
    { title: 'Payment & refunds', start: 10, end: 11 },
    { title: 'Terms & conditions', start: 12, end: 13 },
    { title: 'Contact & footer', start: 14, end: 15 },
  ],
  quote: [
    { title: 'Page introduction', start: 0, end: 1 },
    { title: 'Customer details form', start: 2, end: 13 },
    { title: 'Request & submit button', start: 14, end: 18 },
    { title: 'Service highlights', start: 19, end: 27 },
    { title: 'WhatsApp & email', start: 28, end: 34 },
  ],
};

export function editorFieldLabel(page: PageKey, index: number): string {
  const field = websitePages[page].fields[index];
  if (!field) return 'Text';
  if (field.type === 'image') return page === 'quote' ? 'Country flag image' : index === 0 ? 'Banner image' : 'Section image';
  if (('attribute' in field ? field.attribute : '') === 'alt') return 'Image description';
  if (field.type === 'link') return 'Destination link';
  if (('attribute' in field ? field.attribute : '') === 'placeholder') return field.label.replace(/ — placeholder$/, '') + ' — hint';
  if (('attribute' in field ? field.attribute : '') === 'aria-label') return 'Accessible label';
  if (field.value.length > 100) return 'Paragraph';
  if (field.value.length > 55) return 'Supporting text';
  return field.value.trim() || 'Text';
}