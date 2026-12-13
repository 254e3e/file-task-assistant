import { describe, it, expect } from 'vitest';
import { chromeDefaults, resolveChrome, safeChromeUrl, socialBadge, validChrome } from '../../public/storefront-chrome-config.js';
describe('header/footer settings',()=>{
 it('preserves unedited footer settings when the header changes',()=>{const v=resolveChrome({header:{...chromeDefaults.header,shipping:'Updated'}});expect(v.header.shipping).toBe('Updated');expect(v.footer.quick_links).toEqual(chromeDefaults.footer.quick_links);});
 it('rejects executable and cross-origin protocol-relative links',()=>{expect(safeChromeUrl('javascript:alert(1)')).toBe(false);expect(safeChromeUrl('//example.com')).toBe(false);expect(safeChromeUrl('/\\example.com')).toBe(false);});
 it('validates added footer links before saving',()=>{const v=resolveChrome();v.footer={...v.footer,quick_links:[{label:'Bad link',url:'javascript:alert(1)'}]};expect(validChrome(v)).toBe(false);expect(safeChromeUrl('/contact')).toBe(true);});
});describe('footer icons',()=>{
 it('defaults to Dive With Us, We Accept and Shipping & Delivery with five icons each',()=>{const g=resolveChrome().footer.badge_groups;expect(g.map(x=>x.title)).toEqual(['Dive With Us','We Accept','Shipping & Delivery']);expect(g.map(x=>x.items.length)).toEqual([5,5,5]);});
 it('keeps saved headings and links when other footer text changes',()=>{const v=resolveChrome({footer:{...chromeDefaults.footer,badge_groups:[{title:'Follow us',items:[{label:'Instagram',image:'/footer-icons/instagram.svg',url:'https://instagram.com/x'}]}]}});expect(v.footer.badge_groups[0]?.title).toBe('Follow us');expect(validChrome(v)).toBe(true);});
 it('rejects unsafe icon links',()=>{const v=resolveChrome();v.footer={...v.footer,badge_groups:[{title:'X',items:[{label:'Bad',image:'/a.svg',url:'javascript:alert(1)'}]}]};expect(validChrome(v)).toBe(false);});
});

describe('footer social icons', () => {
  it('leaves a social icon without a link unclickable', () => {
    expect(socialBadge({ label: 'TikTok', image: '/footer-icons/tiktok.svg', url: '' }, {}).url).toBe('');
  });
  it('uses the Contact & social link when the icon has none', () => {
    expect(socialBadge({ label: 'Instagram', image: '/footer-icons/instagram.svg', url: '' }, { instagram: 'https://instagram.com/captainmarine' }).url).toBe('https://instagram.com/captainmarine');
  });
  it('keeps non-social icons such as payment logos unchanged', () => {
    expect(socialBadge({ label: 'Visa', image: '/footer-icons/visa.svg', url: '' }, {})).toEqual({ label: 'Visa', image: '/footer-icons/visa.svg', url: '' });
  });
});

describe('social links typed without https', () => {
  it('turns bare and http links into clickable https links', async () => {
    const { normalizeSocialUrl } = await import('../../public/storefront-chrome-config.js');
    expect(normalizeSocialUrl('facebook.com/captainmarine')).toBe('https://facebook.com/captainmarine');
    expect(normalizeSocialUrl('http://www.instagram.com/cm')).toBe('https://www.instagram.com/cm');
    expect(normalizeSocialUrl('javascript:alert(1)')).toBe('');
    expect(socialBadge({ label: 'Facebook', image: '/footer-icons/facebook.svg', url: '' }, { facebook: 'www.facebook.com/cm' }).url).toBe('https://www.facebook.com/cm');
  });
});

describe('editable header navigation',()=>{
 it('keeps the original menus when no navigation list was saved',()=>{const h=resolveChrome().header;expect(h.navigation.filter(x=>x.header).map(x=>x.label)).toEqual(['Home','Shop','Shop by Category','Shop by Brand']);});
 it('supports adding, ordering and removing links without restoring removed pages',()=>{const h=resolveChrome().header;h.navigation=[{label:'Contact us',url:'/contact',header:true,menu:true},{label:'Our store',url:'/shop',header:true,menu:false}];const v=resolveChrome({header:h});expect(v.header.navigation.map(x=>x.url)).toEqual(['/contact','/shop']);expect(validChrome(v)).toBe(true);h.navigation=[];expect(resolveChrome({header:h}).header.navigation).toEqual([]);});
 it('rejects an unsafe or unnamed menu link',()=>{const v=resolveChrome();v.header={...v.header,navigation:[{label:'Unsafe',url:'javascript:alert(1)',header:true,menu:true}]};expect(validChrome(v)).toBe(false);v.header.navigation=[{label:'',url:'/contact',header:true,menu:true}];expect(validChrome(v)).toBe(false);});
 it('preserves old custom menu labels and dropdown behavior',()=>{const h={...chromeDefaults.header,home_label:'Start'};delete (h as Partial<typeof h>).navigation;const v=resolveChrome({header:h});expect(v.header.navigation[0]?.label).toBe('Start');expect(v.header.navigation[2]?.kind).toBe('categories');});
});
