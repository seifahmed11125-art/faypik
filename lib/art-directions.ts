import collection from "./collection.json";

export const categories = {
  fashion: ["Fashion", "أزياء"],
  cinema: ["Cinematic", "سينمائي"],
  product: ["Product photography", "تصوير المنتجات"],
  architecture: ["Architecture", "عمارة"],
  advertising: ["Advertising", "إعلانات"],
  digital: ["Digital art", "فن رقمي"],
} as const;

type Category = keyof typeof categories;

function work(id: number, ar: string, tags: Category[], ratio: string, enPrompt: string, arPrompt: string) {
  const asset = collection.find(item => item.id === id)!;
  return { ...asset, ar, tags, ratio, prompt: [enPrompt, arPrompt] as const, video: tags[0] === "cinema" };
}

// Editorial starting points for drafts. These are not records of generation.
export const works = [
  work(9, "أزياء تحريرية", ["fashion", "advertising"], "4:5",
    "Frame a fashion portrait in ivory silk and dark sunglasses. Rake warm light across the fabric against a sand backdrop. 85mm lens, shallow focus.",
    "بورتريه أزياء بحرير عاجية ونظارة داكنة أمام خلفية رملية. ضوء دافئ جانبي يبرز ملمس القماش، وعدسة ٨٥ مم بعمق ميدان ضحل."),
  work(2, "عمارة الصحراء", ["architecture", "cinema"], "16:9",
    "Place a sculptural pavilion in a silent desert. Use a low horizon and long shadows to draw the eye along the facade. Wide architectural photograph.",
    "جناح منحوت في صحراء ساكنة، بأفق منخفض وظلال طويلة تقود العين على طول الواجهة. لقطة معمارية واسعة."),
  work(5, "طقوس المنتج", ["product", "advertising"], "4:5",
    "Photograph a single fragrance bottle on a sculptural plinth. Shape the glass with a narrow strip of light and leave clean space for campaign copy.",
    "صوّر زجاجة عطر على قاعدة منحوتة. حدّد الزجاج بشريط ضوئي رفيع واترك مساحة نظيفة لنص الحملة."),
  work(3, "هوية سائلة", ["digital", "fashion"], "1:1",
    "Fold liquid chrome into a wearable sculpture. Reflect bands of violet and cyan across its surface against a deep ink background.",
    "شكّل الكروم السائل كقطعة نحتية قابلة للارتداء. اعكس شرائط بنفسجية وسماوية على سطحها أمام خلفية حبرية داكنة."),
  work(8, "أفق هادئ", ["cinema", "architecture"], "16:9",
    "Track slowly toward a distant horizon. Let the layers of mist separate in the first light of dawn. A single steady shot, no cuts.",
    "تحرّك ببطء نحو الأفق البعيد. تتباعد طبقات الضباب مع أول ضوء للفجر في لقطة واحدة ثابتة دون قطع."),
  work(1, "أطياف لونية", ["digital", "product"], "1:1",
    "Light a transparent glass sculpture like a luxury product. Split a white beam into a spectrum of caustics on a dark seamless set.",
    "أضئ منحوتة زجاجية شفافة كمنتج فاخر. حلّل شعاعًا أبيض إلى طيف من الانعكاسات على خلفية داكنة متصلة."),
];
