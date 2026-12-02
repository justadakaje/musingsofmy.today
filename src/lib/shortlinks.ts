import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECTIONS, SITE } from '../site.ts';

export interface ShortLinkInput {
  canonicalPath: string;
  customShort?: string;
}

export interface ShortLinkEntry {
  canonicalPath: string;
  hashCode: string;
  customShort?: string;
  code: string;
  shortPath: string;
  shortUrl: string;
  displayUrl: string;
}

export interface ShortLinkRegistry {
  byPath: Map<string, ShortLinkEntry>;
  codeToPath: Map<string, string>;
  entries: ShortLinkEntry[];
}

const POST_FOLDER = /^(\d{4})-(\d{2})-(\d{2})-([a-z0-9][a-z0-9-]*)$/;
const LOG_FILE = /^(\d{4}-\d{2}-\d{2})\.mdx?$/;
const ROLLUP_FILE = /^(\d{4}-\d{2})\.mdx?$/;
const STATIC_CANONICAL_PATHS = ['/', '/log/', '/now/', '/uses/', '/podcasts/', '/archive/', '/subscribe/', '/search/'] as const;

export const BUILTIN_SHORT_ALIASES: Record<string, string> = {
  log: '/log/',
  now: '/now/',
  uses: '/uses/',
  about: '/about/',
  contact: '/contact/',
  podcasts: '/podcasts/',
  archive: '/archive/',
  subscribe: '/subscribe/',
  search: '/search/',
  ...Object.fromEntries(SECTIONS.map((s) => [s.id, `/section/${s.id}/`])),
};

const FNV_OFFSET_BASIS = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const BASE36_SPACE = 1679616n; // 36^4

