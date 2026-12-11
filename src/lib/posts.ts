import { getCollection, type CollectionEntry } from 'astro:content';

// Drafts show in `npm run dev`, or in a build when SHOW_DRAFTS=true. They never reach RSS.
export const showDrafts = import.meta.env.DEV || process.env.SHOW_DRAFTS === 'true';

export async function getPosts({ includeDrafts = showDrafts } = {}) {
  const all = await getCollection('blog', (p: CollectionEntry<'blog'>) => includeDrafts || !p.data.draft);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

// The post's preview image: `image` from the front matter, else the first image in the body.
export function coverOf(post: CollectionEntry<'blog'>): { src: string; alt: string } | null {
  if (post.data.image) return { src: post.data.image, alt: post.data.imageAlt ?? '' };
  const body = post.body ?? '';
  const html = body.match(/<img[^>]*\ssrc="([^"]+)"[^>]*>/);
  const md = body.match(/!\[([^\]]*)\]\(([^)\s]+)/);
  const hi = html?.index ?? Infinity, mi = md?.index ?? Infinity;
  if (html && hi <= mi) return { src: html[1], alt: html[0].match(/\salt="([^"]*)"/)?.[1] ?? '' };
  if (md) return { src: md[2], alt: md[1] };
  return null;
}

// Topics that have at least one post, with their posts, in the order of TOPICS.
export async function getTopics() {
  const { TOPICS } = await import('../data/topics');
  const posts = await getPosts();
  return TOPICS.map((t) => ({ ...t, posts: posts.filter((p) => p.data.tags.includes(t.id)) })).filter((t) => t.posts.length > 0);
}

export function readingTime(text = '') {
  return Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 220));
}

export const fmt = (d: Date, opts: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', year: 'numeric' }) =>
  d.toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
