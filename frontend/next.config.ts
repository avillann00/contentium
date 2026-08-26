import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bundles just the traced production deps into .next/standalone, so the
  // Docker runtime image doesn't need the full node_modules tree.
  output: "standalone",
};

export default nextConfig;