/** Normalize any route path to its canonical site form (`/` or `/.../`). */
export function normalizeCanonicalPath(pathname: string): string {
  const clean = pathname.split(/[?#]/)[0].replace(/\.html$/i, '');
  if (!clean || clean === '/') return '/';
  const trimmed = clean.replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}/` : '/';
}

/** Deterministic 4-char `[0-9a-z]` Base36 hash from a canonical path + retry salt. */
export function computeShortHash(canonicalPath: string, attempt = 0): string {
  const input = `${normalizeCanonicalPath(canonicalPath)}#${attempt}`;
  const bytes = new TextEncoder().encode(input);
  let h = FNV_OFFSET_BASIS;
  for (const byte of bytes) {
    h ^= BigInt(byte);
    h = BigInt.asUintN(64, h * FNV_PRIME);
  }
  let z = BigInt.asUintN(64, h + 0x9e3779b97f4a7c15n);
  z = BigInt.asUintN(64, (z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n);
  z = BigInt.asUintN(64, (z ^ (z >> 27n)) * 0x94d049bb133111ebn);
  z = z ^ (z >> 31n);
  return Number(z % BASE36_SPACE)
    .toString(36)
    .padStart(4, '0');
}

/** Build a collision-free ShortURL registry for all supplied paths and aliases. */
export function buildShortLinkRegistry(
  inputs: ShortLinkInput[],
  shortUrlBase: string = SITE.shortUrlBase,
): ShortLinkRegistry {
  const base = shortUrlBase.replace(/\/+$/, '');
  const deduped = new Map<string, ShortLinkInput>();
  for (const item of inputs) {
    const canonicalPath = normalizeCanonicalPath(item.canonicalPath);
    const prev = deduped.get(canonicalPath);
    if (prev && prev.customShort && item.customShort && prev.customShort !== item.customShort) {
      throw new Error(`Conflicting custom short codes for "${canonicalPath}"`);
    }
    deduped.set(canonicalPath, {
      canonicalPath,
      customShort: item.customShort ?? prev?.customShort,
    });
  }

  const sorted = [...deduped.values()].sort((a, b) =>
    a.canonicalPath < b.canonicalPath ? -1 : a.canonicalPath > b.canonicalPath ? 1 : 0,
  );

  const codeToPath = new Map<string, string>();
  for (const [alias, target] of Object.entries(BUILTIN_SHORT_ALIASES)) {
    codeToPath.set(alias, normalizeCanonicalPath(target));
  }

  const seenCustom = new Set<string>();
  for (const item of sorted) {
    if (!item.customShort) continue;
    if (seenCustom.has(item.customShort)) {
      throw new Error(`Duplicate custom short alias "${item.customShort}" on "${item.canonicalPath}"`);
    }
    seenCustom.add(item.customShort);
    const existingTarget = codeToPath.get(item.customShort);
    if (existingTarget && existingTarget !== item.canonicalPath) {
      throw new Error(
        `Custom short alias "${item.customShort}" on "${item.canonicalPath}" collides with "${existingTarget}"`,
      );
    }
    codeToPath.set(item.customShort, item.canonicalPath);
  }

  const byPath = new Map<string, ShortLinkEntry>();
  const entries: ShortLinkEntry[] = [];

  for (const item of sorted) {
    let attempt = 0;
    let hashCode = computeShortHash(item.canonicalPath, attempt);
    while (true) {
      const takenTarget = codeToPath.get(hashCode);
      if (!takenTarget || takenTarget === item.canonicalPath) {
        codeToPath.set(hashCode, item.canonicalPath);
        break;
      }
      attempt += 1;
      hashCode = computeShortHash(item.canonicalPath, attempt);
    }

    const code = item.customShort ?? hashCode;
    const shortPath = `/s/${code}`;
    const shortUrl = `${base}${shortPath}`;
    const displayUrl = shortUrl.replace(/^https?:\/\//, '');
    const entry: ShortLinkEntry = {
      canonicalPath: item.canonicalPath,
      hashCode,
      ...(item.customShort ? { customShort: item.customShort } : {}),
      code,
      shortPath,
      shortUrl,
      displayUrl,
    };
    byPath.set(item.canonicalPath, entry);
    entries.push(entry);
  }

  return { byPath, codeToPath, entries };
}

function parseFrontmatterMeta(filePath: string, includeDrafts: boolean): { skip: boolean; customShort?: string } {
  const raw = fs.readFileSync(filePath, 'utf8');
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw)?.[1] ?? '';
  const isDraft = /^draft:\s*true(?:\s|$|#)/m.test(fm);
  if (isDraft && !includeDrafts) return { skip: true };
  const customShort = /^short:\s*["']?([a-z0-9][a-z0-9-]{0,31})["']?(?:\s*(?:#.*)?)?$/m.exec(fm)?.[1];
  return { skip: false, customShort };
}

function findEntryIndex(dirPath: string): string | null {
  for (const ext of ['mdx', 'md']) {
    const candidate = path.join(dirPath, `index.${ext}`);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function resolveRepoRoot(): string {
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, 'src', 'content', 'posts'))) {
    return cwd;
  }
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i += 1) {
    if (fs.existsSync(path.join(dir, 'src', 'content', 'posts'))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
}

function loadRepoInputs(): ShortLinkInput[] {
  const includeDrafts = process.env.NODE_ENV === 'development';
  const repoRoot = resolveRepoRoot();
  const inputs: ShortLinkInput[] = [
    ...STATIC_CANONICAL_PATHS.map((canonicalPath) =>
      canonicalPath === '/log/' ? { canonicalPath, customShort: 'log' } : { canonicalPath },
    ),
    ...SECTIONS.map((s) => ({ canonicalPath: `/section/${s.id}/` })),
  ];

  const pagesDir = path.join(repoRoot, 'src/content/pages');
  if (fs.existsSync(pagesDir)) {
    for (const ent of fs.readdirSync(pagesDir, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const idx = findEntryIndex(path.join(pagesDir, ent.name));
      if (!idx) continue;
      const { skip, customShort } = parseFrontmatterMeta(idx, includeDrafts);
      if (!skip) inputs.push({ canonicalPath: `/${ent.name}/`, customShort });
    }
  }

  const postsDir = path.join(repoRoot, 'src/content/posts');
  if (fs.existsSync(postsDir)) {
    for (const ent of fs.readdirSync(postsDir, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const match = POST_FOLDER.exec(ent.name);
      if (!match) continue;
      const idx = findEntryIndex(path.join(postsDir, ent.name));
      if (!idx) continue;
      const { skip, customShort } = parseFrontmatterMeta(idx, includeDrafts);
      if (skip) continue;
      const [, y, mo, d, slug] = match;
      inputs.push({ canonicalPath: `/${y}/${mo}/${d}/${slug}/`, customShort });
    }
  }

  const logsDir = path.join(repoRoot, 'src/content/logs');
  if (fs.existsSync(logsDir)) {
    for (const ent of fs.readdirSync(logsDir, { withFileTypes: true })) {
      if (!ent.isFile()) continue;
      const match = LOG_FILE.exec(ent.name);
      if (!match) continue;
      const { skip, customShort } = parseFrontmatterMeta(path.join(logsDir, ent.name), includeDrafts);
      if (skip) continue;
      inputs.push({ canonicalPath: `/log/${match[1]}/`, customShort });
    }
  }

  const rollupsDir = path.join(repoRoot, 'src/content/rollups');
  if (fs.existsSync(rollupsDir)) {
    for (const ent of fs.readdirSync(rollupsDir, { withFileTypes: true })) {
      if (!ent.isFile()) continue;
      const match = ROLLUP_FILE.exec(ent.name);
      if (!match) continue;
      const { skip, customShort } = parseFrontmatterMeta(path.join(rollupsDir, ent.name), includeDrafts);
      if (skip) continue;
      inputs.push({ canonicalPath: `/log/${match[1]}/`, customShort });
    }
  }

  return inputs;
}

let cachedRegistry: ShortLinkRegistry | null = null;

function getRepoRegistry(): ShortLinkRegistry {
  if (!cachedRegistry || process.env.NODE_ENV === 'development') {
    cachedRegistry = buildShortLinkRegistry(loadRepoInputs(), SITE.shortUrlBase);
  }
  return cachedRegistry;
}

/** Resolve the ShortURL metadata for any canonical site path, or null when unmapped. */
export function getShortLinkForPath(pathname: string): ShortLinkEntry | null {
  const normalized = normalizeCanonicalPath(pathname);
  return getRepoRegistry().byPath.get(normalized) ?? null;
}

/** Generate deduplicated Cloudflare static _redirects lines for all short codes & aliases. */
export function getShortRedirectRules(registry: ShortLinkRegistry = getRepoRegistry()): string[] {
  const rules: string[] = [
    '# ShortURL redirects (kenhen.win/s/* -> musingsofmy.today/s/* -> canonical destination).',
    '/s / 302',
    '/s/ / 302',
  ];
  const seenSources = new Set<string>(['/s', '/s/']);

  const codes = [...registry.codeToPath.keys()].sort();
  for (const code of codes) {
    const target = registry.codeToPath.get(code)!;
    for (const src of [`/s/${code}`, `/s/${code}/`]) {
      if (seenSources.has(src)) continue;
      seenSources.add(src);
      rules.push(`${src} ${target} 301`);
    }
  }
  return rules;
}
