export const chromeDefaults = {
 header: { logo: '', logo_alt: 'Captain Marine Hardware Trading FZE', search: 'Search products, part numbers, brands...', shipping: '⚓ Free shipping on orders above 1,000 AED! ⚓', whatsapp_label: 'WhatsApp Us', quote_label: 'Get A Quote', quote_link: '/get-a-quote', show_topbar: true, home_label: 'Home', shop_label: 'Shop', categories_label: 'Shop by Category', brands_label: 'Shop by Brand' },
 footer: { logo: '', badges_show: true, badge_groups: [{title:'Dive With Us',items:[{label:'Instagram',image:'/footer-icons/instagram.svg',url:''},{label:'TikTok',image:'/footer-icons/tiktok.svg',url:''},{label:'YouTube',image:'/footer-icons/youtube.svg',url:''},{label:'LinkedIn',image:'/footer-icons/linkedin.svg',url:''},{label:'Facebook',image:'/footer-icons/facebook.svg',url:''}]},{title:'We Accept',items:[{label:'Visa',image:'/footer-icons/visa.svg',url:''},{label:'Mastercard',image:'/footer-icons/mastercard.svg',url:''},{label:'PayPal',image:'/footer-icons/paypal.svg',url:''},{label:'American Express',image:'/footer-icons/amex.svg',url:''},{label:'Cash on Delivery',image:'/footer-icons/cash-on-delivery.svg',url:''}]},{title:'Shipping & Delivery',items:[{label:'DHL',image:'/footer-icons/dhl.svg',url:''},{label:'FedEx',image:'/footer-icons/fedex.svg',url:''},{label:'UPS',image:'/footer-icons/ups.svg',url:''},{label:'Aramex',image:'/footer-icons/aramex.svg',url:''},{label:'DP World',image:'/footer-icons/dp-world.svg',url:''}]}],  description: 'Marine equipment, boat accessories and genuine spare parts from Captain Marine Hardware Trading FZE.', quick_title: 'Quick Links', service_title: 'Customer Service', contact_title: 'Contact Information', copyright: '© 2026 Captain Marine Hardware Trading FZE. All Rights Reserved.', credit: 'Designed for the Marine Industry', quick_links: [{label:'Home',url:'/'},{label:'Shop',url:'/shop'},{label:'All Categories',url:'/categories'},{label:'Wishlist',url:'/wishlist'},{label:'Compare',url:'/compare'},{label:'My Account',url:'/my-account'}], service_links: [{label:'Shopping Cart',url:'/cart'},{label:'Checkout',url:'/checkout'},{label:'Contact Us',url:'/contact'},{label:'Privacy Policy',url:'/privacy-policy'},{label:'WhatsApp Support',url:''}] }
};
export function safeChromeUrl(url) { return typeof url === 'string' && (url === '' || /^\/(?!\/)/.test(url) || /^https:\/\//i.test(url)) && !/[\u0000-\u0020\\]/.test(url); }
export function resolveChrome(value) { const footer={...chromeDefaults.footer,...value?.footer}; for(const key of ['quick_links','service_links']) footer[key]=footer[key].filter(link=>!/^admin login$/i.test(link.label.trim())&&!/^\/(admin|auth)(?:[/?#]|$)/i.test(link.url)); return {header:{...chromeDefaults.header,...value?.header},footer}; }
export function validChrome(value) { return safeChromeUrl(value.header.logo) && safeChromeUrl(value.footer.logo) && safeChromeUrl(value.header.quote_link) && Array.isArray(value.footer.badge_groups) && value.footer.badge_groups.every(g=>g&&typeof g.title==='string'&&Array.isArray(g.items)&&g.items.every(x=>typeof x.label==='string'&&safeChromeUrl(x.image)&&safeChromeUrl(x.url))) && [value.footer.quick_links,value.footer.service_links].every(list=>Array.isArray(list)&&list.every(link=>typeof link.label==='string'&&safeChromeUrl(link.url))); }
/** A social footer icon (by label or icon file) links to its own URL, else the Contact setting's link; without a link it shows but is not clickable. */
export const SOCIAL_KEYS = ['instagram', 'tiktok', 'youtube', 'linkedin', 'facebook'];
/** Accepts links typed as facebook.com/page, www.x.com or http://… and returns a secure https:// link ('' when not a web address). */
export function normalizeSocialUrl(value) {
 let v = String(value || '').trim();
 if (!v) return '';
 if (/^\/\//.test(v)) v = 'https:' + v;
 else if (/^http:\/\//i.test(v)) v = 'https://' + v.slice(7);
 else if (!/^https:\/\//i.test(v) && /^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(v)) v = 'https://' + v;
 return /^https:\/\/[^\s\\]+\.[^\s\\]+/i.test(v) && safeChromeUrl(v) ? v : '';
}
export function socialBadge(item, contact = {}) {
 const key = SOCIAL_KEYS.find(k => String(item.label || '').toLowerCase().replace(/\s+/g, '').includes(k) || new RegExp('/' + k + '\\.svg$', 'i').test(String(item.image || '')));
 if (!key) return item;
 const link = normalizeSocialUrl(item.url) || normalizeSocialUrl(contact[key]);
 return { ...item, social: key, url: link };
}
