import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Product photos are served at higher quality so box art stays crisp.
  images: { qualities: [75, 90] },
  partialPrefetching: true,
  // Photos on the sell form are shrunk in the browser first; this leaves room for up to 6.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
