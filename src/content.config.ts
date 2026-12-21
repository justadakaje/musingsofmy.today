import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { SECTION_IDS, SHOW_IDS } from './site';

/**
 * Dates must carry a time and a UTC offset, because the permalink date is the
 * *local* date in America/Chicago. "2026-09-24" alone would be read as UTC midnight,
 * which is 2026-09-23 in Indiana/Chicago, and the post would land on the wrong URL.
 * Quote the value in YAML: date: "2026-09-24T21:55:13-05:00"
 */
const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const zonedDate = z
  .union([
    z.string().regex(ISO_WITH_OFFSET, {
      message: 'needs a time and a timezone offset, quoted, e.g. "2026-09-24T21:55:13-05:00"',
    }),
    // Unquoted YAML timestamps arrive as Date objects. They are only safe if they had a
    // time part; the folder-name check in src/lib/posts.ts catches date-only values.
    z.date(),
  ])
  .transform((v) => (v instanceof Date ? v : new Date(v)));

const legacy = z
  .object({
    wpcom_id: z.number().int().positive(),
    /** All-time views on WordPress.com, filled from the stats export (0 = not exported yet). */
    views_all_time: z.number().int().nonnegative().default(0),
    /** Approved comments + pingbacks on WordPress.com; archived in data/wpcom/comments.json. */
    comments: z.number().int().nonnegative().default(0),
    /** RSS <guid> WordPress used. Kept so feed readers don't re-deliver old posts as new. */
    guid: z.string().optional(),
    /** wp.me short link, for reference. */
    short_url: z.string().optional(),
  })
  .strict();

