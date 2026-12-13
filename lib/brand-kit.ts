/**
 * Brand Kit: the workspace's reusable visual identity. It is stored per workspace in Postgres when
 * the app is configured, and in the browser otherwise. The same object feeds the campaign generator,
 * so a prompt always carries the brand instead of starting from a blank page.
 */

export const tones = ["premium", "friendly", "bold", "minimal", "playful"] as const;
export type Tone = (typeof tones)[number];

export type BrandKit = {
  name: string;
  tagline: string;
  audience: string;
  tone: Tone;
  colors: { primary: string; secondary: string; accent: string };
  fonts: { heading: string; body: string };
  cta: string;
  keywords: string[];
  avoid: string[];
};

export const emptyBrandKit: BrandKit = {
  name: "",
  tagline: "",
  audience: "",
  tone: "minimal",
  colors: { primary: "#B7A7FF", secondary: "#68E9F5", accent: "#090A10" },
  fonts: { heading: "Inter", body: "Inter" },
  cta: "Learn more",
  keywords: [],
  avoid: [],
};

const hex = /^#[0-9a-f]{6}$/i;

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function list(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string")
    .map((item) => item.trim()).filter(Boolean).slice(0, 12);
}

/** Accepts untrusted JSON. Returns null instead of a partially valid kit. */
export function parseBrandKit(value: unknown): BrandKit | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const colors = (raw.colors ?? {}) as Record<string, unknown>;
  const fonts = (raw.fonts ?? {}) as Record<string, unknown>;
  const name = text(raw.name, 60);
  if (!name) return null;
  if (![colors.primary, colors.secondary, colors.accent].every((color) => typeof color === "string" && hex.test(color))) return null;
  const tone = tones.includes(raw.tone as Tone) ? (raw.tone as Tone) : "minimal";
  return {
    name,
    tagline: text(raw.tagline, 100),
    audience: text(raw.audience, 160),
    tone,
    colors: { primary: colors.primary as string, secondary: colors.secondary as string, accent: colors.accent as string },
    fonts: { heading: text(fonts.heading, 40) || "Inter", body: text(fonts.body, 40) || "Inter" },
    cta: text(raw.cta, 40) || "Learn more",
    keywords: list(raw.keywords),
    avoid: list(raw.avoid),
  };
}

export function isBrandKitReady(kit: BrandKit) {
  return kit.name.trim().length > 0 && kit.audience.trim().length > 0;
}

const toneDescriptors: Record<Tone, [string, string]> = {
  premium: ["premium, restrained, editorial lighting", "فاخر وهادئ وإضاءة تحريرية"],
  friendly: ["warm, approachable, natural light", "دافئ وقريب وإضاءة طبيعية"],
  bold: ["bold contrast, graphic shapes, punchy", "تباين قوي وأشكال جرافيكية وجرأة"],
  minimal: ["minimal, clean negative space, soft shadows", "بسيط ومساحات نظيفة وظلال ناعمة"],
  playful: ["playful, saturated colour, energetic", "مرح وألوان مشبعة وطاقة"],
};

/** Prompt fragment that carries the identity into any generation. */
export function brandPrompt(kit: BrandKit, locale: "en" | "ar" = "en") {
  const descriptor = toneDescriptors[kit.tone][locale === "ar" ? 1 : 0];
  const parts = [
    `${kit.name} brand creative`,
    kit.audience ? `for ${kit.audience}` : "",
    descriptor,
    `palette ${kit.colors.primary}, ${kit.colors.secondary}, on ${kit.colors.accent}`,
    kit.fonts.heading ? `typography ${kit.fonts.heading}` : "",
    kit.keywords.length ? `motifs: ${kit.keywords.join(", ")}` : "",
    kit.avoid.length ? `avoid: ${kit.avoid.join(", ")}` : "",
  ];
  return parts.filter(Boolean).join(". ");
}
