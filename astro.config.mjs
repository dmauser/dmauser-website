// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readdirSync, readFileSync } from 'node:fs';

// The live address. SITE_URL in Cloudflare Pages overrides it, for example for a preview domain.
const site = process.env.SITE_URL || 'https://www.danmauser.com';

// Last-updated date for each blog post (its `updated`, else its `date`), for the sitemap.
const postDates = new Map();
for (const f of readdirSync('./src/content/blog')) {
  const m = /^(.*)\.mdx?$/.exec(f);
  if (!m) continue;
  const fm = readFileSync(`./src/content/blog/${f}`, 'utf8').split(/^---\s*$/m)[1] ?? '';
  const when = /^updated:\s*(\S+)/m.exec(fm)?.[1] ?? /^date:\s*(\S+)/m.exec(fm)?.[1];
  if (when && !Number.isNaN(Date.parse(when))) postDates.set(`/blog/${m[1]}/`, new Date(when).toISOString());
}

export default defineConfig({
  site,
  trailingSlash: 'ignore',
  integrations: [
    sitemap({
      // /blog/topics/ only redirects to /blog/.
      filter: (page) => !page.endsWith('/blog/topics/'),
      serialize(item) {
        const when = postDates.get(new URL(item.url).pathname);
        return when ? { ...item, lastmod: when } : item;
      },
    }),
  ],
  build: { format: 'directory' },
});
