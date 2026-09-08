/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // This workspace intentionally doesn't duplicate a Next-specific ESLint
  // config (react-hooks plugin etc.) — the monorepo's root eslint.config.js
  // already lints this workspace's TypeScript. Re-enable by installing
  // eslint-config-next if this app is ever split out of the monorepo.
  eslint: { ignoreDuringBuilds: true },
};
export default nextConfig;
