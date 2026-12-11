import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";
const configuredBasePath = process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/$/, "") ?? "";

const nextConfig: NextConfig = {
  distDir: process.env.KNOPIK_BUILD_DIR ?? ".next",
  ...(isGitHubPages && process.env.BLUE_GAME_BUILD_ID ? { generateBuildId: async () => process.env.BLUE_GAME_BUILD_ID! } : {}),
  output: isGitHubPages ? "export" : undefined,
  basePath: isGitHubPages ? configuredBasePath : "",
  assetPrefix: isGitHubPages ? configuredBasePath : "",
  trailingSlash: isGitHubPages,
  images: { unoptimized: true },
};

export default nextConfig;
