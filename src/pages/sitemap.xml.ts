import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { chapterHref } from '../lib/chapters';

export const prerender = true;

/**
 * Every indexable page: the home page, the contents, each chapter and
 * About the Author. Redirects and the 404 are left out.
 * tests/static.test.mjs checks this list against the built pages.
 */
export const GET: APIRoute = async ({ site }) => {
  const chapters = (await getCollection('chapters')).sort((a, b) => a.data.number - b.data.number);
  const routes = ['/', '/contents/', ...chapters.map(({ data }) => chapterHref(data.slug)), '/author/'];
  const urls = routes.map((route) => `  <url><loc>${new URL(route, site)}</loc></url>`).join('\n');

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
