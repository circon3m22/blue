import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";
const configuredBasePath = process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/$/, "") ?? "";

const nextConfig: NextConfig = {
  ...(isGitHubPages && process.env.BLUE_GAME_BUILD_ID ? { generateBuildId: async () => process.env.BLUE_GAME_BUILD_ID! } : {}),
  output: isGitHubPages ? "export" : undefined,
  basePath: isGitHubPages ? configuredBasePath : "",
  assetPrefix: isGitHubPages ? configuredBasePath : "",
  images: { unoptimized: true },
};

export default nextConfig;
