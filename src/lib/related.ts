import { getEvergreenRoute } from '../data/evergreen-routing';
import { tagSlug, type Post } from './posts';

/**
 * Rank related posts by curated evergreen priority pins first, then shared
 * tags, section, categories, and podcast show.
 * Excludes the current post and any siblings in the same multi-part series
 * (SeriesNav handles intra-series navigation).
 */
export function getRelatedPosts(current: Post, allPosts: Post[], limit = 3): Post[] {
  if (limit <= 0) return [];

  const currentSeriesId = current.data.series?.id;
  const byId = new Map(allPosts.map((p) => [p.id, p]));
  const pinned: Post[] = [];
  const seenIds = new Set<string>([current.id]);

  const refreshedId = current.data.refreshed_by?.postId;
  if (refreshedId && !seenIds.has(refreshedId)) {
    const candidate = byId.get(refreshedId);
    if (candidate && (!currentSeriesId || candidate.data.series?.id !== currentSeriesId)) {
      pinned.push(candidate);
      seenIds.add(candidate.id);
    }
  }

  const route = getEvergreenRoute(current.id);
  if (route) {
    for (const pinnedId of route.nextIds) {
      if (pinned.length >= limit) break;
      if (seenIds.has(pinnedId)) continue;
      const candidate = byId.get(pinnedId);
      if (!candidate) continue;
      if (currentSeriesId && candidate.data.series?.id === currentSeriesId) continue;
      pinned.push(candidate);
      seenIds.add(candidate.id);
    }
  }

  if (pinned.length >= limit) {
    return pinned.slice(0, limit);
  }

  const currentTags = new Set(current.data.tags.map(tagSlug));
  const currentCategories = new Set(current.data.categories.map((c) => c.trim().toLowerCase()));
  const currentShow = current.data.podcast?.show;

  const scored: Array<{ post: Post; score: number }> = [];

  for (const candidate of allPosts) {
    if (seenIds.has(candidate.id)) continue;
    if (currentSeriesId && candidate.data.series?.id === currentSeriesId) continue;

    let score = 0;

    if (currentTags.size > 0 && candidate.data.tags.length > 0) {
      const candidateTags = new Set(candidate.data.tags.map(tagSlug));
      for (const slug of candidateTags) {
        if (currentTags.has(slug)) score += 4;
      }
    }

    if (candidate.data.section === current.data.section) {
      score += 2;
    }

    if (currentCategories.size > 0 && candidate.data.categories.length > 0) {
      const candidateCategories = new Set(
        candidate.data.categories.map((c) => c.trim().toLowerCase()),
      );
      for (const cat of candidateCategories) {
        if (currentCategories.has(cat)) score += 1;
      }
    }

    if (currentShow && candidate.data.podcast?.show === currentShow) {
      score += 1;
    }

    if (score > 0) {
      scored.push({ post: candidate, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.post.data.date.valueOf() - a.post.data.date.valueOf();
  });

  return [...pinned, ...scored.slice(0, limit - pinned.length).map((entry) => entry.post)];
}
