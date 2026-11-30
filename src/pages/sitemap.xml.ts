/**
 * /sitemap.xml at the same address WordPress used, so Search Console needs no change.
 */
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';
import { getLogs, logPath } from '../lib/logs';
import { getPosts, postPath } from '../lib/posts';
import { SECTIONS, SITE } from '../site';

export async function GET(context: APIContext) {
  const site = context.site ?? new URL(SITE.url);
  const [posts, logs, pages] = await Promise.all([getPosts(), getLogs(), getCollection('pages')]);
  const urls: { loc: string; lastmod?: Date }[] = [
    { loc: '/', lastmod: posts[0]?.data.date },
    { loc: '/archive/' },
    { loc: '/log/', lastmod: logs[0]?.data.date },
    { loc: '/podcasts/' },
    { loc: '/subscribe/' },
    { loc: '/now/' },
    { loc: '/uses/' },
    ...pages.map((p) => ({ loc: `/${p.id}/`, lastmod: p.data.updated })),
    ...SECTIONS.map((s) => ({ loc: `/section/${s.id}/` })),
    ...posts.map((p) => ({ loc: postPath(p), lastmod: p.data.updated ?? p.data.date })),
    ...logs.map((l) => ({ loc: logPath(l), lastmod: l.data.updated ?? l.data.date })),
    // Tag archives (/tag/<slug>/) are intentionally omitted to avoid thin-archive indexing bloat in Search Console.
  ];
  const body =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls
      .map((u) => `  <url><loc>${new URL(u.loc, site)}</loc>${u.lastmod ? `<lastmod>${u.lastmod.toISOString()}</lastmod>` : ''}</url>`)
      .join('\n') +
    '\n</urlset>\n';
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
