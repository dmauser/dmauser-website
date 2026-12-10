// Cloudflare Pages Function: send plain HTTP visitors to HTTPS.
// Needed because "Always Use HTTPS" is only available when the domain's DNS is on Cloudflare,
// and danmauser.com's DNS is in Azure.
export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  const visitor = request.headers.get('cf-visitor') || '';
  const isHttp = url.protocol === 'http:' || visitor.includes('"scheme":"http"');
  if (isHttp && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
    url.protocol = 'https:';
    return Response.redirect(url.toString(), 301);
  }
  return next();
}
