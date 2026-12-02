import type { APIRoute } from 'astro';

export const prerender = true;

export const GET: APIRoute = ({ site }) => {
  const sitemapURL = new URL('/sitemap.xml', site);

  // /dev/ and /preview/ are development and staging pages (also noindex).
  const body = ['User-agent: *', 'Allow: /', 'Disallow: /dev/', 'Disallow: /preview/', '', `Sitemap: ${sitemapURL}`, ''].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