const posts = defineCollection({
  // One folder per post: src/content/posts/YYYY-MM-DD-slug/index.mdx, images beside it.
  loader: glob({
    pattern: '*/index.{md,mdx}',
    base: './src/content/posts',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: ({ image }) =>
    z
      .object({
        title: z.string().min(1),
        date: zonedDate,
        updated: zonedDate.optional(),
        section: z.enum(SECTION_IDS),
        /** Original WordPress categories, kept for history and search. */
        categories: z.array(z.string()).default([]),
        tags: z.array(z.string()).default([]),
        description: z.string().default(''),
        cover: z
          .object({
            src: image(),
            alt: z.string().default(''),
            /** The cover also appears in the post body, so don't repeat it above the text. */
            inline: z.boolean().default(false),
          })
          .strict()
          .optional(),
        podcast: z
          .object({
            show: z.enum(SHOW_IDS),
            episode: z.string().optional(),
            title: z.string().optional(),
            apple: z.url().optional(),
            spotify: z.url().optional(),
            youtube: z.url().optional(),
            transcript: z.string().optional(),
          })
          .strict()
          .optional(),
        featured: z.boolean().default(false),
        terminal: z
          .array(
            z
              .object({
                kind: z.enum(['prompt', 'ok', 'x']),
                text: z.string(),
                note: z.string().optional(),
              })
              .strict(),
          )
          .optional(),
        series: z
          .object({
            id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
            title: z.string().min(1),
            part: z.number().int().positive(),
          })
          .strict()
          .optional(),
        discord_thread: z.string().regex(/^\d{17,20}$/).optional(),
        short: z.string().regex(/^[a-z0-9][a-z0-9-]{0,31}$/).optional(),
        refreshed_by: z
          .object({
            postId: z.string().regex(/^\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]*$/),
            kicker: z.string().optional(),
            summary: z.string().min(1),
            cta: z.string().optional(),
          })
          .strict()
          .optional(),
        draft: z.boolean().default(false),
        legacy: legacy.optional(),
      })
      .strict(),
});

const pages = defineCollection({
  loader: glob({
    pattern: '*/index.{md,mdx}',
    base: './src/content/pages',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: z
    .object({
      title: z.string().min(1),
      description: z.string().default(''),
      updated: zonedDate.optional(),
      short: z.string().regex(/^[a-z0-9][a-z0-9-]{0,31}$/).optional(),
      legacy: legacy.optional(),
    })
    .strict(),
});

const logs = defineCollection({
  loader: glob({
    pattern: '*.{md,mdx}',
    base: './src/content/logs',
    generateId: ({ entry }) => entry.replace(/\.(md|mdx)$/, ''),
  }),
  schema: z
    .object({
      title: z.string().min(1),
      date: zonedDate,
      updated: zonedDate.optional(),
      summary: z.string().min(1),
      surfaces: z
        .array(z.enum(['agy-desktop', 'agy-cli', 'claude-desktop', 'claude-cli', 'grok-bot']))
        .min(1),
      repos: z.array(z.string()).default([]),
      tags: z.array(z.string()).default([]),
      skills_used: z.array(z.string()).default([]),
      mcp_servers: z.array(z.string()).default([]),
      metrics: z
        .object({
          active_minutes: z.number().int().nonnegative().default(0),
          sessions: z
            .object({
              total: z.number().int().nonnegative().default(0),
              agy_desktop: z.number().int().nonnegative().default(0),
              agy_cli: z.number().int().nonnegative().default(0),
              claude_desktop: z.number().int().nonnegative().default(0),
              claude_cli: z.number().int().nonnegative().default(0),
            })
            .strict(),
          prompts: z.number().int().nonnegative().default(0),
          agent_steps: z.number().int().nonnegative().default(0),
          tool_calls: z
            .object({
              total: z.number().int().nonnegative().default(0),
              shell: z.number().int().nonnegative().default(0),
              file_edits: z.number().int().nonnegative().default(0),
              file_reads: z.number().int().nonnegative().default(0),
              mcp: z.number().int().nonnegative().default(0),
              web: z.number().int().nonnegative().default(0),
            })
            .strict(),
          orchestration: z
            .object({
              plan_handoffs: z.number().int().nonnegative().default(0),
              subagents: z.number().int().nonnegative().default(0),
              compactions: z.number().int().nonnegative().default(0),
              learns: z.number().int().nonnegative().default(0),
            })
            .strict(),
          tokens: z
            .object({
              agy_input: z.number().int().nonnegative().default(0),
              agy_cached: z.number().int().nonnegative().default(0),
              agy_output: z.number().int().nonnegative().default(0),
              claude_input: z.number().int().nonnegative().default(0),
              claude_cached: z.number().int().nonnegative().default(0),
              claude_output: z.number().int().nonnegative().default(0),
              cache_hit_pct: z.number().min(0).max(100).default(0),
            })
            .strict(),
          git: z
            .object({
              commits: z.number().int().nonnegative().default(0),
              bot_commits: z.number().int().nonnegative().default(0),
              public_commits: z.number().int().nonnegative().default(0),
              private_commits: z.number().int().nonnegative().default(0),
              files_changed: z.number().int().nonnegative().default(0),
              lines_added: z.number().int().nonnegative().default(0),
              lines_deleted: z.number().int().nonnegative().default(0),
            })
            .strict(),
          github: z
            .object({
              prs_merged: z.number().int().nonnegative().default(0),
              prs_closed: z.number().int().nonnegative().default(0),
              issues_opened: z.number().int().nonnegative().default(0),
              issues_closed: z.number().int().nonnegative().default(0),
            })
            .strict(),
        })
        .strict(),
      learnings: z
        .array(
          z
            .object({
              kind: z.enum(['rule', 'skill']),
              scope: z.string().min(1),
              summary: z.string().min(1),
            })
            .strict(),
        )
        .default([]),
      watchers: z
        .array(
          z
            .object({
              actor: z.string().min(1),
              note: z.string().min(1),
            })
            .strict(),
        )
        .default([]),
      terminal: z
        .array(
          z
            .object({
              kind: z.enum(['prompt', 'ok', 'x']),
              text: z.string(),
              note: z.string().optional(),
            })
            .strict(),
        )
        .optional(),
      short: z.string().regex(/^[a-z0-9][a-z0-9-]{0,31}$/).optional(),
      draft: z.boolean().default(false),
    })
    .strict(),
});

const rollups = defineCollection({
  loader: glob({
    pattern: '*.{md,mdx}',
    base: './src/content/rollups',
    generateId: ({ entry }) => entry.replace(/\.(md|mdx)$/, ''),
  }),
  schema: z
    .object({
      title: z.string().min(1),
      month: z.string().regex(/^\d{4}-\d{2}$/),
      date: zonedDate,
      updated: zonedDate.optional(),
      summary: z.string().min(1),
      surfaces: z
        .array(z.enum(['agy-desktop', 'agy-cli', 'claude-desktop', 'claude-cli', 'grok-bot']))
        .min(1),
      tags: z.array(z.string()).default([]),
      coverage: z
        .object({
          active_days: z.number().int().nonnegative(),
          days_in_month: z.number().int().positive(),
          idle_dates: z.array(z.string()).default([]),
        })
        .strict(),
      metrics: z
        .object({
          active_minutes: z.number().int().nonnegative().default(0),
          active_hours: z.number().nonnegative().default(0),
          sessions: z
            .object({
              total: z.number().int().nonnegative().default(0),
              agy_desktop: z.number().int().nonnegative().default(0),
              agy_cli: z.number().int().nonnegative().default(0),
              claude_desktop: z.number().int().nonnegative().default(0),
              claude_cli: z.number().int().nonnegative().default(0),
            })
            .strict(),
          prompts: z.number().int().nonnegative().default(0),
          agent_steps: z.number().int().nonnegative().default(0),
          tool_calls: z
            .object({
              total: z.number().int().nonnegative().default(0),
              shell: z.number().int().nonnegative().default(0),
              file_edits: z.number().int().nonnegative().default(0),
              file_reads: z.number().int().nonnegative().default(0),
              mcp: z.number().int().nonnegative().default(0),
              web: z.number().int().nonnegative().default(0),
            })
            .strict(),
          orchestration: z
            .object({
              plan_handoffs: z.number().int().nonnegative().default(0),
              subagents: z.number().int().nonnegative().default(0),
              compactions: z.number().int().nonnegative().default(0),
              compactions_per_1k_steps: z.number().nonnegative().default(0),
              learns: z.number().int().nonnegative().default(0),
            })
            .strict(),
          tokens: z
            .object({
              agy_total: z.number().int().nonnegative().default(0),
              claude_total: z.number().int().nonnegative().default(0),
              total: z.number().int().nonnegative().default(0),
              cache_hit_pct: z.number().min(0).max(100).default(0),
            })
            .strict(),
          git: z
            .object({
              commits: z.number().int().nonnegative().default(0),
              bot_commits: z.number().int().nonnegative().default(0),
              public_commits: z.number().int().nonnegative().default(0),
              private_commits: z.number().int().nonnegative().default(0),
              files_changed: z.number().int().nonnegative().default(0),
              lines_added: z.number().int().nonnegative().default(0),
              lines_deleted: z.number().int().nonnegative().default(0),
            })
            .strict(),
          github: z
            .object({
              prs_merged: z.number().int().nonnegative().default(0),
              prs_closed: z.number().int().nonnegative().default(0),
              issues_opened: z.number().int().nonnegative().default(0),
              issues_closed: z.number().int().nonnegative().default(0),
            })
            .strict(),
        })
        .strict(),
      learnings: z
        .array(
          z
            .object({
              date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
              kind: z.enum(['rule', 'skill']),
              scope: z.string().min(1),
              summary: z.string().min(1),
            })
            .strict(),
        )
        .default([]),
      prior_experiments: z
        .array(
          z
            .object({
              id: z.string().min(1),
              title: z.string().min(1),
              metric: z.string().min(1),
              status: z.enum(['validated', 'mixed', 'retired']),
              note: z.string().optional(),
            })
            .strict(),
        )
        .default([]),
      experiments: z
        .array(
          z
            .object({
              id: z.string().min(1),
              title: z.string().min(1),
              hypothesis: z.string().min(1),
              metric: z.string().min(1),
              status: z.enum(['active', 'validated', 'mixed', 'retired']),
            })
            .strict(),
        )
        .default([]),
      post_candidates: z
        .array(
          z
            .object({
              slug: z.string().min(1),
              title: z.string().min(1),
              target_section: z.string().min(1),
            })
            .strict(),
        )
        .default([]),
      short: z.string().regex(/^[a-z0-9][a-z0-9-]{0,31}$/).optional(),
      draft: z.boolean().default(false),
    })
    .strict(),
});

export const collections = { posts, pages, logs, rollups };
