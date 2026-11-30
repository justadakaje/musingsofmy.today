import type { APIRoute } from 'astro';
import { renderLogOgPng, renderPostOgPng } from '../../lib/og-card';
import { getLogs, type LogEntry } from '../../lib/logs';
import { getPosts, type Post } from '../../lib/posts';

export async function getStaticPaths() {
  const [posts, logs] = await Promise.all([getPosts(), getLogs()]);
  return [
    ...posts
      .filter((post) => !post.data.cover)
      .map((post) => ({
        params: { id: post.id },
        props: { kind: 'post' as const, entry: post },
      })),
    ...logs.map((log) => ({
      params: { id: `log-${log.id}` },
      props: { kind: 'log' as const, entry: log },
    })),
  ];
}

export const GET: APIRoute = async ({ props }) => {
  const { kind, entry } = props as
    | { kind: 'post'; entry: Post }
    | { kind: 'log'; entry: LogEntry };
  const png = kind === 'log' ? await renderLogOgPng(entry) : await renderPostOgPng(entry);
  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
