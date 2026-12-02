import type { Post } from '../lib/posts';

export interface EvergreenHubCta {
  label: string;
  href: '/section/engineering/' | '/podcasts/';
}

export interface EvergreenRoute {
  /** Folder ID of the evergreen entry post in src/content/posts/. */
  entryId: string;
  /** Short kicker shown in the bridge header. */
  kicker: string;
  /** Concise orientation note for readers arriving via search. */
  summary: string;
  /** Ordered curated follow-up post IDs (honored first by EvergreenBridge and getRelatedPosts). */
  nextIds: readonly string[];
  /** Primary hub CTA (/section/engineering/ or /podcasts/). */
  hub: EvergreenHubCta;
}

export interface ResolvedEvergreenBridge {
  route: EvergreenRoute;
  posts: Post[];
}

export const EVERGREEN_ROUTES: readonly EvergreenRoute[] = [
  {
    entryId: '2025-05-02-y2k38-risks-solutions-and-real-world-implications',
    kicker: '// reader path · legacy systems & reliability',
    summary:
      'Arriving from Y2K38? Continue into current infrastructure post-mortems, legacy ops cascades, and hardware-level failure analysis.',
    nextIds: [
      '2026-11-25-the-patchpocalypse-and-the-great-tech-cascade',
      '2026-11-30-lazarus-dormant-neurons-pir-rca',
      '2026-09-10-ai-sandbox-containment-hugging-face-artifactory-breach',
    ],
    hub: {
      label: 'explore engineering →',
      href: '/section/engineering/',
    },
  },
  {
    entryId: '2026-04-26-deep-research-to-podcast-in-an-hour',
    kicker: '// reader path · ai audio & podcast workflow',
    summary:
      'See how this Deep Research + NotebookLM workflow evolved into the Podcastinator pipeline and flagship episodes across both shows.',
    nextIds: [
      '2026-08-05-ai-podcast-publishing-pipeline',
      '2026-11-30-lazarus-dormant-neurons-pir-rca',
      '2026-11-14-oldest-rock-in-the-tent',
    ],
    hub: {
      label: 'explore podcasts →',
      href: '/podcasts/',
    },
  },
  {
    entryId: '2025-10-04-the-ghost-in-the-machine-finding-reality-between-the-pings',
    kicker: '// reader path · behind the stack',
    summary:
      'Pair this reflection on life between deployments with the platform builds, dual-harness agent workflows, and architecture behind this site.',
    nextIds: [
      '2026-11-26-config-as-code-cloudflare-workers-migration',
      '2026-11-05-inside-the-dual-harness-launch',
      '2026-02-16-from-ticket-taking-to-platform-building-why-we-are-pivoting-to-product-mode',
    ],
    hub: {
      label: 'explore engineering →',
      href: '/section/engineering/',
    },
  },
  {
    entryId: '2025-11-30-turbinetwilight',
    kicker: '// reader path · sonic sequences & ai curation',
    summary:
      'Follow the Electrocessnas flight from November 2025 into newer AI-sequenced mixes and the engineering pipelines powering them.',
    nextIds: [
      '2026-11-19-velvet-static',
      '2026-04-25-terraforming-chamber-04-26-system-migration',
      '2025-11-01-october-ascent-a-journey-through-propeller-synths-and-bass-turbulence',
    ],
    hub: {
      label: 'explore engineering →',
      href: '/section/engineering/',
    },
  },
] as const;

const ROUTE_BY_ENTRY_ID = new Map<string, EvergreenRoute>(
  EVERGREEN_ROUTES.map((route) => [route.entryId, route]),
);

/** Look up curated evergreen routing metadata for a post ID, if configured. */
export function getEvergreenRoute(entryId: string): EvergreenRoute | undefined {
  return ROUTE_BY_ENTRY_ID.get(entryId);
}

/** Resolve curated next-step posts for an evergreen entry post in priority order. */
export function resolveEvergreenBridge(
  entryId: string,
  allPosts: readonly Post[],
): ResolvedEvergreenBridge | undefined {
  const route = getEvergreenRoute(entryId);
  if (!route) return undefined;

  const byId = new Map(allPosts.map((post) => [post.id, post]));
  const posts: Post[] = [];
  for (const id of route.nextIds) {
    if (id === entryId) continue;
    const target = byId.get(id);
    if (target) posts.push(target);
  }
  if (posts.length === 0) return undefined;
  return { route, posts };
}
