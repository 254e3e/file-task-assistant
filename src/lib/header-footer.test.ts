import { describe, it, expect } from 'vitest';
import { chromeDefaults, resolveChrome, safeChromeUrl, validChrome } from '../../public/storefront-chrome-config.js';
describe('header/footer settings',()=>{
 it('preserves unedited footer settings when the header changes',()=>{const v=resolveChrome({header:{...chromeDefaults.header,shipping:'Updated'}});expect(v.header.shipping).toBe('Updated');expect(v.footer.quick_links).toEqual(chromeDefaults.footer.quick_links);});
 it('rejects executable and cross-origin protocol-relative links',()=>{expect(safeChromeUrl('javascript:alert(1)')).toBe(false);expect(safeChromeUrl('//example.com')).toBe(false);expect(safeChromeUrl('/\\example.com')).toBe(false);});
 it('validates added footer links before saving',()=>{const v=resolveChrome();v.footer={...v.footer,quick_links:[{label:'Bad link',url:'javascript:alert(1)'}]};expect(validChrome(v)).toBe(false);expect(safeChromeUrl('/contact')).toBe(true);});
});