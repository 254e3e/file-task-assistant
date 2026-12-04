import { describe, expect, it } from 'vitest';
import { sanitizeRichText } from './rich-text';
import { parseSpecText } from './product-specs';
import { sanitizeProductContent } from './product-content';
import { attributesSchema } from './product-attributes';

describe('rich text descriptions', () => {
  it('keeps formatting the editor offers', () => {
    const html = '<h2 style="text-align:center">Title</h2><p><strong>Bold</strong> <em>it</em> <u>u</u> <s>s</s> <span style="color:#f97316">c</span> <mark data-color="#fef08a" style="background-color:#fef08a">m</mark></p><ul><li><p>a</p><ul><li><p>nested</p></li></ul></li></ul><ol><li><p>1</p></li></ol><blockquote><p>q</p></blockquote><table><tbody><tr><th colspan="1">A</th><td>B</td></tr></tbody></table><hr><p><a href="https://x.com" target="_blank">l</a></p>';
    const out = sanitizeRichText(html);
    for (const tag of ['<h2 style="text-align:center;">', '<strong>', '<em>', '<u>', '<s>', 'color:#f97316', '<mark', '<ul><li><p>a</p><ul>', '<ol>', '<blockquote>', '<table>', '<th colspan="1">', '<hr>', 'href="https://x.com"']) expect(out).toContain(tag);
  });
  it('removes scripts, event handlers, unsafe links and unknown styles', () => {
    const out = sanitizeRichText('<p onclick="x()" style="position:fixed">Hi<script>alert(1)</script><a href="javascript:alert(1)">x</a><img src=x onerror=alert(1)><iframe src="//e"></iframe></p>');
    expect(out).not.toMatch(/script|onclick|javascript|onerror|iframe|<img|position/);
    expect(out).toContain('Hi');
  });
  it('keeps older plain-text descriptions unchanged', () => { expect(sanitizeRichText('Line one\nLine two')).toBe('Line one\nLine two'); });
});

describe('numbered specifications', () => {
  it('reads older "Label: Value" lines as rows', () => { expect(parseSpecText('Material: Stainless Steel 316\nHose Connection: 19 mm I.D.')).toEqual([{ label: 'Material', value: 'Stainless Steel 316' }, { label: 'Hose Connection', value: '19 mm I.D.' }]); });
  it('saves rows in the admin order and keeps the plain-text copy in step', () => {
    const d = sanitizeProductContent({ spec_rows: [{ label: 'Construction', value: 'Two-Cup Design' }, { label: '', value: '' }, { label: 'Material', value: 'SS 316' }] });
    expect(d['spec_rows']).toEqual([{ label: 'Construction', value: 'Two-Cup Design' }, { label: 'Material', value: 'SS 316' }]);
    expect(d['specifications']).toBe('Construction: Two-Cup Design\nMaterial: SS 316');
  });
});

describe('global attributes', () => {
  const t = (name: string) => ({ id: name.replace(/\W/g, ''), name, color: '' });
  it('accepts reusable attributes with their values', () => { expect(attributesSchema.parse({ attributes: [{ id: 'a1', name: 'Engine Power (HP)', display: 'buttons', terms: [t('50 HP'), t('100 HP')] }] }).attributes[0]?.terms).toHaveLength(2); });
  it('refuses two attributes with the same name', () => { expect(() => attributesSchema.parse({ attributes: [{ id: 'a1', name: 'Color', terms: [] }, { id: 'a2', name: 'color', terms: [] }] })).toThrow(/two attributes/); });
  it('refuses the same value twice in one attribute', () => { expect(() => attributesSchema.parse({ attributes: [{ id: 'a1', name: 'Color', terms: [t('Black'), { ...t('black'), id: 'b2' }] }] })).toThrow(/twice/); });
});
