export type ChromeLink = { label:string; url:string };
export type ChromeSettings = {header:{logo:string;logo_alt:string;search:string;shipping:string;whatsapp_label:string;quote_label:string;quote_link:string;show_topbar:boolean;home_label:string;shop_label:string;categories_label:string;brands_label:string};footer:{logo:string;description:string;quick_title:string;service_title:string;contact_title:string;copyright:string;credit:string;quick_links:ChromeLink[];service_links:ChromeLink[];badges_show:boolean;badge_groups:ChromeBadgeGroup[]}};
export type ChromeBadge = { label:string; image:string; url:string };
export type ChromeBadgeGroup = { title:string; items:ChromeBadge[] };
export const chromeDefaults:ChromeSettings;
export function safeChromeUrl(url:unknown):boolean;
export function resolveChrome(value?:Partial<ChromeSettings>):ChromeSettings;
export function validChrome(value:ChromeSettings):boolean;