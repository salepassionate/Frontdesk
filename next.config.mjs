/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      { source: '/widget.js', destination: '/api/widget-script' },
    ];
  },
  async headers() {
    const security = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-XSS-Protection', value: '1; mode=block' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), geolocation=()' },
    ];
    return [
      {
        // Every page except the embeddable widget may only be framed by this site.
        source: '/((?!embed/).*)',
        headers: [...security, { key: 'X-Frame-Options', value: 'SAMEORIGIN' }],
      },
      {
        // /embed/widget runs inside an iframe on customers' websites (any origin).
        source: '/embed/:path*',
        headers: [...security, { key: 'Content-Security-Policy', value: 'frame-ancestors *' }],
      },
      {
        // The widget loader is included from customers' websites.
        source: '/:path(widget.js|api/widget-script)',
        headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }],
      },
    ];
  },
};

export default nextConfig;
