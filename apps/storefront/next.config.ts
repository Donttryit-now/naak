import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    reactStrictMode: true,
  transpilePackages: [
    "@silver/api-client",
    "@silver/api-contracts",
    "@silver/domain",
  ],
};

export default nextConfig;

