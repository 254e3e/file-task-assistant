import assets from './image-assets.json';

export const imageAssets = assets as Record<string, { display: { url: string; width: number; height: number }; thumb?: { url: string; width: number; height: number } }>;

export function imageSourceSet(path: string): string | undefined {
  const image = imageAssets[path];
  if (!image) return;
  return [image.thumb && `${image.thumb.url} ${image.thumb.width}w`, `${image.display.url} ${image.display.width}w`].filter(Boolean).join(', ');
}

export const storefrontSecurityHeaders = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'content-security-policy': "base-uri 'self'; object-src 'none'; frame-ancestors 'self' https://*.lovable.app https://lovable.dev https://*.lovable.dev; upgrade-insecure-requests",
};

export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}