// Serves the static results viewer. Static files are answered by Cloudflare before this runs; only paths with no
// file get here. Screens (routes.js) get the app page; /api/* and missing files are plain 404s; any other address
// gets the app page (it shows "There's nothing on this page") with a real 404 status.
import HEADERS from './headers.json';
import { APP_ROUTES } from './routes.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/') || /\.[^/]*$/.test(url.pathname)) {
      return new Response('Not found', { status: 404, headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
    const app = await env.ASSETS.fetch(new Request(new URL('/', url), request));
    if (APP_ROUTES.test(url.pathname)) return app;
    const notFound = new Headers(app.headers);
    notFound.set('Cache-Control', 'no-store, no-transform');
    return new Response(app.body, { status: 404, headers: notFound });
  },
};
