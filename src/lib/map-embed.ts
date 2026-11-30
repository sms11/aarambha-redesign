const ALLOWED_PREFIX = 'https://www.google.com/maps/embed';

/**
 * Normalises the admin-entered map setting to a Google Maps embed URL.
 *
 * Admins usually paste Google's whole "Embed a map" snippet
 * (`<iframe src="https://www.google.com/maps/embed?..." ...>`), so the src is
 * extracted from it. Anything that isn't a Google Maps embed URL returns null,
 * so the public page can never frame an arbitrary site.
 */
export function toMapEmbedUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  const fromSnippet = trimmed.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
  const url = (fromSnippet ?? trimmed).replace(/&amp;/g, '&');
  return url.startsWith(ALLOWED_PREFIX) ? url : null;
}
