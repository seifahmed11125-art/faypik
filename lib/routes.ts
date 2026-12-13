export const locales = ["en", "ar"] as const;
export type Locale = (typeof locales)[number];

export const groups = [
  { label: ["Create", "إنشاء"], routes: ["image", "video", "canvas", "image-tools", "tools", "campaign"] },
  { label: ["Discover", "استكشف"], routes: ["explore", "models", "library", "prompts", "assistant"] },
  { label: ["Workspace", "مساحة العمل"], routes: ["projects", "saved", "brand", "generate", "files"] },
  { label: ["Manage", "إدارة"], routes: ["connections", "pricing", "billing", "account"] },
] as const;

export const routeLabels = {
  explore: ["Explore", "استكشف"],
  library: ["Asset Library", "مكتبة الأصول"],
  prompts: ["Prompt library", "مكتبة البرومبتات"],
  saved: ["My Assets", "المحفوظات"],
  image: ["Image Studio", "استوديو الصور"],
  video: ["Video Studio", "استوديو الفيديو"],
  canvas: ["Creative Canvas", "لوحة التصميم"],
  "image-tools": ["Free image tools", "أدوات الصور المجانية"],
  campaign: ["Campaign generator", "مولّد الحملات"],
  brand: ["Brand kit", "هوية العلامة"],
  tools: ["AI Tools", "أدوات الذكاء الاصطناعي"],
  assistant: ["AI Assistant", "المساعد الذكي"],
  projects: ["Projects", "المشاريع"],
  generate: ["Generation history", "سجل التوليد"],
  models: ["Model Hub", "دليل النماذج"],
  connections: ["Connect MCP", "ربط MCP"],
  pricing: ["Pricing", "الأسعار"],
  account: ["Account", "الحساب"],
  billing: ["Billing", "الفوترة"],
  files: ["Private files", "الملفات الخاصة"],
  admin: ["Administration", "الإدارة"],
  privacy: ["Privacy Policy", "سياسة الخصوصية"],
  terms: ["Terms of Service", "شروط الخدمة"],
  refunds: ["Refund Policy", "سياسة الاسترداد"],
} as const;

export type Route = keyof typeof routeLabels;
export const routes = Object.keys(routeLabels) as Route[];
export const pick = (locale: Locale, en: string, ar: string) => locale === "ar" ? ar : en;
export const label = (locale: Locale, route: Route) => pick(locale, routeLabels[route][0], routeLabels[route][1]);

export function href(locale: Locale, route: Route, query?: Record<string, string>) {
  const search = query ? new URLSearchParams(query).toString() : "";
  const path = `/${locale}/${route}`;
  return search ? `${path}?${search}` : path;
}

/** Public marketing home. The workspace lives at /{locale}/explore. */
export function home(locale: Locale) {
  return `/${locale}`;
}
