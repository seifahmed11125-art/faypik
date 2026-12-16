import type { Locale } from "./routes";

export const templates = {
  photo: ["Photography", "تصوير فوتوغرافي"],
  product: ["Product", "تصوير المنتجات"],
  architecture: ["Architecture", "عمارة"],
  fashion: ["Fashion", "أزياء"],
  campaign: ["Creative advertising", "إعلان إبداعي"],
} as const;
export type Template = keyof typeof templates;

const headings = {
  photo: ["Subject", "الموضوع"],
  product: ["Product", "المنتج"],
  architecture: ["Architecture", "المشهد المعماري"],
  fashion: ["Look", "الإطلالة"],
  campaign: ["Concept", "الفكرة"],
  camera: ["Camera", "الكاميرا"],
  finish: ["Finish", "الخامة والتشطيب"],
  structure: ["Structure", "العناصر المعمارية"],
  fabric: ["Fabric", "القماش"],
  layout: ["Layout", "التصميم"],
  action: ["Action", "الحركة"],
  position: ["Placement", "الموقع"],
  pose: ["Pose", "الوضعية"],
  composition: ["Composition", "التكوين"],
  lighting: ["Lighting", "الإضاءة"],
  brand: ["Brand & copy", "العلامة والنص"],
  reference: ["Reference", "المرجع"],
  constraint: ["Required", "شروط أساسية"],
} as const;
type Heading = keyof typeof headings;
const details:Record<Template,[Heading,RegExp]>={
  photo:["camera",/^(?:ISO\s*\d+|f\/\d+|shutter|aperture|exposure|focus on)\b|^(?:فتحة العدسة|سرعة الغالق|التركيز على)(?![\p{L}\p{M}\p{N}_])/iu],
  product:["finish",/^(?:matte|glossy|brushed|polished|material|finish|texture)\b|^(?:خامة|ملمس|سطح|تشطيب)(?![\p{L}\p{M}\p{N}_])/iu],
  architecture:["structure",/^(?:facade|façade|columns?|arches|roof|floor plan|windows?)\b|^(?:الأعمدة|السقف|النوافذ|مخطط)(?![\p{L}\p{M}\p{N}_])/iu],
  fashion:["fabric",/^(?:fabric|silk|cotton|denim|linen|velvet|wool|leather)\b|^(?:قماش|حرير|صوف|قطن|مخمل)(?![\p{L}\p{M}\p{N}_])/iu],
  campaign:["layout",/^(?:layout|negative space|copy space|call to action|CTA|banner)\b|^(?:مساحة فارغة|توزيع النص|زر الدعوة)(?![\p{L}\p{M}\p{N}_])/iu],
};
const rules: [Heading, RegExp][] = [
  ["constraint", /^(?:must|only|keep|preserve|exactly|يجب|فقط|حافظ|أبقِ)(?![\p{L}\p{M}\p{N}_])/iu],
  ["reference", /^(?:(?:use |match |follow )?(?:the )?(?:reference|ref|uploaded|attached)\b|(?:استخدم |اتبع |طابق )?(?:الصورة المرجعية|المرجع|الصور المرجعية|الصورة المرفقة))(?![\p{L}\p{M}\p{N}_])/iu],
  ["action", /^(?:[\p{L}\p{M}\d'’.-]+\s+){1,6}(?:holds?|holding|wears?|wearing|carries|carrying|grips?|picks up|يمسك|تمسك|يحمل|تحمل|يرتدي|ترتدي|يمسكان|تحملان|ماسك(?:ة)?|لابس(?:ة)?)(?![\p{L}\p{M}\p{N}_])/iu],
  ["pose", /(?<![\p{L}\p{M}\p{N}_])(?:pose|standing|sitting|kneeling|seated|facing|leaning|looks? (?:at|toward)|واقف(?:ة)?|جالس(?:ة)?|تجلس|يجلس|ينظر|تنظر|وضعية|متكئ(?:ة)?)(?![\p{L}\p{M}\p{N}_])/iu],
  ["brand", /^(?:logo|brand|slogan|headline|copy|text|label|packaging|typography)\b|^(?:ال)?(?:شعار|علامة|عنوان|نص|تغليف)(?![\p{L}\p{M}\p{N}_])/iu],
  ["lighting", /^(?:(?:soft|warm|cool|hard|diffused|natural|studio|golden|side|rim|window|low|key|ambient|bright)\s+){0,3}(?:light(?:ing)?|backlight|sunlight|shadows?|sunset|sunrise|golden hour)\b|^(?:ال)?(?:إضاءة|ضوء|ظلال|غروب|شروق)(?![\p{L}\p{M}\p{N}_])/iu],
  ["composition", /^(?:wide shot|close[- ]up|framing|composition|centered|symmetrical|overhead|low angle|eye level|portrait orientation|crop|camera|lens|\d+\s*mm)\b|^(?:ال)?(?:لقطة|زاوية|تكوين|تناظر|عدسة|كادر)(?![\p{L}\p{M}\p{N}_])/iu],
  ["position", /(?<![\p{L}\p{M}\p{N}_])(?:left of|right of|on the left|on the right|behind|beside|in front of|between|above|below|next to|يسار|يمين|خلف|بجوار|أمام|بين|فوق|تحت)(?![\p{L}\p{M}\p{N}_])/iu],
];

// A list may continue across punctuation or lines. Once a negative appears,
// preserve the entire remaining span without guessing where its scope ends.
const exclusion=/(?<![\p{L}\p{M}\p{N}_])(?:do not|don['’]t|no(?!\.\s*\d)|not|never|without|avoid|exclude|negative(?: prompt| list| instructions?)?(?=\s*[:：\n]|$)|exclusions?|و?(?:لا|دون|بدون|ممنوع|تجنب|عدم|من\s+غير|متغيرش|ما\s*تغيرش|بلاش|سلبيات|الممنوعات|وصف سلبي|الوصف السلبي))(?![\p{L}\p{M}\p{N}_])/iu;

function classify(text:string,template:Template) {
  if(exclusion.test(text)) return "constraint";
  const [label,pattern]=details[template];
  if(pattern.test(text.trimStart())) return label;
  return rules.find(([,rule])=>rule.test(text.trimStart()))?.[0];
}

const pairs:Record<string,string>={'"':'"',"'":"'","“":"”","‘":"’","«":"»","(" :")","[":"]","{":"}"};
const prefixes=Object.values(headings).flat().map(label=>label+" — ");

// Same UTF-16 offsets as the source. Never inspect protected content for
// classification, language selection, list boundaries or exclusion markers.
function visibleText(source:string) {
  const stack:string[]=[];
  const visible=source.split("");
  for(let i=0;i<source.length;i++){
    const char=source[i];
    if(stack.length) visible[i]="_";
    if(char==="\\"){if(i+1<source.length) visible[++i]="_";continue;}
    if((char==="'" || char==="’") && /\p{L}/u.test(source[i-1]??"") && /\p{L}/u.test(source[i+1]??"")) continue;
    if(stack.length && char===stack.at(-1)){stack.pop();continue;}
    if(stack.length && ![")","]","}"].includes(stack.at(-1)!)) continue;
    if(pairs[char]){stack.push(pairs[char]);visible[i]="_";}
  }
  return stack.length ? "" : visible.join("");
}

export function enhancePrompt(source:string,template:Template,locale:Locale):string {
  if(!source.trim() || prefixes.some(prefix=>source.trimStart().startsWith(prefix))) return source;
  const visible=visibleText(source);
  if(!visible || !/[\p{L}]/u.test(visible)) return source;
  const arabic=visible.match(/\p{Script=Arabic}/gu)?.length??0;
  const latin=visible.match(/[a-z]/gi)?.length??0;
  const lang=arabic===latin ? Number(locale==="ar") : Number(arabic>latin);
  const lines:string[]=[];
  let start=0;
  let previous:Heading|undefined;
  function add(end:number) {
    const part=source.slice(start,end).trim();
    const key=classify(visible.slice(start,end),template) ?? template;
    start=end;
    if(!part) return;
    const title=key===previous?"":headings[key][lang]+" — ";
    lines.push(title+part);
    previous=key;
  }
  const negative=visible.search(exclusion);
  const stop=negative<0?visible.length:negative;
  for(let i=0;i<stop;i++){
    const char=visible[i];
    if("\n;؛".includes(char)) add(i+1);
    else if(char==="،" || (",.".includes(char) && /\s/.test(visible[i+1]??""))){
      const next=visible.slice(i+1).split(/[,،.;؛\n]/,1)[0];
      if(classify(next,template)) add(i+1);
    } else if(char==="و" && /\s/.test(visible[i-1]??"") &&
      classify(visible.slice(start,i),template)==="action" &&
      /^\s*[\p{L}\p{M}]+\s+(?:ماسك(?:ة)?|لابس(?:ة)?|يمسك|تمسك|يحمل|تحمل|يرتدي|ترتدي)\s+\S/u.test(visible.slice(i+1))){
      add(i);
    }
  }
  add(source.length);
  return lines.join("\n");
}
