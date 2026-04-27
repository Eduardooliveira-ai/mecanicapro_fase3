/** @type {import('next').NextConfig} */

const nextConfig = {
  transpilePackages: [
    "recharts",
    "d3-shape", "d3-path", "d3-scale", "d3-array",
    "d3-interpolate", "d3-format", "d3-time", "d3-color",
  ],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options",       value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy",        value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

// PWA com @ducanh2912/next-pwa (fork compatível com Next.js 14 App Router)
try {
  const withPWA = require("@ducanh2912/next-pwa").default({
    dest: "public",
    cacheOnFrontEndNav: true,
    aggressiveFrontEndNavCaching: true,
    reloadOnOnline: true,
    swcMinify: true,
    disable: process.env.NODE_ENV === "development",
    workboxOptions: { disableDevLogs: true },
  });
  module.exports = withPWA(nextConfig);
} catch {
  console.log("[next.config] @ducanh2912/next-pwa não instalado — rodando sem PWA (rode npm install)");
  module.exports = nextConfig;
}
