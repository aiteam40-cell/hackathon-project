/** @type {import('next').NextConfig} */
const nextConfig = {
  // RESQ is a live, request-driven operations app; cacheComponents/partialPrefetching are intentionally off.
  serverExternalPackages: [],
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
