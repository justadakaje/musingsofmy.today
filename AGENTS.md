# Project Rules — musingsofmy.today

- **Public Blog Boundary:** This repository is public. Never commit operational automation scripts, OAuth flows, API tokens, subscriber exports, or personal streaming utilities here — those belong in private `d:\Code\GitHub\livestream-production\`.
- **Cloudflare Workers Static Assets:** Because `wrangler.jsonc` exists at repo root, use Wrangler / `npm run deploy` (or `cf` only for account/zone inspection) per platform config. Notice `wrangler.jsonc` uses `"not_found_handling": "404-page"` (`src/pages/404.astro`), which renders an opaque `#05070a` HTML page.
- **Route Removal Check:** Before removing files from `public/`, grep sibling repos, `~/.gemini/config/skills/`, and `%APPDATA%\slobs-client\SceneCollections\*.json` for references, and preserve compatibility redirects in `astro.config.mjs` when needed.
- **Validation Gate:** Run `npm run check` and `npm run build` / `npm run validate` after content, layout, or routing edits.

## Project context (shared by Claude Code and Antigravity)

*Section added 2026-11-26 from the README, code and git history. The rules above are unchanged.*

### What this is

Kenneth Henseler's blog as content-as-code. Public repo. Production is https://musingsofmy.today. Every URL from the WordPress.com years still resolves.

### Stack

- Astro 7 + MDX, Pagefind search, TypeScript; Node `>=22.12`.
- Cloudflare Workers static assets (`wrangler.jsonc`); only `/api/*` runs Worker code (`src/worker/index.ts`).
- Posts: `src/content/posts/YYYY-MM-DD-slug/index.mdx` (the folder name is the URL). Site config: `src/site.ts`; home page data: `src/data/home.ts`.
- `src/styles/tokens.css` is copied from `kenhenchan-design-system`. Don't edit it here.
- Comments: archived WordPress comments in `data/wpcom/comments.json`; new comments via Giscus (`GISCUS` in `src/site.ts`).

### Build, test, deploy

```bash
npm ci
npm run check      # astro check
npm run build      # Astro + Pagefind
npm run validate   # URLs, word counts, RSS, internal links -> VALIDATION.md
npm test           # Worker tests
```

GitHub Actions (`.github/workflows/ci.yml`) builds, validates, then deploys `main` to production and pull requests to a preview URL. Deploys skip when the Cloudflare secrets are missing. Merge through a PR after the preview looks right.

### Key decisions

- 2026-11-04: Moved off WordPress.com to Astro on Cloudflare Workers static assets; DNS on Cloudflare; `www` 301s to the apex. `data/wpcom/` is the frozen baseline the checks compare against.
- 2026-11-10: Livestream overlay, Spotify auth and daemons moved out of this public repo.
- 2026-11-14: Operational docs, handoffs, scripts and Archify receipts stay local-only (PR #1). Static podcast RSS feeds added.
- 2026-11-15: Real-world locations in fiction posts are generalized before publishing.
- 2026-11-25: Dynamic OG cards, 2x2 Projects grid, Archify trailing-slash redirect, Giscus fallback for zero-comment posts (PR #2).
- 2026-11-26: Air-gapped newsletter dispatch (`/api/subscribe/dispatch`), Cloudflare Web Analytics & Turnstile on `/subscribe/`, live Discord thread previews (`/api/discord/thread/:postId`), and Cloudflare Workers migration post (PR #4, Wave 2).
- 2026-11-28: Discovery & UX polish (mobile nav drawer, RSS discovery, series nav, code copy & heading anchors, 404 search), Section & Podcast RSS/Transcripts/JSON-LD, `/now/` & `/uses/` living pages, edge-cached Twitch Live Pulse (`/api/live`), IndexNow submission + strict CSP/`_headers`, and migration closeout (Waves 3–5).
- 2026-11-29: ShortURLs via `kenhen.win/s/<code>` → `musingsofmy.today/s/<code>` (deterministic 4-char Base36 codes + optional frontmatter `short:` vanity aliases, `<link rel="shortlink">`, and header/CTA copy chips).
- 2026-11-30: Dedicated `// work.log` (`src/content/logs/YYYY-MM-DD.mdx` -> `/log/`, `/log/YYYY-MM-DD/`, `/log/rss.xml`, `kenhen.win/s/log`) tracking Agy sessions, `/learn` codifications, Claude Code, Git/GitHub, and repo watchers; local harvesting script lives outside this public repo in `~/.gemini/config/skills/daily-work-log/`.
- 2026-12-02: Monthly `// work.log` pattern syntheses (`src/content/rollups/YYYY-MM.mdx` -> `/log/YYYY-MM/`, `/og/log-YYYY-MM.png`, `kenhen.win/s/log-YYYY-MM`, `/log/rss.xml`) with structured `experiments[]` grading ledger.
- 2026-12-05: Automated daily `// work.log` publishing via isolated `work-log-publisher` worktree, full validation gate, and PR squash-merge; retired Grok Bot (`Zeph`) brief polling.
- 2026-12-20: Wave 7 analytics & momentum (`BLOG-26`–`BLOG-30`, PR #19): curated evergreen next-read bridges outside `[data-post-body]` (`data-wc-ignore`) + priority pins in `src/lib/related.ts` + tag discovery footers; `<ArchifyEmbed>` lazy `?embed=1` component + auto-hiding standalone return nav; `BreadcrumbList`/enriched `BlogPosting` JSON-LD + zero-JS `PostCta` share links; accessible `.prose .table-wrapper` regions + `44px` coarse-pointer targets (`src/styles/mobile-cwv.css`); intrinsic embed/media sizing + `scripts/check-cwv.mjs` (`validate:cwv`, Check #6 in `validate.mjs`).

### In flight (as of 2026-11-28)

- None — Waves 3–5 complete and legacy import closeout (`BLOG-24`) resolved.

## Working across Claude Code and Antigravity

Both tools work in this repo, and neither can see the other's chat history. This file is the shared memory between them.

- Read this file before starting. `CLAUDE.md` and `GEMINI.md` only point here.
- When a session makes a decision a later session needs (a convention, a rejected approach, a version pin, a domain or config change), add a dated line under **Key decisions** in the same PR.
- Update **In flight** when multi-session work starts or finishes.
- Mark anything not verified against the code or history as *inferred*.
