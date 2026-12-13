import type { MetadataRoute } from "next";
import { home, href, locales, type Route } from "../lib/routes";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = process.env.FAYPIK_APP_ORIGIN;
  if (!origin || process.env.FAYPIK_PUBLIC_INDEXING !== "true") return [];
  const publicRoutes: Route[] = ["explore", "library", "models", "pricing", "privacy", "terms", "refunds"];
  const entries = locales.flatMap((locale) => [
    { url: new URL(home(locale), origin).toString(), priority: 1,
      alternates: { languages: Object.fromEntries(locales.map((lang) => [lang, new URL(home(lang), origin).toString()])) } },
    ...publicRoutes.map((route) => ({
      url: new URL(href(locale, route), origin).toString(),
      priority: route === "explore" || route === "pricing" ? 0.8 : 0.5,
      alternates: { languages: Object.fromEntries(locales.map((lang) => [lang, new URL(href(lang, route), origin).toString()])) },
    })),
  ]);
  return entries;
}
