import files from './storefront-css-bundle.json';

/** Add-on stylesheets every storefront document loads, in cascade order. `public/storefront-bundle.css` is their concatenation. */
export const BUNDLED_STYLESHEETS: readonly string[] = files;
export const STYLE_BUNDLE = '/storefront-bundle.css';

/** Text of the bundle for the given file reader (used by the build script and the freshness test). */
export function buildStyleBundle(read: (name: string) => string): string {
  return BUNDLED_STYLESHEETS.map(name => `/* ${name} */\n${read(name).trim()}\n`).join('\n');
}

/** Replaces the separate add-on stylesheet links with one link at the first one's place; other links stay where they are. */
export function bundleStylesheetLinks(html: string, version: string): string {
  let placed = false;
  return html.replace(/<link rel="stylesheet" href="\/([\w.-]+\.css)(?:\?[^"]*)?"\s*\/>/g, (tag, name: string) => {
    if (!BUNDLED_STYLESHEETS.includes(name)) return tag;
    if (placed) return '';
    placed = true;
    return `<link rel="stylesheet" href="${STYLE_BUNDLE}?v=${version}"/>`;
  });
}
