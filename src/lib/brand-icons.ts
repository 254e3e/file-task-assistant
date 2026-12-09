// One official Captain Marine icon set for every page (public, admin, saved store pages, not-found).
// Bump ICON_VERSION when the icon files in public/ change so browsers and Google fetch the new ones.
export const ICON_VERSION = '25';
export const BRAND_ICON_LINKS = [
  { rel: 'icon', href: `/favicon.ico?v=${ICON_VERSION}`, sizes: '16x16 32x32 48x48 64x64' },
  { rel: 'icon', type: 'image/png', sizes: '48x48', href: `/favicon-48x48.png?v=${ICON_VERSION}` },
  { rel: 'icon', type: 'image/png', sizes: '32x32', href: `/favicon-32x32.png?v=${ICON_VERSION}` },
  { rel: 'icon', type: 'image/png', sizes: '16x16', href: `/favicon-16x16.png?v=${ICON_VERSION}` },
  { rel: 'icon', type: 'image/png', sizes: '192x192', href: `/icon-192.png?v=${ICON_VERSION}` },
  { rel: 'apple-touch-icon', sizes: '180x180', href: `/apple-touch-icon.png?v=${ICON_VERSION}` },
  { rel: 'manifest', href: `/site.webmanifest?v=${ICON_VERSION}` },
] as const;

const attr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
export const BRAND_ICON_HTML = BRAND_ICON_LINKS.map((l) => `<link ${Object.entries(l).map(([k, v]) => `${k}="${attr(v)}"`).join(' ')}/>`).join('') + '<meta name="theme-color" content="#0b2a4a"/>';

/** Removes every icon/manifest declaration and adds the official set once. */
export function withBrandIcons(html: string): string {
  return html
    .replace(/<link\b[^>]*rel=["'](?:icon|shortcut icon|apple-touch-icon|apple-touch-icon-precomposed|mask-icon|manifest)["'][^>]*>/gi, '')
    .replace(/<meta\b[^>]*name=["']theme-color["'][^>]*>/gi, '')
    .replace('</head>', `${BRAND_ICON_HTML}</head>`);
}
