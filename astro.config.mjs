// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// The live address. SITE_URL in Cloudflare Pages overrides it, for example for a preview domain.
const site = process.env.SITE_URL || 'https://www.danmauser.com';

export default defineConfig({
  site,
  trailingSlash: 'ignore',
  integrations: [sitemap()],
  build: { format: 'directory' },
});
