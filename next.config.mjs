/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  async redirects() {
    return [
      { source: '/login', destination: '/studio/login', permanent: false },
      { source: '/write', destination: '/studio/fairhaven/write', permanent: false },
    ];
  },
  experimental: { serverActions: { bodySizeLimit: '2mb' } },
};
export default nextConfig;
