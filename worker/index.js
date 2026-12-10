// Cloudflare Worker in front of the static site.
// Sends plain HTTP to HTTPS (danmauser.com's DNS is in Azure, so Cloudflare's
// "Always Use HTTPS" setting isn't available), then serves the built files from dist/.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === 'http:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
