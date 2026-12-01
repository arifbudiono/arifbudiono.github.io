import type { APIContext } from 'astro';
import { SITE } from '../config';

// Generated so the sitemap URL follows SITE.url / astro `site`.
export function GET(context: APIContext) {
  const sitemap = new URL('/sitemap-index.xml', context.site ?? SITE.url).href;
  const body = ['User-agent: *', 'Allow: /', 'Disallow: /pagefind/', '', `Sitemap: ${sitemap}`, ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
