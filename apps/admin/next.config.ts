import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/admin",
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    cpus: 1,
    workerThreads: false,
  },
  transpilePackages: [
    "@silver/api-client",
    "@silver/api-contracts",
    "@silver/domain",
  ],
};

export default nextConfig;
