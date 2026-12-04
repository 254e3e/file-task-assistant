import { sanitizeRichText } from './rich-text';
import { validateSpecRows, specRowsToText } from './product-specs';

/** Shared by every product write (editor, CSV import, backup restore): cleans rich text and keeps the
 * numbered specification rows and the older plain-text specifications in step. */
export function sanitizeProductContent(d: Record<string, any>) {
  for (const f of ['short_description', 'description']) if (d[f] != null) d[f] = sanitizeRichText(d[f]);
  if (Array.isArray(d['spec_rows'])) {
    d['spec_rows'] = validateSpecRows(d['spec_rows']);
    d['specifications'] = specRowsToText(d['spec_rows']);
  } else {
    delete d['spec_rows'];
    if (d['specifications'] != null) d['specifications'] = String(d['specifications']).slice(0, 60000);
  }
  return d;
}
