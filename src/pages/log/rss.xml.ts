/**
 * /log/rss.xml: dedicated RSS 2.0 feed for daily // work.log entries.
 */
import type { APIContext } from 'astro';
import { getLogs, getRollups } from '../../lib/logs';
import { buildLogRssResponse } from '../../lib/rss';
import { SITE } from '../../site';

export async function GET(context: APIContext) {
  const site = context.site ?? new URL(SITE.url);
  const [logs, rollups] = await Promise.all([getLogs(), getRollups()]);
  return buildLogRssResponse({
    title: `${SITE.title} · work.log`,
    description: 'Daily open-source engineering, Antigravity (/learn), Claude Code, and GitHub session logs.',
    selfPath: '/log/rss.xml',
    logs,
    rollups,
    site,
  });
}
