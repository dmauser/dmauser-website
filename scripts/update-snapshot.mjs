// Saves the current list of repositories to src/data/labs-snapshot.json.
// The site uses this file when the GitHub API can't be reached during a build.
// Run: npm run snapshot   (set GITHUB_TOKEN first to avoid rate limits)
import { mkdir, writeFile } from 'node:fs/promises';

const user = 'dmauser';
const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-site-build' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
const keep = ['name', 'description', 'stargazers_count', 'forks_count', 'language', 'topics', 'license', 'pushed_at', 'created_at', 'default_branch', 'html_url', 'homepage', 'fork', 'archived'];

const repos = [];
for (let page = 1; page <= 5; page++) {
  const res = await fetch(`https://api.github.com/users/${user}/repos?per_page=100&type=owner&sort=pushed&page=${page}`, { headers });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const batch = await res.json();
  repos.push(...batch.map((r) => Object.fromEntries(keep.map((k) => [k, k === 'license' ? (r.license ? { spdx_id: r.license.spdx_id } : null) : r[k]]))));
  if (batch.length < 100) break;
}
const u = await (await fetch(`https://api.github.com/users/${user}`, { headers })).json();
const out = { savedAt: new Date().toISOString(), publicRepos: repos.filter((r) => !r.fork).length, followers: u.followers, repos };
await writeFile(new URL('../src/data/labs-snapshot.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
// READMEs as GitHub-rendered HTML, so lab pages and titles work without a token at build time.
const dir = new URL('../src/data/readmes/', import.meta.url);
await mkdir(dir, { recursive: true });
let saved = 0;
for (const r of repos.filter((r) => !r.fork && !r.archived)) {
  const res = await fetch(`https://api.github.com/repos/${user}/${r.name}/readme`, { headers: { ...headers, Accept: 'application/vnd.github.html+json' } });
  if (!res.ok) continue;
  await writeFile(new URL(`${r.name}.html`, dir), await res.text());
  saved++;
}
console.log(`Saved ${saved} READMEs.`);
console.log(`Saved ${repos.length} repositories (${out.publicRepos} not forks), ${u.followers} followers.`);
