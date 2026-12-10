import { getCollection, type CollectionEntry } from 'astro:content';

// Drafts show in `npm run dev`, or in a build when SHOW_DRAFTS=true. They never reach RSS.
export const showDrafts = import.meta.env.DEV || process.env.SHOW_DRAFTS === 'true';

export async function getPosts({ includeDrafts = showDrafts } = {}) {
  const all = await getCollection('blog', (p: CollectionEntry<'blog'>) => includeDrafts || !p.data.draft);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export function readingTime(text = '') {
  return Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 220));
}

export const fmt = (d: Date, opts: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', year: 'numeric' }) =>
  d.toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
