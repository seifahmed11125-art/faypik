/**
 * Free, curated prompt library.
 *
 * Zero provider cost: templates are local, copyable and open in the studio. This is the sustainable
 * free tier hook — useful on every visit without spending credits.
 */

export type PromptTemplate = {
  id: string;
  category: "product" | "fashion" | "architecture" | "food" | "portrait" | "campaign";
  title: readonly [string, string];
  prompt: string;
  ratio: "1:1" | "16:9" | "9:16";
  tags: string[];
};

export const promptCategories = ["product", "fashion", "architecture", "food", "portrait", "campaign"] as const;

export const categoryLabels: Record<PromptTemplate["category"], readonly [string, string]> = {
  product: ["Product", "منتج"],
  fashion: ["Fashion", "أزياء"],
  architecture: ["Architecture", "عمارة"],
  food: ["Food", "طعام"],
  portrait: ["Portrait", "بورتريه"],
  campaign: ["Campaign", "حملة"],
};

export const prompts: PromptTemplate[] = [
  {
    id: "product-stone", category: "product", ratio: "1:1",
    title: ["Skincare on wet stone", "عناية بالبشرة على حجر مبلل"],
    prompt: "Editorial product photograph of a matte glass skincare bottle resting on wet travertine, side lighting with a soft gradient background, water droplets, shallow depth of field, no text, 85mm lens",
    tags: ["beauty", "editorial", "minimal"],
  },
  {
    id: "product-copper", category: "product", ratio: "1:1",
    title: ["Copper and linen", "نحاس وكتان"],
    prompt: "Premium home fragrance bottle with brushed copper cap on folded linen, warm morning window light, subtle shadows, muted beige palette, product photography, no labels",
    tags: ["home", "warm", "premium"],
  },
  {
    id: "fashion-desert", category: "fashion", ratio: "9:16",
    title: ["Desert tailoring", "أزياء الصحراء"],
    prompt: "Full-body fashion editorial, oversized linen suit, model walking across desert dunes at golden hour, wind in fabric, cinematic colour grade, 35mm, natural skin texture",
    tags: ["fashion", "golden hour", "cinematic"],
  },
  {
    id: "fashion-studio", category: "fashion", ratio: "9:16",
    title: ["Studio silhouette", "ظل الاستوديو"],
    prompt: "High-fashion studio portrait, sculptural silhouette against a seamless graphite backdrop, single hard key light, deep shadows, monochrome styling, medium format detail",
    tags: ["studio", "monochrome", "editorial"],
  },
  {
    id: "arch-museum", category: "architecture", ratio: "16:9",
    title: ["Concrete museum", "متحف خرساني"],
    prompt: "Architectural photograph of a brutalist museum atrium, board-formed concrete, shaft of daylight across the floor, tiny human figure for scale, wide angle, no people in focus",
    tags: ["brutalism", "daylight", "space"],
  },
  {
    id: "arch-riad", category: "architecture", ratio: "16:9",
    title: ["Courtyard riad", "فناء رياض"],
    prompt: "Interior of a contemporary riad courtyard, lime plaster walls, carved wood screen casting patterned shadows, still water, warm afternoon light, editorial architecture",
    tags: ["interior", "arabic", "shadows"],
  },
  {
    id: "food-table", category: "food", ratio: "1:1",
    title: ["Levantine table", "سفرة شامية"],
    prompt: "Overhead food photograph, mezze spread on a worn ceramic table, natural window light, olive oil sheen, herbs, linen napkin, imperfect styling, editorial cookbook look",
    tags: ["food", "overhead", "natural"],
  },
  {
    id: "food-pour", category: "food", ratio: "16:9",
    title: ["Pouring coffee", "صب القهوة"],
    prompt: "Macro action shot of espresso pouring into a glass cup, crema swirl, dark moody background, rim light on steam, freeze motion, 100mm macro",
    tags: ["coffee", "macro", "motion"],
  },
  {
    id: "portrait-window", category: "portrait", ratio: "9:16",
    title: ["Window portrait", "بورتريه النافذة"],
    prompt: "Natural-light portrait, subject beside a large window, soft directional light, neutral wardrobe, genuine expression, 50mm, visible skin texture, no retouching gloss",
    tags: ["portrait", "natural light", "authentic"],
  },
  {
    id: "portrait-studio", category: "portrait", ratio: "9:16",
    title: ["Two-light portrait", "بورتريه بإضاءتين"],
    prompt: "Studio portrait with a soft key and a subtle rim light, charcoal backdrop, textured hair, confident gaze, medium format, clean colour grade",
    tags: ["studio", "portrait", "clean"],
  },
  {
    id: "campaign-dipty", category: "campaign", ratio: "16:9",
    title: ["Campaign diptych", "ديبتيك حملة"],
    prompt: "Two-panel advertising composition: left panel a close product detail, right panel a lifestyle moment, shared warm palette, generous negative space for a headline, no text",
    tags: ["campaign", "layout", "space"],
  },
  {
    id: "campaign-social", category: "campaign", ratio: "1:1",
    title: ["Social launch tile", "مربع إطلاق اجتماعي"],
    prompt: "Square launch visual, centred product on a gradient plinth, graphic shadow, bold colour block behind, space at top for a wordmark, minimal props, crisp edges",
    tags: ["social", "graphic", "launch"],
  },
];
