// Star ratings for blog posts, stored in Cloudflare D1 (binding: DB).
//
//   GET  /api/rating?post=<slug>          -> { post, count, average, counts: [1★..5★], mine }
//   POST /api/rating  { post, stars }     -> same shape, after saving the vote
//
// One vote per browser per post (an anonymous random id in a cookie); voting again changes
// the vote. IP addresses are never stored: only a salted SHA-256 hash, used to limit abuse.
// Set the salt with `npx wrangler secret put RATING_SALT`.

const COOKIE = 'rid';
const SLUG = /^[a-z0-9][a-z0-9-]{0,120}$/;
const MAX_VOTERS_PER_IP_PER_POST = 3; // households and offices share an IP
const MAX_WRITES_PER_IP_PER_HOUR = 30;

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

const cookieOf = (request, name) => {
  const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
};

async function ipHash(request, env) {
  const ip = request.headers.get('cf-connecting-ip') || '0.0.0.0';
  const data = new TextEncoder().encode(`${env.RATING_SALT || 'dmauser-website-ratings'}|${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function summary(env, post, voter) {
  const { results } = await env.DB.prepare('SELECT stars, COUNT(*) AS n FROM ratings WHERE post = ? GROUP BY stars')
    .bind(post)
    .all();
  const counts = [0, 0, 0, 0, 0];
  for (const r of results) counts[r.stars - 1] = r.n;
  const count = counts.reduce((a, b) => a + b, 0);
  const average = count ? Math.round((counts.reduce((a, n, i) => a + n * (i + 1), 0) / count) * 10) / 10 : null;
  let mine = null;
  if (voter) {
    const row = await env.DB.prepare('SELECT stars FROM ratings WHERE post = ? AND voter = ?').bind(post, voter).first();
    mine = row ? row.stars : null;
  }
  return { post, count, average, counts, mine };
}

// The post must exist on the site, so nobody can fill the table with made-up slugs.
async function postExists(request, env, post) {
  const res = await env.ASSETS.fetch(new Request(new URL(`/blog/${post}/`, request.url), { method: 'HEAD' }));
  return res.status === 200;
}

export async function handleRating(request, env) {
  if (!env.DB) return json({ error: 'Ratings are not configured.' }, 503);

  const url = new URL(request.url);
  const voter = cookieOf(request, COOKIE);

  if (request.method === 'GET') {
    const post = url.searchParams.get('post') || '';
    if (!SLUG.test(post)) return json({ error: 'Unknown post.' }, 400);
    return json(await summary(env, post, voter));
  }

  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, { allow: 'GET, POST' });

  // Only accept votes sent by the site's own pages.
  const origin = request.headers.get('origin');
  if (!origin || new URL(origin).host !== url.host) return json({ error: 'Forbidden.' }, 403);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON.' }, 400);
  }
  const post = String(body?.post || '');
  const stars = Number(body?.stars);
  if (!SLUG.test(post) || !Number.isInteger(stars) || stars < 1 || stars > 5) return json({ error: 'Invalid vote.' }, 400);
  if (!(await postExists(request, env, post))) return json({ error: 'Unknown post.' }, 404);

  const id = voter && /^[0-9a-f-]{36}$/.test(voter) ? voter : crypto.randomUUID();
  const ip = await ipHash(request, env);
  const now = Date.now();

  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM ratings WHERE ip_hash = ? AND updated_at > ?')
    .bind(ip, now - 3600_000)
    .first();
  if (recent.n >= MAX_WRITES_PER_IP_PER_HOUR) return json({ error: 'Too many votes. Try again later.' }, 429);

  const existing = await env.DB.prepare('SELECT 1 FROM ratings WHERE post = ? AND voter = ?').bind(post, id).first();
  if (!existing) {
    const sameIp = await env.DB.prepare('SELECT COUNT(*) AS n FROM ratings WHERE post = ? AND ip_hash = ?').bind(post, ip).first();
    if (sameIp.n >= MAX_VOTERS_PER_IP_PER_POST) return json({ error: 'This network has already rated this post.' }, 429);
  }

  await env.DB.prepare(
    `INSERT INTO ratings (post, voter, ip_hash, stars, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (post, voter) DO UPDATE SET stars = excluded.stars, ip_hash = excluded.ip_hash, updated_at = excluded.updated_at`,
  )
    .bind(post, id, ip, stars, now)
    .run();

  const secure = url.protocol === 'https:' ? '; Secure' : '';
  return json(await summary(env, post, id), 200, {
    'set-cookie': `${COOKIE}=${id}; Path=/api/rating; Max-Age=31536000; HttpOnly; SameSite=Lax${secure}`,
  });
}
