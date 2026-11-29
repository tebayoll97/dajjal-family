/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  webpack(config, { isServer }) {
    if (!isServer) {
      // The browser build of @audio/neural-separate has Node-only fallback imports.
      // Its runtime guards those branches with isNode; these modules must not enter the client bundle.
      config.resolve.alias = {
        ...config.resolve.alias,
        "node:crypto": false,
        "node:fs": false,
        "node:os": false,
        "node:path": false,
        "node:url": false,
      };
    }
    return config;
  },
  async headers() {
    const privateNoStore = [
      { key: "Cache-Control", value: "private, no-store, max-age=0, must-revalidate" },
      { key: "Pragma", value: "no-cache" },
    ];

    return [
      {
        source: "/api/admin/:path*",
        headers: privateNoStore,
      },
      {
        source: "/api/storage/google/:path*",
        headers: privateNoStore,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "drive.google.com",
        port: "",
        pathname: "/thumbnail",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        port: "",
        pathname: "/storage/v1/object/public/df-blog-media/**",
      },
    ],
    // Couple Profile images use new Google Drive File IDs when replaced.
    // Seven days balances repeat-visit speed with predictable refresh behavior.
    minimumCacheTTL: 604800,
    formats: ["image/webp"],
  },
};

export default nextConfig;
