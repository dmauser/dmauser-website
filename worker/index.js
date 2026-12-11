// Cloudflare Worker in front of the static site.
// Sends plain HTTP to HTTPS (danmauser.com's DNS is in Azure, so Cloudflare's
// "Always Use HTTPS" setting isn't available), answers the post-rating API,
// then serves the built files from dist/.
import { handleRating } from './ratings.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === 'http:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === '/api/rating') {
      try {
        return await handleRating(request, env);
      } catch (err) {
        console.error('rating error', err);
        return new Response(JSON.stringify({ error: 'Something went wrong.' }), {
          status: 500,
          headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
        });
      }
    }
    return env.ASSETS.fetch(request);
  },
};
