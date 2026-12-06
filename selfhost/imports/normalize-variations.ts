import { findAttribute, guessColor, suggestDisplay, type GlobalAttribute } from '../../src/lib/product-attributes';
import { storedVariations, validateVariations, type ProductAttribute } from '../../src/lib/product-variations';

type Product = Record<string, any>;
const stableId = (prefix: string, text: string) => {
  let hash = 2166136261;
  for (const char of text.toLowerCase()) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return `${prefix}-${(hash >>> 0).toString(36)}`;
};

/** Uses the previously source-audited import, never invents prices or generates extra combinations. */
export function prepareImportedVariations(products: Product[], existing: GlobalAttribute[]) {
  const globals = structuredClone(existing);
  for (const product of products) for (const variation of storedVariations(product)) for (const a of variation.attributes) {
    let global = findAttribute(globals, a.name);
    if (!global) {
      global = { id: stableId('om-attr', a.name), name: a.name, display: suggestDisplay(a.name), terms: [] };
      globals.push(global);
    }
    if (!global.terms.some(t => t.name.toLowerCase() === a.value.toLowerCase())) {
      global.terms.push({ id: stableId('om-term', `${a.name}=${a.value}`), name: a.value, color: global.display === 'swatch' ? guessColor(a.value) : '' });
    }
  }
  const patches = products.map(product => {
    const rows = storedVariations(product);
    if (!rows.length) return { id: String(product['id']), stock: 'in' as const };
    const attributes: ProductAttribute[] = [];
    for (const row of rows) for (const a of row.attributes) {
      let attribute = attributes.find(x => x.name === a.name);
      if (!attribute) {
        attribute = { id: findAttribute(globals, a.name)?.id ?? '', name: a.name, values: [], variation: true };
        attributes.push(attribute);
      }
      if (!attribute.values.includes(a.value)) attribute.values.push(a.value);
    }
    const variations = rows.map(row => ({ ...row, price: Math.round(row.regular_price * 95) / 100, stock: 'in' as const, enabled: true, manage_stock: false, stock_qty: null }));
    validateVariations(variations);
    return { id: String(product['id']), stock: 'in' as const, product_type: 'variable' as const, product_attributes: attributes, variations };
  });
  return { globals, patches };
}