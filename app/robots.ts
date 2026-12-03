import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const origin = process.env.FAYPIK_APP_ORIGIN;
  if (!origin || process.env.FAYPIK_PUBLIC_INDEXING !== "true") return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/"] }, sitemap: new URL("/sitemap.xml", origin).toString() };
}
