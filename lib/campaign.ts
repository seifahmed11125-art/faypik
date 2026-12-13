import { brandPrompt, type BrandKit } from "./brand-kit";

/**
 * Campaign Generator (deterministic).
 *
 * It does not call a paid model. One brief plus a brand kit becomes an independent prompt draft for
 * every placement, with that placement's real pixel size and a ratio the connected models accept.
 */

export const platforms = [
  { id: "ig-feed", name: ["Instagram feed", "إنستجرام فيد"], ratio: "1:1", size: "1080 × 1080" },
  { id: "ig-portrait", name: ["Instagram portrait", "إنستجرام طولي"], ratio: "4:5", size: "1080 × 1350" },
  { id: "ig-story", name: ["Instagram story", "ستوري إنستجرام"], ratio: "9:16", size: "1080 × 1920" },
  { id: "tiktok", name: ["TikTok", "تيك توك"], ratio: "9:16", size: "1080 × 1920" },
  { id: "x-post", name: ["X post", "منشور X"], ratio: "16:9", size: "1600 × 900" },
  { id: "linkedin", name: ["LinkedIn", "لينكدإن"], ratio: "16:9", size: "1200 × 627" },
  { id: "web-hero", name: ["Website hero", "غلاف الموقع"], ratio: "16:9", size: "1920 × 1080" },
] as const;

export type PlatformId = (typeof platforms)[number]["id"];

const angles = [
  { key: "hero", label: ["Hero image", "صورة رئيسية"], lead: ["A single hero visual for", "صورة رئيسية لـ"] },
  { key: "benefit", label: ["Benefit close-up", "لقطة قريبة للفائدة"], lead: ["A close product moment that shows why", "لقطة قريبة تُظهر لماذا"] },
  { key: "proof", label: ["Social proof", "دليل اجتماعي"], lead: ["An authentic lifestyle scene with", "مشهد حياتي صادق مع"] },
  { key: "cta", label: ["Call to action", "دعوة لاتخاذ إجراء"], lead: ["A composition built around the action", "تكوين مبني حول الإجراء"] },
] as const;

export type CampaignInput = { brief: string; kit: BrandKit; platformIds: PlatformId[]; concepts: number };

export type CampaignDraft = {
  id: string;
  platform: PlatformId;
  name: readonly [string, string];
  size: string;
  ratio: string;
  angle: readonly [string, string];
  headline: string;
  prompt: string;
};

export type Campaign = { drafts: CampaignDraft[] };

function clean(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

export function buildCampaign(input: CampaignInput): Campaign {
  const brief = clean(input.brief).slice(0, 600);
  if (!brief) throw new Error("campaign_brief_required");
  const chosen = platforms.filter((platform) => input.platformIds.includes(platform.id));
  if (!chosen.length) throw new Error("campaign_platform_required");
  const count = Math.max(1, Math.min(4, Math.round(input.concepts)));
  const brand = brandPrompt(input.kit);
  const drafts: CampaignDraft[] = [];

  for (let index = 0; index < count; index += 1) {
    const angle = angles[index % angles.length];
    const angleLabel: readonly [string, string] = [angle.label[0], angle.label[1]];
    const headline = [brief, input.kit.cta].filter(Boolean).join(" — ");
    for (const platform of chosen) {
      const prompt = clean([
        `${angle.lead[0]} ${brief}`,
        brand,
        `format ${platform.size} ${platform.ratio}`,
        `composition ${index + 1} of ${count}`,
        `call to action: ${input.kit.cta}`,
      ].join(". "));
      drafts.push({
        id: `${angle.key}-${platform.id}-${index + 1}`,
        platform: platform.id,
        name: [platform.name[0], platform.name[1]],
        size: platform.size,
        ratio: platform.ratio,
        angle: angleLabel,
        headline,
        prompt,
      });
    }
  }

  return { drafts };
}
