import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.1.71", "localhost"],
  async redirects() {
    return [
      // Where the mushaf's pages were before they had addresses of their own.
      { source: "/", has: [{ type: "query", key: "page", value: "(?<page>\\d{1,3})" }], destination: "/page/:page", permanent: false },
      { source: "/:surah(\\d{1,3})", destination: "/surah/:surah", permanent: false },
      { source: "/:surah(\\d{1,3})/:ayah(\\d{1,3})", destination: "/surah/:surah/:ayah", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        // The recitation checker's models. A newer one has a path of its own.
        source: "/recite/v6/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // The landing page's pictures. They are fetched ahead of each scene, and are not to be asked for again when it comes.
        source: "/landing/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
          {
            key: "Service-Worker-Allowed",
            value: "/",
          },
        ],
      },
    ];
  },
};

export default nextConfig;