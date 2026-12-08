/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        // Izinkan akses GPS (geolocation) & wake lock di website ini sendiri
        source: '/:path*',
        headers: [
          { key: 'Permissions-Policy', value: 'geolocation=(self), screen-wake-lock=(self)' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
