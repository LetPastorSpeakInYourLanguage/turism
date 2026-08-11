/** @type {import('next').NextConfig} */

// Django's origin. In production nginx fronts both apps on one domain and
// these rewrites are a no-op fallback; in development they are what makes
// the browser treat the API as same-origin, so the Django session cookie is
// sent and no CORS layer is needed anywhere.
const DJANGO = process.env.DJANGO_ORIGIN ?? 'http://127.0.0.1:8000';

const nextConfig = {
  reactStrictMode: true,

  // Django's URLs end in a slash and `APPEND_SLASH` redirects to add one.
  // Next's default is to redirect the slash *away*. Left alone the two
  // bounce a request between them until the browser gives up with
  // ERR_TOO_MANY_REDIRECTS. Next keeps its hands off the path instead.
  skipTrailingSlashRedirect: true,

  async rewrites() {
    // `:path*` splits on "/" and rebuilds the destination without the
    // trailing slash, which sends Django's APPEND_SLASH into a redirect
    // that Next then normalises away again. A single greedy capture keeps
    // the path byte-for-byte, so `/api/v1/sites/` arrives as `/api/v1/sites/`.
    const proxy = (prefix) => ({
      source: `/${prefix}/:path(.*)`,
      destination: `${DJANGO}/${prefix}/:path`,
    });

    return [
      proxy('api'),
      proxy('media'),
      // Staff surfaces stay on Django entirely.
      proxy('manage'),
      proxy('admin'),
      proxy('static'),
    ];
  },

  images: {
    // Photos are served by Django out of MEDIA_ROOT. Same origin in
    // production; in dev the rewrite above makes it same origin too.
    remotePatterns: [
      { protocol: 'http', hostname: '127.0.0.1', port: '8000', pathname: '/media/**' },
      { protocol: 'http', hostname: 'localhost', port: '8000', pathname: '/media/**' },
    ],
  },
};

export default nextConfig;
