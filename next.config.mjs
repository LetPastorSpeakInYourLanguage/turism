/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Photo uploads go through a server action. Vercel caps a request at 4.5 MB;
  // photos are shrunk in the browser first, so this fits about ten at a time.
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
};

export default nextConfig;
