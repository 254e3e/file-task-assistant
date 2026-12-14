import assets from './image-assets.json';

export const imageAssets = assets as Record<string, { display: { url: string; width: number; height: number }; thumb?: { url: string; width: number; height: number } }>;

export function imageSourceSet(path: string): string | undefined {
  const image = imageAssets[path];
  if (!image) return;
  return [image.thumb && `${image.thumb.url} ${image.thumb.width}w`, `${image.display.url} ${image.display.width}w`].filter(Boolean).join(', ');
}

/** Only catalog uploads support this width query; other URLs must stay untouched. */
export function uploadedImageSourceSet(path: string, version = ''): string | undefined {
  if (!/^\/uploads\/[\w-]+\/[\w-]+\.(jpe?g|png|webp)$/.test(path)) return;
  return [200, 400, 700].map(width => `${path}?w=${width}${version ? `&v=${version}` : ''} ${width}w`).join(', ');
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