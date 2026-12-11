import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { SITE } from '../data/site';
import { getPosts } from '../lib/posts';
import { topic } from '../data/topics';

export async function GET(context: APIContext) {
  const posts = await getPosts({ includeDrafts: false });
  return rss({
    title: `${SITE.name}: writing`,
    description: 'Notes from cloud infrastructure labs and customer work.',
    site: context.site!,
    items: posts.map((p) => ({ title: p.data.title, description: p.data.description, pubDate: p.data.date, link: `/blog/${p.id}/`, categories: p.data.tags.map((t) => topic(t).label) })),
  });
}
