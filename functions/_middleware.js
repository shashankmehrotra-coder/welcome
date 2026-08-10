/* ---------------------------------------------------------------------
   The front door's redirect layer.

   Everything that is not the art page or one of the files it needs moves
   to shashank.mehrotra.tech, permanently, keeping its path and query.

   Why a Function and not _redirects. On Cloudflare Pages a _redirects
   splat beats static assets, including `/` itself, so the catch-all
   redirected the apex away from its own art page. A rewrite cannot
   rescue it: Pages canonicalises index.html out of a rewrite
   destination and turns `/  /index.html  200` into a 308 back to `/`,
   which falls through to the splat again. Measured on deployment
   42ae1ae6 against the uncached deployment URL.

   This does not branch on Host, and it does not need to. One hostname,
   one project. The content site is a separate project that shares no
   files with this one, which is what lets a future subdomain be added
   without touching either.
   --------------------------------------------------------------------- */

const TARGET = 'https://shashank.mehrotra.tech';

// Everything the front door serves. Anything absent from this set leaves
// for the content site, so adding a file to this repo means adding it
// here too, or it will redirect instead of loading.
const PASS = new Set([
  '/',
  '/engine.js',
  '/music.js',
  '/chrome.js',
  '/favicon.svg',
  '/favicon.ico',
  '/apple-touch-icon.png',
  '/robots.txt',
  '/sitemap.xml',
]);

export async function onRequest({ request, next }) {
  const url = new URL(request.url);

  // Decode before matching. Otherwise an encoded spelling of a path,
  // /%66avicon.svg for /favicon.svg, would miss the set and redirect
  // while the plain spelling served, which is a filename oracle. A path
  // that will not decode is not one of ours, so it leaves.
  let path;
  try {
    path = decodeURIComponent(url.pathname);
  } catch (e) {
    path = null;
  }

  if (path !== null && PASS.has(path)) return next();

  return Response.redirect(TARGET + url.pathname + url.search, 301);
}
