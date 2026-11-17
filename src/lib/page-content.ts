import defaults from './page-content-defaults.json';
export const websitePages = defaults;
export type PageKey = keyof typeof defaults;
export type PageEdits = { values: Record<string,string>; sections: {title:string;text:string}[] };
export function safePageUrl(value:string,image=false){return value==='' || /^\/(?!\/)/.test(value) || /^https:\/\//i.test(value) || (!image && /^(mailto:|tel:)/i.test(value));}
export function validatePageEdits(value:unknown):PageEdits{
 if(!value || typeof value!=='object')throw new Error('Page content is required.');
 const v=value as PageEdits;
 if(!v.values || typeof v.values!=='object' || Object.keys(v.values).length>250)throw new Error('Invalid page fields.');
 for(const t of Object.values(v.values))if(typeof t!=='string' || t.length>20000)throw new Error('Page text is too long.');
 if(!Array.isArray(v.sections) || v.sections.length>50 || v.sections.some(s=>typeof s.title!=='string' || typeof s.text!=='string' || s.title.length>300 || s.text.length>20000))throw new Error('Invalid page sections.');
 return v;
}

export const privacyDisclosure = {title:'Website data and visitor analytics',text:'We use account sign-in to keep customer sessions in your browser. Contact details, addresses, orders and unfinished checkout details are stored in Lovable Cloud for customer support and order processing. Images supplied by administrators are stored with the website. Quotation and service requests use FormSubmit and are sent to the configured recipient; their submitted details and attachments are processed by that service. Quotation country flags are loaded from FlagCDN, which receives requests from your browser. Google handles Google sign-in when you choose it.\n\nLovable visitor analytics uses no cookies, stores nothing on your device, does not keep IP addresses and does not identify visitors. Page visits, referral sources, country, browser, operating system, device type, time on site, page loading speed, errors and clicks on buttons and links are recorded for every visitor. Detailed data is kept for 90 days and daily summaries for a year. Lovable collects this data for us. Lovable’s privacy policy explains how it handles it: https://lovable.dev/privacy.'};
