import type { MetadataRoute } from "next";
import { href, locales, type Route } from "../lib/routes";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = process.env.FAYPIK_APP_ORIGIN;
  if (!origin || process.env.FAYPIK_PUBLIC_INDEXING !== "true") return [];
  const publicRoutes: Route[] = ["explore", "library", "models", "pricing", "privacy", "terms", "refunds"];
  return publicRoutes.flatMap((route) => locales.map((locale) => ({
    url: new URL(href(locale, route), origin).toString(),
    alternates: { languages: Object.fromEntries(locales.map((lang) => [lang, new URL(href(lang, route), origin).toString()])) },
  })));
}
