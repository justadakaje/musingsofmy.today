/**
 * /llms.txt: concise plain-text index of site structure, shows, projects, and latest posts
 * for LLM/agent discovery following the llms.txt convention.
 */
import type { APIContext } from 'astro';
import { PROJECTS } from '../data/home';
import { getLogs, getRollups, logPath, rollupPath } from '../lib/logs';
import { fmtDate, getPosts, postPath } from '../lib/posts';
import { SECTIONS, SHOWS, SHOW_IDS, SITE, sectionById } from '../site';

const LATEST_LIMIT = 15;

export async function GET(context: APIContext) {
  const site = context.site ?? new URL(SITE.url);
  const abs = (p: string) => new URL(p, site).toString();
  const [allPosts, allLogs, rollups] = await Promise.all([getPosts(), getLogs(), getRollups()]);
  const posts = allPosts.slice(0, LATEST_LIMIT);
  const logs = allLogs.slice(0, 7);

  const lines: string[] = [
    `# ${SITE.title}`,
    '',
    `> ${SITE.description} Written by ${SITE.author}.`,
    '',
    `- URL: ${site.toString()}`,
    `- RSS: ${abs('/rss.xml')}`,
    `- Work Log: ${abs('/log/')} (RSS: ${abs('/log/rss.xml')})`,
    `- Subscribe: ${abs('/subscribe/')}`,
    `- Now: ${abs('/now/')}`,
    `- Uses: ${abs('/uses/')}`,
    `- Search: ${abs('/search/')}`,
    `- Archive: ${abs('/archive/')}`,
    `- Podcasts: ${abs('/podcasts/')}`,
    '',
    '## Sections',
    '',
    ...SECTIONS.map((s) => `- [${s.label}](${abs(`/section/${s.id}/`)}) (RSS: ${abs(`/section/${s.id}/rss.xml`)}): ${s.blurb}`),
    '',
    '## Podcasts',
    '',
    ...SHOW_IDS.map((id) => {
      const s = SHOWS[id];
      return `- ${s.name} (${s.kicker}): ${s.blurb} Apple Podcasts: ${s.apple} | Spotify: ${s.spotify} | RSS: ${abs(s.rss)}`;
    }),
    '',
    '## Projects',
    '',
    ...PROJECTS.map((pr) => {
      const links = pr.links.map((l) => `${l.label}: ${l.href}`).join(' | ');
      return `- ${pr.name} (${pr.status.label}): ${pr.blurb} ${links}`;
    }),
    '',
    `## Latest ${posts.length} Posts`,
    '',
    ...posts.map((p) => {
      const sec = sectionById(p.data.section).label;
      const desc = p.data.description ? ` — ${p.data.description}` : '';
      return `- [${p.data.title}](${abs(postPath(p))}) (${fmtDate(p.data.date)}, ${sec})${desc}`;
    }),
    ...(rollups.length > 0
      ? [
          '',
          '## Monthly Work Log Syntheses',
          '',
          ...rollups.map((r) => `- [${r.id} · ${r.data.title}](${abs(rollupPath(r))}) — ${r.data.summary}`),
        ]
      : []),
    ...(logs.length > 0
      ? [
          '',
          `## Latest ${logs.length} Work Logs`,
          '',
          ...logs.map((l) => `- [${l.id} · ${l.data.title}](${abs(logPath(l))}) (${l.data.surfaces.join(', ')}) — ${l.data.summary}`),
        ]
      : []),
  ];

  return new Response(`${lines.join('\n')}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
