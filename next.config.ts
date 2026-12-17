import type { NextConfig } from "next";

// Signed output links resolve to the Supabase storage origin. It is read from the public URL so the
// policy stays correct across local, staging and production projects.
const storageOrigin = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "";
  } catch { return ""; }
})();
const mediaOrigin = storageOrigin ? ` ${storageOrigin}` : "";

const config: NextConfig = {
  // Keep the dev preview artifacts separate from production builds so a running preview is never
  // invalidated by `next build` or by the Playwright server.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // Serve AVIF when the browser supports it, then WebP; both are far smaller than PNG/JPEG.
  images: { formats: ["image/avif", "image/webp"] },
  poweredByHeader: false,
  async redirects() {
    return [{ source: "/", destination: "/en", permanent: false }];
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: [
          "default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'", "form-action 'self'",
          `img-src 'self' data: blob:${mediaOrigin}`, `media-src 'self' blob:${mediaOrigin}`, "style-src 'self' 'unsafe-inline'",
          "frame-src 'self' https://challenges.cloudflare.com",
          "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
        ].join("; ") },
        ...(process.env.FAYPIK_APP_ORIGIN?.startsWith("https://") ? [
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ] : []),
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }, {
      source: "/portrait-worker.js",
      headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'" }],
    }];
  },
};

export default config;
