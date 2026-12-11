// Pulls labs from the GitHub API at build time, with a committed snapshot as fallback
// so builds still work offline or when the API rate limit is hit.
// Set GITHUB_TOKEN in Cloudflare Pages to raise the rate limit and to render each lab's README.
import snapshot from '../data/labs-snapshot.json';
import { DESCRIPTIONS, DOMAINS, SUMMARIES, DOMAIN_OF, HIDE, SITE, TITLES } from '../data/site';

// READMEs saved by `npm run snapshot`, used when there's no token or GitHub can't be reached.
const SAVED = import.meta.glob('../data/readmes/*.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const saved = (name: string) => SAVED[`../data/readmes/${name}.html`];

export type Lab = {
  name: string;
  title: string;
  slug: string;
  description: string;
  stars: number;
  forks: number;
  language: string | null;
  topics: string[];
  license: string | null;
  updated: string; // ISO date of last push
  created: string;
  branch: string;
  url: string;
  homepage: string | null;
  domain: string;
  subs: SubLab[];
};

export type Profile = { repos: number; followers: number; stars: number };

type Raw = {
  name: string; description: string | null; stargazers_count: number; forks_count: number;
  language: string | null; topics?: string[]; license?: { spdx_id?: string } | null;
  pushed_at: string; created_at: string; default_branch: string; html_url: string;
  homepage: string | null; fork: boolean; archived: boolean;
};

const token = import.meta.env.GITHUB_TOKEN || process.env.GITHUB_TOKEN;
const headers: Record<string, string> = { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-site-build' };
if (token) headers.Authorization = `Bearer ${token}`;

const RULES: [string, RegExp][] = [
  ['private', /private ?link|private.?endpoint|\bdns\b|resolver/i],
  ['multi', /\baws\b|\bgcp\b|google|\boci\b|oracle|multicloud|multi-cloud/i],
  ['vwan', /virtual ?wan|vwan/i],
  ['security', /firewall|\bnsp\b|perimeter|security/i],
  ['routing', /opnsense|\bnva\b|route server|router|bgp/i],
  ['hybrid', /expressroute|\ber\b|\bvpn\b|s2s|p2s|hybrid|on-?prem/i],
  ['hubspoke', /hub|spoke/i],
  ['tools', /\bai\b|agent|copilot|finops|\bsre\b|\bmcp\b|tools|capture/i],
];

// ---- GitHub profile README: the curated index of sections, titles and labs inside each repository.
export type SubLab = { title: string; url: string };
type Curated = { section: Map<string, string>; title: Map<string, string>; subs: Map<string, SubLab[]>; featured: string[] };
const decode = (t: string) => t.replace(/<[^>]+>/g, '').replace(/&(#?\w+);/g, (x, e) => ENT[e] ?? (e[0] === '#' ? String.fromCodePoint(+e.slice(1)) : x)).replace(/\s+/g, ' ').trim();
const tidy = (t: string) => t.replace(/^lab:\s*/i, '').trim();
function parseProfile(html: string | null): Curated {
  const c: Curated = { section: new Map(), title: new Map(), subs: new Map(), featured: [] };
  if (!html) return c;
  const popular = new Map<string, string>();
  for (const part of html.split(/<h2[^>]*>/i).slice(1)) {
    const head = decode(part.split(/<\/h2>/i)[0]);
    const kind = /featured/i.test(head) ? 'featured' : /popular/i.test(head) ? 'popular' : /recent|not-yet|recommended|statistics|about|contents/i.test(head) ? '' : DOMAINS.find((d) => d.match?.test(head))?.id ?? '';
    if (!kind) continue;
    const re = new RegExp(`<a[^>]*href="(https://github\\.com/${SITE.handle}/([^"/#?]+)(/[^"#?]*)?[^"]*)"[^>]*>([\\s\\S]*?)</a>`, 'gi');
    for (const m of part.matchAll(re)) {
      const [, href, repo, sub, inner] = m; const text = decode(inner);
      if (!text || text === `${SITE.handle}/${repo}` || /^https?:/.test(text)) continue;
      const main = text.split(/\s+[—–]\s+/)[0];
      if (kind === 'featured') { if (!sub && !c.featured.includes(repo)) c.featured.push(repo); continue; }
      if (kind === 'popular') { if (!sub && !popular.has(repo)) popular.set(repo, main); continue; }
      if (!c.section.has(repo)) c.section.set(repo, kind);
      if (sub && sub.replace(/\/$/, '')) {
        const list = c.subs.get(repo) ?? [];
        if (!list.some((s) => s.url === href)) list.push({ title: tidy(text), url: href });
        c.subs.set(repo, list);
      } else if (!c.title.has(repo)) c.title.set(repo, tidy(main));
    }
  }
  for (const [repo, t] of popular) c.title.set(repo, tidy(t)); // the most polished names on the profile
  return c;
}


export function classify(name: string, text: string, curated?: Curated) {
  const pinned = curated?.section.get(name) ?? DOMAIN_OF[name];
  if (pinned) return pinned;
  const hay = `${name.replace(/[-_]/g, ' ')} ${text}`;
  for (const [id, re] of RULES) if (re.test(hay)) return id;
  return 'more';
}

const WORDS: Record<string, string> = { azure: 'Azure', az: 'Azure', er: 'ExpressRoute', vpn: 'VPN', s2s: 'site-to-site', p2s: 'point-to-site', vwan: 'Virtual WAN', dns: 'DNS', nva: 'NVA', vm: 'VM', vnet: 'VNet', gcp: 'GCP', aws: 'AWS', dhcp: 'DHCP', sre: 'SRE', cdn: 'CDN', zt: 'ZeroTier', pls: 'Private Link service', nsp: 'network security perimeter', mtls: 'mTLS', appgw: 'Application Gateway', webapp: 'web app', tm: 'Traffic Manager', perftest: 'performance test', netperf: 'network performance', ext: 'extension', snow: 'ServiceNow' };
function humanize(name: string) {
  const s = name.split(/[-_.]+/).map((w) => WORDS[w.toLowerCase()] ?? w.toLowerCase()).join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1) + (/lab/i.test(name) ? '' : ' lab');
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };
function titleFrom(name: string, html?: string, curated?: Curated) {
  const named = curated?.title.get(name);
  if (named && named.toLowerCase() !== name.toLowerCase()) return named;
  if (TITLES[name]) return TITLES[name];
  const m = html?.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  let t = (m?.[1] ?? '').replace(/<[^>]+>/g, '').replace(/&(#?\w+);/g, (x, e) => ENT[e] ?? x).replace(/\s+/g, ' ').trim();
  t = t.replace(/^[^\p{L}\p{N}]+/u, '').replace(/^lab:\s*/i, '').replace(/\s*\((lab|draft)\)$/i, '').trim();
  if (t.length > 64) t = t.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (!t || t.toLowerCase() === name.toLowerCase()) return humanize(name).replace(/ lab$/, ' Lab');
  return t;
}

function toLab(r: Raw, curated?: Curated): Lab {
  const description = SUMMARIES[r.name] || r.description?.trim() || DESCRIPTIONS[r.name] || humanize(r.name);
  return {
    name: r.name,
    title: r.name,
    slug: r.name.toLowerCase(),
    description,
    stars: r.stargazers_count,
    forks: r.forks_count,
    language: r.language,
    topics: r.topics ?? [],
    license: r.license?.spdx_id && r.license.spdx_id !== 'NOASSERTION' ? r.license.spdx_id : null,
    updated: r.pushed_at,
    created: r.created_at,
    branch: r.default_branch,
    url: r.html_url,
    homepage: r.homepage || null,
    domain: classify(r.name, `${description} ${(r.topics ?? []).join(' ')}`, curated),
    subs: [],
  };
}

async function fetchRaw(): Promise<{ repos: Raw[]; followers: number } | null> {
  if (process.env.OFFLINE === 'true') return null;
  try {
    const repos: Raw[] = [];
    for (let page = 1; page <= 5; page++) {
      const res = await fetch(`https://api.github.com/users/${SITE.handle}/repos?per_page=100&type=owner&sort=pushed&page=${page}`, { headers });
      if (!res.ok) throw new Error(`GitHub API ${res.status}`);
      const batch = (await res.json()) as Raw[];
      repos.push(...batch);
      if (batch.length < 100) break;
    }
    const u = await fetch(`https://api.github.com/users/${SITE.handle}`, { headers });
    const followers = u.ok ? ((await u.json()) as { followers: number }).followers : snapshot.followers;
    return { repos, followers };
  } catch (e) {
    console.warn(`[labs] Using the saved snapshot: ${(e as Error).message}`);
    return null;
  }
}

const readmes = new Map<string, string>();
let cache: Promise<{ labs: Lab[]; profile: Profile; featured: Lab[] }> | undefined;

export function getData() {
  cache ??= (async () => {
    const live = await fetchRaw();
    const useLive = token && process.env.OFFLINE !== 'true';
    const curated = parseProfile((useLive ? await fetchReadme(SITE.handle) : null) ?? saved(SITE.handle) ?? null);
    // Forks are left out unless the profile README lists them.
    const raws = (live?.repos ?? (snapshot.repos as Raw[])).filter((r) => (!r.fork || curated.section.has(r.name) || curated.featured.includes(r.name)) && !r.archived && !HIDE.has(r.name));
    const labs = raws.map((r) => toLab(r, curated)).sort((a, b) => b.stars - a.stars || b.updated.localeCompare(a.updated));
    await Promise.all(labs.map(async (lab) => {
      let html = useLive ? await fetchReadme(lab.name) : null;
      html ??= saved(lab.name) ?? null;
      if (html) readmes.set(lab.name, html);
      lab.title = titleFrom(lab.name, html ?? undefined, curated);
      lab.subs = curated.subs.get(lab.name) ?? [];
    }));
    const profile: Profile = {
      repos: live ? live.repos.filter((r) => !r.fork).length : snapshot.publicRepos,
      followers: live?.followers ?? snapshot.followers,
      stars: raws.reduce((s, r) => s + r.stargazers_count, 0),
    };
    const featured = curated.featured.map((n) => labs.find((l) => l.name === n)).filter((l): l is Lab => !!l);
    return { labs, profile, featured };
  })();
  return cache;
}

export const getLabs = async () => (await getData()).labs;
export const getProfile = async () => (await getData()).profile;

async function fetchReadme(name: string): Promise<string | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${SITE.handle}/${name}/readme`, {
      headers: { ...headers, Accept: 'application/vnd.github.html+json' },
    });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

// README as GitHub-rendered HTML: live when GITHUB_TOKEN is set, otherwise the saved copy.
// The first heading is removed because the page header already shows the title.
export async function getReadme(lab: Lab): Promise<string | null> {
  await getData();
  const html = readmes.get(lab.name);
  if (!html) return null;
  const body = html.replace(/<div class="markdown-heading"[^>]*>\s*<h1[\s\S]*?<\/div>|<h1[\s\S]*?<\/h1>/i, '');
  return absolutize(body, lab);
}

// Point relative links and images in a README at GitHub, since the files are not on this site.
function absolutize(html: string, lab: Lab) {
  const raw = `https://raw.githubusercontent.com/${SITE.handle}/${lab.name}/${lab.branch}/`;
  const blob = `${lab.url}/blob/${lab.branch}/`;
  const rel = (u: string) => !/^(?:[a-z]+:|#|\/\/)/i.test(u);
  const file = (u: string) => (rel(u) ? raw + u.replace(/^\.?\//, '') : u.replace(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/(.+)$/, 'https://raw.githubusercontent.com/$1/$2'));
  return html
    // Images and <picture> sources: relative paths and github.com/blob links point at the raw file.
    .replace(/(<(?:img|video|source)[^>]*?\ssrc=")([^"]+)"/gi, (m, a, u) => `${a}${file(u)}"`)
    .replace(/(\ssrcset=")([^"]+)"/gi, (m, a, list) => `${a}${list.split(',').map((p: string) => { const [u, ...d] = p.trim().split(/\s+/); return [file(u), ...d].join(' '); }).join(', ')}"`)
    // Light/dark diagram variants follow the site's theme switch rather than the system setting.
    .replace(/<source([^>]*?)\smedia="\(prefers-color-scheme:\s*(dark|light)\)"/gi, '<source$1 data-scheme="$2" media="(prefers-color-scheme: $2)"')
    .replace(/(<a[^>]*?\shref=")([^"]+)"/gi, (m, a, u) =>
      rel(u) ? `${a}${u.startsWith('/') ? 'https://github.com' + u : blob + u.replace(/^\.\//, '')}"` : m)
    .replace(/<a /g, '<a rel="noopener" ');
}
