// The Lemmy server to read from. The app uses the same paths as Lemmy does, so
// any address on this server also works here.
const LEMMY_HOST = process.env.LEMMY_HOST || 'lemmy.world';

// Large Lemmy servers that host many of the pictures that LEMMY_HOST has no copy of
const IMAGE_HOSTS = [
  'lemmy.zip',
  'sh.itjust.works',
  'lemmy.ca',
  'programming.dev',
  'feddit.dk',
];

const ContentSecurityPolicy = `
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval';
  style-src 'self' 'unsafe-inline';
  font-src 'self';
  img-src 'self' data: https:;
  media-src 'self' data: https:;
`;

const securityHeaders = [
  {
    key: 'X-DNS-Prefetch-Control',
    value: 'on'
  }, {
    key: 'X-XSS-Protection',
    value: '1; mode=block'
  }, {
    key: 'X-Frame-Options',
    value: 'SAMEORIGIN'
  }, {
    key: 'Permissions-Policy',
    value: ''
  }, {
    key: 'X-Content-Type-Options',
    value: 'nosniff'
  }, {
    key: 'Referrer-Policy',
    value: 'no-referrer'
  }, {
    key: 'Content-Security-Policy',
    value: ContentSecurityPolicy.replace(/\s{2,}/g, ' ').trim()
  }
];

/** @type {import('next').NextConfig} */
module.exports = {
  experimental: {
    // Wait for the connection to come back instead of failing
    useOffline: true,
    // Show the page without waiting for its styles, which are small
    inlineCss: true,
    // Do not let next dev tell coding agents to upgrade Next.js
    agentUpgrade: false,
  },
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    // AVIF is about a quarter smaller than WebP
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: LEMMY_HOST },
      // Only the small versions that lib/lemmy.ts asks for
      ...IMAGE_HOSTS.flatMap(hostname =>
        ['?format=webp&thumbnail=1024', '?format=jpg&thumbnail=512'].map(
          search => ({
            protocol: 'https',
            hostname,
            pathname: '/pictrs/image/*',
            search,
          }),
        ),
      ),
    ],
  },
  env: { LEMMY_HOST, IMAGE_HOSTS: IMAGE_HOSTS.join(' ') },
  async rewrites() {
    return {
      // Lemmy keeps the page in the query string, but reading that in the page
      // would stop Next.js from caching it, so pass it on as part of the path
      beforeFiles: [
        {
          source: '/c/:name',
          has: [
            { type: 'query', key: 'view', value: 'collage' },
            { type: 'query', key: 'pageCursor', value: '(?<cursor>\\w+)' },
          ],
          destination: '/collage/:name/:cursor',
        },
        {
          source: '/c/:name',
          has: [{ type: 'query', key: 'view', value: 'collage' }],
          destination: '/collage/:name',
        },
        {
          source: '/c/:name',
          has: [{ type: 'query', key: 'pageCursor', value: '(?<cursor>\\w+)' }],
          destination: '/c/:name/:cursor',
        },
      ],
    }
  },
  async redirects() {
    return [
      {
        // Lets Reddit addresses find the community with the same name
        source: '/r/:name/:path*',
        destination: '/c/:name',
        permanent: false,
      },
      {
        // Lemmy uses this for a comment below a post
        source: '/post/:id/:comment(\\d+)',
        destination: '/post/:id',
        permanent: false,
      },
    ]
  },
  async headers() {
    return [
      {
        // Apply these headers to all routes in your application.
        source: '/:path*',
        headers: securityHeaders,
      },
    ]
  },
};
