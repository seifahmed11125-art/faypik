import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  ...(process.env.FAYPIK_DEPLOYMENT_ENV === "staging" ? {
    outputFileTracingIncludes: { "/*": ["./.github/certs/supabase-prod-ca-2021.crt"] },
  } : {}),
  async redirects() {
    return [{ source: "/", destination: "/en", permanent: false }];
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: [
          "default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'", "form-action 'self'",
          "img-src 'self' data: blob:", "style-src 'self' 'unsafe-inline'",
          "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
        ].join("; ") },
        ...(process.env.FAYPIK_APP_ORIGIN?.startsWith("https://") ? [
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ] : []),
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
};

export default config;
