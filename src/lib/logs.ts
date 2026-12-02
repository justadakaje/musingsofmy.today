import { getCollection, type CollectionEntry } from 'astro:content';
import { SITE } from '../site';
import { localDate } from './posts';

export type LogEntry = CollectionEntry<'logs'>;
export type RollupEntry = CollectionEntry<'rollups'>;
export type SurfaceId = 'agy-desktop' | 'agy-cli' | 'claude-desktop' | 'claude-cli' | 'grok-bot';

export const SURFACE_META: Record<SurfaceId, { label: string; short: string; cls: string }> = {
  'agy-desktop': { label: 'Agy Desktop', short: 'AGY', cls: 'agy' },
  'agy-cli': { label: 'Agy CLI', short: 'AGY CLI', cls: 'agy-cli' },
  'claude-desktop': { label: 'Claude Desktop', short: 'CLAUDE', cls: 'claude' },
  'claude-cli': { label: 'Claude CLI', short: 'CLAUDE CLI', cls: 'claude' },
  'grok-bot': { label: 'Zeph (Grok Bot)', short: 'ZEPH', cls: 'grok' },
};

const LOG_ID = /^\d{4}-\d{2}-\d{2}$/;
const ROLLUP_ID = /^\d{4}-\d{2}$/;

/**
 * Canonical URL path for a daily work log (`/log/YYYY-MM-DD/`).
 * Validates that the filename date matches `date` in SITE.timezone.
 */
export function logPath(log: LogEntry): string {
  if (!LOG_ID.test(log.id)) {
    throw new Error(`Work log "${log.id}" must be named YYYY-MM-DD.mdx.`);
  }
  const dated = localDate(log.data.date);
  if (dated !== log.id) {
    throw new Error(
      `Work log "${log.id}": filename says ${log.id} but date is ${dated} in ${SITE.timezone}. ` +
        `Quote the date with its America/Chicago offset (e.g. "${log.id}T20:00:00-06:00").`,
    );
  }
  return `/log/${log.id}/`;
}

/**
 * Canonical URL path for a monthly work log synthesis (`/log/YYYY-MM/`).
 * Validates filename `YYYY-MM.mdx`, matching `month` frontmatter, and `date` within that month.
 */
export function rollupPath(rollup: RollupEntry): string {
  if (!ROLLUP_ID.test(rollup.id)) {
    throw new Error(`Monthly rollup "${rollup.id}" must be named YYYY-MM.mdx.`);
  }
  if (rollup.data.month !== rollup.id) {
    throw new Error(`Monthly rollup "${rollup.id}": frontmatter month is "${rollup.data.month}".`);
  }
  const dated = localDate(rollup.data.date);
  if (!dated.startsWith(rollup.id)) {
    throw new Error(
      `Monthly rollup "${rollup.id}": date is ${dated} in ${SITE.timezone}, expected ${rollup.id}-*.`,
    );
  }
  return `/log/${rollup.id}/`;
}

/** Published daily work logs, newest first. Drafts build only in `astro dev`. */
export async function getLogs(): Promise<LogEntry[]> {
  const all = await getCollection('logs', ({ data }) => import.meta.env.DEV || !data.draft);
  return all.sort((a, b) => {
    const diff = b.data.date.valueOf() - a.data.date.valueOf();
    return diff !== 0 ? diff : b.id.localeCompare(a.id);
  });
}

/** Published monthly rollups, newest month first. Drafts build only in `astro dev`. */
export async function getRollups(): Promise<RollupEntry[]> {
  const all = await getCollection('rollups', ({ data }) => import.meta.env.DEV || !data.draft);
  return all.sort((a, b) => b.id.localeCompare(a.id));
}

export function fmtCompactTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

export function fmtDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function totalTokens(t: LogEntry['data']['metrics']['tokens']): number {
  return t.agy_input + t.agy_cached + t.agy_output + t.claude_input + t.claude_cached + t.claude_output;
}
