// GitHub Pages publishes the site. Keep the first-party URL on the same release.
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.hostname === 'www.koscak.ai' || url.pathname === '/instinct') {
      url.hostname = 'koscak.ai';
      if (url.pathname === '/instinct') url.pathname += '/';
      return Response.redirect(url, 308);
    }
    if (!url.pathname.startsWith('/instinct/')) return new Response(null, { status: 404 });
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    const upstream = new URL('https://koscak-labs.github.io');
    upstream.pathname = url.pathname;
    const headers = new Headers();
    for (const name of ['Range', 'If-Range', 'If-None-Match', 'If-Modified-Since']) {
      if (request.headers.has(name)) headers.set(name, request.headers.get(name));
    }
    const response = await fetch(upstream, { method: request.method, headers, redirect: 'manual' });
    const outgoing = new Headers(response.headers);
    outgoing.delete('set-cookie');
    if (outgoing.get('content-type')?.includes('text/html')) {
      outgoing.set('cache-control', 'public, max-age=0, must-revalidate');
    }
    const location = outgoing.get('location');
    if (location) {
      const target = new URL(location, upstream);
      if (target.origin === upstream.origin && target.pathname.startsWith('/instinct/')) {
        url.pathname = target.pathname;
        outgoing.set('location', url.href);
      }
    }
    return new Response(response.body, { status: response.status, headers: outgoing });
  }
};
