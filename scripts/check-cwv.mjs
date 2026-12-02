#!/usr/bin/env node
/**
 * Core Web Vitals HTML invariants across built pages in dist/ (excluding dist/archify/**):
 *   (a) Every local <img> has explicit width and height attributes (prevents CLS).
 *   (b) At most 2 fetchpriority="high" images per page, and none combine fetchpriority="high" with loading="lazy".
 *   (c) Every <iframe> inside [data-post-body] has loading="lazy".
 */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseHTML } from 'linkedom';
import { DIST, walk, rel, ensureBuilt } from './lib/dist.mjs';

const EXTERNAL_OR_DATA_SRC = /^(https?:\/\/|data:|\/\/)/i;

const hasExplicitAttr = (el, name) => {
  const value = el.getAttribute(name);
  return value !== null && value.trim() !== '';
};

export async function run() {
  ensureBuilt();
  const pages = walk(DIST).filter((f) => f.endsWith('.html') && !rel(f).startsWith('dist/archify/'));
  const failed = [];
  let localImgs = 0;
  let highPriorityImgs = 0;
  let bodyIframes = 0;

  for (const page of pages) {
    const pageRel = rel(page);
    const { document } = parseHTML(fs.readFileSync(page, 'utf8'));

    const imgs = [...document.querySelectorAll('img')];
    let pageHighPriority = 0;

    for (const img of imgs) {
      const src = (img.getAttribute('src') ?? '').trim();
      const fp = (img.getAttribute('fetchpriority') ?? '').trim().toLowerCase();
      const loading = (img.getAttribute('loading') ?? '').trim().toLowerCase();

      if (src && !EXTERNAL_OR_DATA_SRC.test(src)) {
        localImgs++;
        if (!hasExplicitAttr(img, 'width') || !hasExplicitAttr(img, 'height')) {
          failed.push({
            rule: 'missing-dimensions',
            page: pageRel,
            detail: `local <img> (${src}) missing explicit width/height`,
          });
        }
      }

      if (fp === 'high') {
        pageHighPriority++;
        highPriorityImgs++;
        if (loading === 'lazy') {
          failed.push({
            rule: 'lazy-high-priority',
            page: pageRel,
            detail: `<img> (${src || 'no src'}) combines fetchpriority="high" with loading="lazy"`,
          });
        }
      }
    }

    if (pageHighPriority > 2) {
      failed.push({
        rule: 'max-high-priority',
        page: pageRel,
        detail: `${pageHighPriority} images have fetchpriority="high" (max 2)`,
      });
    }

    for (const iframe of document.querySelectorAll('[data-post-body] iframe')) {
      bodyIframes++;
      const loading = (iframe.getAttribute('loading') ?? '').trim().toLowerCase();
      if (loading !== 'lazy') {
        const src = (iframe.getAttribute('src') ?? '').trim();
        failed.push({
          rule: 'lazy-iframe',
          page: pageRel,
          detail: `<iframe> (${src || 'no src'}) inside [data-post-body] missing loading="lazy"`,
        });
      }
    }
  }

  const total = localImgs + highPriorityImgs + pages.length + bodyIframes;
  return {
    pages: pages.length,
    total,
    passed: total - failed.length,
    failed,
    counts: { localImgs, highPriorityImgs, bodyIframes },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = await run();
  console.log(
    `CWV invariants: ${r.passed}/${r.total} pass across ${r.pages} pages (${r.counts.localImgs} local imgs, ${r.counts.highPriorityImgs} high-priority imgs, ${r.counts.bodyIframes} post iframes)`,
  );
  for (const f of r.failed.slice(0, 50)) console.log(`  ✗ ${f.page}  [${f.rule}] ${f.detail}`);
  if (r.failed.length > 50) console.log(`  … and ${r.failed.length - 50} more`);
  process.exitCode = r.failed.length ? 1 : 0;
}
