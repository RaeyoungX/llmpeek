/** @type {import('next').NextConfig} */
const nextConfig = {
  // Standalone output for Docker / Vercel serverless
  output: "standalone",

  // Opt out of telemetry
  experimental: {
    // Improve cold-start times on serverless
    serverMinification: true,
  },

  // Security headers
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
    {
      source: "/api/:path*",
      headers: [
        { key: "Cache-Control", value: "no-store" },
      ],
    },
  ],
};

export default nextConfig;
