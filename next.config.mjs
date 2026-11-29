import webpack from "webpack";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  webpack(config, { isServer }) {
    if (!isServer) {
      // @audio/neural-separate and @audio/neural-runtime keep Node-only dynamic fallbacks.
      // Their runtime selects browser branches; ignore only those unreachable Node built-ins in client bundles.
      config.plugins.push(new webpack.IgnorePlugin({
        resourceRegExp: /^node:(?:crypto|fs|os|path|url)$/,
      }));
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
