# dmauser-website

Personal site for Azure networking labs and writing. Built with [Astro](https://astro.build), hosted on Cloudflare Pages (free plan).

- **Home:** a dotted globe where each route is a lab, then recent labs and writing side by side, then every lab by topic.
- **Labs:** pulled from the GitHub API at build time. Each repository gets its own page with its README.
- **Writing:** Markdown files in `src/content/blog/`, with RSS at `/rss.xml`.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:4321, shows draft posts
npm run build      # production build into dist/
npm run preview    # serve dist/
```

Optional: copy `.env.example` to `.env` and add a GitHub token (see below) to see READMEs on lab pages locally.

## Edit the content

| What | Where |
| --- | --- |
| Name, role, LinkedIn link | `src/data/site.ts` (`SITE`) |
| Topic of a lab | `src/data/site.ts` (`DOMAIN_OF`). Unlisted repos are sorted by keywords. |
| Hide a repository | `src/data/site.ts` (`HIDE`) |
| Description for a repo with none | `src/data/site.ts` (`DESCRIPTIONS`), or add one on GitHub |
| Globe routes | `src/data/site.ts` (`ROUTES`, `PLACES`) |
| Deploy button, steps, diagram, changelog for a lab | `src/data/lab-details.ts` |
| Blog posts | `src/content/blog/*.md` |

### Write a post

Create `src/content/blog/my-post.md`:

```md
---
title: My post title
description: One sentence that shows in lists and RSS.
date: 2027-01-15
lab: azure-virtualwan   # optional: links the post and the lab page to each other
draft: false
---

Your text in Markdown.
```

Posts marked `draft: true` show in `npm run dev` but not on the live site.

### Comments and ratings

Published posts end with a 1–5 star rating and a comments section. Each stays hidden until it is set up, so nothing half-working ever shows.

**Comments (giscus, stored as GitHub Discussions)**

1. In the repository settings on GitHub, turn on **Discussions**.
2. Install the giscus app on this repository: https://github.com/apps/giscus
3. Open https://giscus.app, enter `dmauser/dmauser-website`, pick the **Announcements** category, and copy the `data-category-id` value it shows.
4. Paste it into `categoryId` in `GISCUS` in `src/data/site.ts`, then commit and push.

**Ratings (Cloudflare D1, served by the Worker at `/api/rating`)**

1. Sign in once: `npx wrangler login`.
2. Create the database: `npx wrangler d1 create dmauser-ratings`. Copy the `database_id` it prints.
3. Add the binding to `wrangler.jsonc`:
   ```jsonc
   "d1_databases": [
     { "binding": "DB", "database_name": "dmauser-ratings", "database_id": "<the id>", "migrations_dir": "migrations" }
   ]
   ```
4. Create the table: `npx wrangler d1 migrations apply dmauser-ratings --remote`.
5. Set a private salt for hashing visitor IPs: `npx wrangler secret put RATING_SALT` (any long random string).
6. Commit and push. The widget appears once `/api/rating` answers.

Votes are anonymous: one per browser per post (a random id in a cookie), and voting again changes the vote. IPs are never stored, only a salted hash used to cap a network at 3 voters per post and 30 votes an hour. To see the votes: `npx wrangler d1 execute dmauser-ratings --remote --command "SELECT post, COUNT(*), ROUND(AVG(stars),1) FROM ratings GROUP BY post"`.

### Labs snapshot

`src/data/labs-snapshot.json` is used when GitHub can't be reached during a build. Refresh it now and then with `npm run snapshot`.

## Deploy to Cloudflare

The live site runs as a Cloudflare Worker with static assets, configured in `wrangler.jsonc`. `worker/index.js` redirects HTTP to HTTPS and serves `dist/`. Cloudflare builds with `npm run build` and deploys with `npx wrangler deploy` on every push to `main`. The steps below were written for Pages; the build settings and variables are the same.


1. Push this folder to a GitHub repository (for example `dmauser/dmauser-website`).
2. In the Cloudflare dashboard, go to **Workers & Pages**, select **Create**, then the **Pages** tab, then **Connect to Git**, and pick the repository.
3. Build settings:
   - Framework preset: **Astro**
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Environment variables (Production and Preview):
   - `NODE_VERSION` = `22`
   - `GITHUB_TOKEN` = a fine-grained GitHub token with **public repositories (read-only)** access and no other permissions. Mark it as a secret. Without it the site still builds, but lab pages skip the README and builds may hit GitHub's limit of 60 requests an hour.
   - `SITE_URL` = `https://www.danmauser.com`
5. Select **Save and Deploy**. Every push to the main branch publishes the site.

### Keep labs current

Stars and new repositories only change when the site rebuilds. To rebuild daily:

1. In Cloudflare Pages, open the project, then **Settings**, then **Builds**, then **Deploy hooks**, and create a hook for the main branch.
2. In the GitHub repository, go to **Settings**, then **Secrets and variables**, then **Actions**, and add a secret `CF_DEPLOY_HOOK` with that URL.

`.github/workflows/refresh.yml` then triggers a build every morning. That's about 30 builds a month, well inside the free plan's 500.

### Custom domain

In the Pages project, open **Custom domains** and add your domain. Then set `SITE_URL` to it and redeploy, so the sitemap, RSS and canonical links use it.
