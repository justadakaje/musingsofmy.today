import { SECTIONS, SITE } from '../site';

export type JsonLdObject = Record<string, unknown>;
export type JsonLdInput = JsonLdObject | JsonLdObject[];

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface ShareLinks {
  threads: string;
  reddit: string;
  hn: string;
}

function normalizePath(pathname: string): string {
  const clean = pathname.split(/[?#]/)[0].replace(/\.html$/i, '');
  if (!clean || clean === '/') return '/';
  const trimmed = clean.replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}/` : '/';
}

function humanizeSegment(segment: string): string {
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    // Keep raw segment if percent-decoding fails.
  }
  return decoded
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** Derive ordered breadcrumb items from a site pathname (empty for root `/`). */
export function buildBreadcrumbItems(pathname: string, title?: string): BreadcrumbItem[] {
  const norm = normalizePath(pathname);
  if (norm === '/') return [];

  const segments = norm.slice(1, -1).split('/').filter(Boolean);
  if (segments.length === 0) return [];

  const items: BreadcrumbItem[] = [{ name: 'Home', path: '/' }];
  const currentLabel = (fallback: string): string => (title && title.trim() ? title.trim() : fallback);

  if (
    segments.length === 4 &&
    /^\d{4}$/.test(segments[0]) &&
    /^\d{2}$/.test(segments[1]) &&
    /^\d{2}$/.test(segments[2])
  ) {
    items.push({ name: 'Writing', path: '/archive/' });
    items.push({ name: currentLabel(humanizeSegment(segments[3])), path: norm });
    return items;
  }

  const [first, ...rest] = segments;

  if (first === 'archive') {
    items.push({ name: currentLabel('Writing'), path: '/archive/' });
    return items;
  }

  if (first === 'section') {
    items.push({ name: 'Writing', path: '/archive/' });
    if (rest.length > 0) {
      const sec = SECTIONS.find((s) => s.id === rest[0]);
      items.push({ name: currentLabel(sec?.label ?? humanizeSegment(rest[0])), path: norm });
    }
    return items;
  }

  if (first === 'tag') {
    items.push({ name: 'Writing', path: '/archive/' });
    if (rest.length > 0) {
      items.push({ name: currentLabel(`#${rest[0]}`), path: norm });
    }
    return items;
  }

  if (first === 'log') {
    if (rest.length === 0) {
      items.push({ name: currentLabel('Log'), path: '/log/' });
    } else {
      items.push({ name: 'Log', path: '/log/' });
      items.push({ name: currentLabel(rest[rest.length - 1]), path: norm });
    }
    return items;
  }

  if (first === 'podcasts') {
    if (rest.length === 0) {
      items.push({ name: currentLabel('Podcasts'), path: '/podcasts/' });
    } else {
      items.push({ name: 'Podcasts', path: '/podcasts/' });
      items.push({ name: currentLabel(humanizeSegment(rest[rest.length - 1])), path: norm });
    }
    return items;
  }

  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    const segPath = `/${segments.slice(0, i + 1).join('/')}/`;
    const isLast = i === segments.length - 1;
    items.push({
      name: isLast ? currentLabel(humanizeSegment(seg)) : humanizeSegment(seg),
      path: segPath,
    });
  }

  return items;
}

/** Build a Schema.org `BreadcrumbList` JSON-LD object, or `null` on `/` or empty trails. */
export function buildBreadcrumbList(
  pathname: string,
  options: { title?: string; siteUrl?: string } = {},
): JsonLdObject | null {
  const items = buildBreadcrumbItems(pathname, options.title);
  if (items.length < 2) return null;

  const siteUrl = options.siteUrl ?? SITE.url;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: new URL(item.path, siteUrl).toString(),
    })),
  };
}

function isType(node: JsonLdObject, expected: string): boolean {
  const type = node['@type'];
  if (type === expected) return true;
  return Array.isArray(type) && type.includes(expected);
}

/**
 * Enrich JSON-LD payloads with `BlogPosting` site/language metadata and a derived `BreadcrumbList`.
 */
export function enrichJsonLd(
  input: JsonLdInput,
  options: {
    pathname: string;
    title?: string;
    siteUrl?: string;
    noindex?: boolean;
  },
): JsonLdInput {
  const siteUrl = options.siteUrl ?? SITE.url;
  const nodes = (Array.isArray(input) ? input : [input]).map((node) => {
    if (!isType(node, 'BlogPosting')) return node;
    return {
      ...node,
      inLanguage: node.inLanguage ?? 'en-US',
      isPartOf: node.isPartOf ?? {
        '@type': 'WebSite',
        name: SITE.title,
        url: siteUrl,
      },
    };
  });

  const hasBreadcrumb = nodes.some((node) => isType(node, 'BreadcrumbList'));
  if (!options.noindex && !hasBreadcrumb) {
    const breadcrumb = buildBreadcrumbList(options.pathname, {
      title: options.title,
      siteUrl,
    });
    if (breadcrumb) {
      nodes.push(breadcrumb);
    }
  }

  return nodes.length === 1 && !Array.isArray(input) ? nodes[0] : nodes;
}

/** Build zero-JS Threads intent share URL. */
export function buildThreadsShareUrl(title: string, url: string): string {
  const share = new URL('https://www.threads.net/intent/post');
  share.searchParams.set('text', `${title} ${url}`.trim());
  return share.toString();
}

/** Build zero-JS Reddit submit share URL. */
export function buildRedditShareUrl(title: string, url: string): string {
  const share = new URL('https://www.reddit.com/submit');
  share.searchParams.set('url', url);
  share.searchParams.set('title', title);
  return share.toString();
}

/** Build zero-JS Hacker News submitlink share URL. */
export function buildHackerNewsShareUrl(title: string, url: string): string {
  const share = new URL('https://news.ycombinator.com/submitlink');
  share.searchParams.set('u', url);
  share.searchParams.set('t', title);
  return share.toString();
}

/** Build all zero-JS social share URLs for a post or log entry. */
export function buildShareLinks(title: string, url: string): ShareLinks {
  return {
    threads: buildThreadsShareUrl(title, url),
    reddit: buildRedditShareUrl(title, url),
    hn: buildHackerNewsShareUrl(title, url),
  };
}
