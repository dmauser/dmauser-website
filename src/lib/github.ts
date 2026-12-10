// Pulls labs from the GitHub API at build time, with a committed snapshot as fallback
// so builds still work offline or when the API rate limit is hit.
// Set GITHUB_TOKEN in Cloudflare Pages to raise the rate limit and to render each lab's README.
import snapshot from '../data/labs-snapshot.json';
import { DESCRIPTIONS, DOMAIN_OF, HIDE, SITE } from '../data/site';

export type Lab = {
  name: string;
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
  ['dns', /\bdns\b|resolver/i],
  ['private', /private ?link|private.?endpoint|\bnsp\b|perimeter|encryption|service endpoint/i],
  ['nva', /opnsense|firewall|\bnva\b|gateway.?lb|gateway load balancer|fortigate|palo alto/i],
  ['multi', /\baws\b|\bgcp\b|google|\boci\b|oracle|multicloud|multi-cloud/i],
  ['hybrid', /expressroute|\ber\b|\bvpn\b|s2s|p2s|hybrid|on-?prem/i],
  ['routing', /virtual ?wan|vwan|route|bgp|hub|spoke|routing|peering|\bnat\b|load balancer/i],
  ['ai', /\bai\b|agent|copilot|foundry|openai|finops|\bsre\b|\bmcp\b|automation/i],
];

export function classify(name: string, text: string) {
  if (DOMAIN_OF[name]) return DOMAIN_OF[name];
  const hay = `${name.replace(/[-_]/g, ' ')} ${text}`;
  for (const [id, re] of RULES) if (re.test(hay)) return id;
  return 'more';
}

const WORDS: Record<string, string> = { azure: 'Azure', az: 'Azure', er: 'ExpressRoute', vpn: 'VPN', s2s: 'site-to-site', p2s: 'point-to-site', vwan: 'Virtual WAN', dns: 'DNS', nva: 'NVA', vm: 'VM', vnet: 'VNet', gcp: 'GCP', aws: 'AWS', dhcp: 'DHCP', sre: 'SRE', cdn: 'CDN', zt: 'ZeroTier', pls: 'Private Link service', nsp: 'network security perimeter', mtls: 'mTLS', appgw: 'Application Gateway', webapp: 'web app', tm: 'Traffic Manager', perftest: 'performance test', netperf: 'network performance', ext: 'extension', snow: 'ServiceNow' };
function humanize(name: string) {
  const s = name.split(/[-_.]+/).map((w) => WORDS[w.toLowerCase()] ?? w.toLowerCase()).join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1) + (/lab/i.test(name) ? '' : ' lab');
}

function toLab(r: Raw): Lab {
  const description = r.description?.trim() || DESCRIPTIONS[r.name] || humanize(r.name);
  return {
    name: r.name,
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
    domain: classify(r.name, `${description} ${(r.topics ?? []).join(' ')}`),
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

let cache: Promise<{ labs: Lab[]; profile: Profile }> | undefined;

export function getData() {
  cache ??= (async () => {
    const live = await fetchRaw();
    const raws = (live?.repos ?? (snapshot.repos as Raw[])).filter((r) => !r.fork && !r.archived && !HIDE.has(r.name));
    const labs = raws.map(toLab).sort((a, b) => b.stars - a.stars || b.updated.localeCompare(a.updated));
    const profile: Profile = {
      repos: live ? live.repos.filter((r) => !r.fork).length : snapshot.publicRepos,
      followers: live?.followers ?? snapshot.followers,
      stars: raws.reduce((s, r) => s + r.stargazers_count, 0),
    };
    return { labs, profile };
  })();
  return cache;
}

export const getLabs = async () => (await getData()).labs;
export const getProfile = async () => (await getData()).profile;

// README as GitHub-rendered HTML. Only fetched when GITHUB_TOKEN is set, because without a token
// GitHub allows 60 requests an hour, which is less than one per lab.
export async function getReadme(lab: Lab): Promise<string | null> {
  if (!token || process.env.OFFLINE === 'true') return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${SITE.handle}/${lab.name}/readme`, {
      headers: { ...headers, Accept: 'application/vnd.github.html+json' },
    });
    if (!res.ok) return null;
    return absolutize(await res.text(), lab);
  } catch {
    return null;
  }
}

// Point relative links and images in a README at GitHub, since the files are not on this site.
function absolutize(html: string, lab: Lab) {
  const raw = `https://raw.githubusercontent.com/${SITE.handle}/${lab.name}/${lab.branch}/`;
  const blob = `${lab.url}/blob/${lab.branch}/`;
  const rel = (u: string) => !/^(?:[a-z]+:|#|\/\/)/i.test(u);
  return html
    .replace(/(<img[^>]*?\ssrc=")([^"]+)"/gi, (m, a, u) => (rel(u) ? `${a}${raw}${u.replace(/^\.?\//, '')}"` : m))
    .replace(/(<a[^>]*?\shref=")([^"]+)"/gi, (m, a, u) =>
      rel(u) ? `${a}${u.startsWith('/') ? 'https://github.com' + u : blob + u.replace(/^\.\//, '')}"` : m)
    .replace(/<a /g, '<a rel="noopener" ');
}
