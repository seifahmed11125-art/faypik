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
  ["lighting", /^(?:و?(?:ال)?(?:نور|إضاءة|ضوء|ظلال)|(?:warm |soft |evening |natural |cinematic |ambient |hard |cool |diffused |direct )+(?:lighting|light|shadow)|light (?:from|on)|backlit)(?![\p{L}\p{M}\p{N}_])/iu],
  ["brand", /^(?:و?(?:ال)?(?:لوجو|نص|شعار|سعر|كتابة)|wordmark|price|badge|tagline|_+\s+(?:embossed|badge|printed))(?![\p{L}\p{M}\p{N}_])/iu],
  ["pose", /^(?:(?:left|right) (?:hand|leg|arm|foot)|(?:اليد|الرجل|الذراع) (?:اليمنى|اليسرى))(?=\s|$)/iu],
  ["pose", /(?<![\p{L}\p{M}\p{N}_])(?:pose|standing|sitting|kneeling|seated|facing (?:the camera|forward|left|right)|leaning|looks? (?:at|toward)|واقف(?:ة)?|جالس(?:ة)?|تجلس|يجلس|ينظر|تنظر|وضعية|متكئ(?:ة)?)(?![\p{L}\p{M}\p{N}_])/iu],
  ["brand", /^(?:logo|brand|slogan|headline|copy|text|label|packaging|typography)\b|^(?:ال)?(?:شعار|علامة|عنوان|نص|تغليف)(?![\p{L}\p{M}\p{N}_])/iu],
  ["lighting", /^(?:(?:soft|warm|cool|hard|diffused|natural|studio|golden|side|rim|window|low|key|ambient|bright)\s+){0,3}(?:light(?:ing)?|backlight|sunlight|shadows?|sunset|sunrise|golden hour)\b|^(?:ال)?(?:إضاءة|ضوء|ظلال|غروب|شروق)(?![\p{L}\p{M}\p{N}_])/iu],
  ["composition", /^(?:wide shot|full[- ]body|flat lay|3\/4 view|close[- ]up|framing|composition|centered|symmetrical|overhead|low angle|eye level|portrait orientation|crop|camera|lens)\b|^(?:ال)?(?:لقطة|زاوية|تكوين|تناظر|عدسة|كادر)(?![\p{L}\p{M}\p{N}_])/iu],
  ["position", /(?:^|\s)(?:على (?:ال)?(?:شمال|يمين|يسار)|في (?:النص|الخلف|الأمام|المنتصف)|جنب|قدام|ورا|(?:top|bottom)[- ](?:left|right)|on (?:his|her|their) (?:left|right))(?=$|[\s,،؛;.])/iu],
  ["position", /(?<![\p{L}\p{M}\p{N}_])(?:left of|right of|on the left|on the right|behind|beside|in front of|between|above|below|next to|يسار|يمين|خلف|بجوار|أمام|بين|فوق|تحت)(?![\p{L}\p{M}\p{N}_])/iu],
];

// A list may continue across punctuation or lines. Once a negative appears,
// preserve the entire remaining span without guessing where its scope ends.
const exclusion=/(?<![\p{L}\p{M}\p{N}_])(?:do not|don['’]t|no(?!\.\s*\d)|not|never|without|avoid|exclude|negative(?: prompt| list| instructions?)?(?=\s*[:：\n]|$)|exclusions?|و?(?:لا|دون|بدون|ممنوع|مش عايز(?:ة)?|ما تبدلش|ماتعدلش|تجنب|عدم|من\s+غير|متغيرش|ما\s*تغيرش|بلاش|سلبيات|الممنوعات|وصف سلبي|الوصف السلبي))(?![\p{L}\p{M}\p{N}_])/iu;

// Protect whole preservation lists, including qualifiers after commas.
const preserve=/(?<![\p{L}\p{N}_])(?:keep|preserve|retain|maintain|unchanged|change only|leave intact|same as|match the reference|و?(?:حافظ|حافظوا|زي ما (?:هو|هي|هم)|غيّر بس|غير بس|نفس (?:الوجه|الشكل|اللون|الإضاءة|الملامح|الجاكيت)))(?![\p{L}\p{M}\p{N}_])/iu;
const lens=/^(?:(?:wide|telephoto|macro|عدسة)\s+)?\p{Nd}+(?:[.٫]\p{Nd}+)?\s*(?:mm|مم)(?=$|[\s,،؛;.])/iu;

function classify(text:string,template:Template) {
  if(exclusion.test(text) || preserve.test(text)) return "constraint";
  if(lens.test(text.trimStart())) {
    // Bare millimetres in a product or architectural spec may be dimensions.
    if(/lens|عدسة|wide|telephoto|macro/i.test(text) || (template==="photo" || template==="fashion")
      && !/\b(?:thick|wide|diameter|tall|long|deep|high|length|width)\b|سمك|قطر|طول|عرض/i.test(text)) return "camera";
    return undefined;
  }
  const [label,pattern]=details[template];
  if(pattern.test(text.trimStart())) return label;
  return rules.find(([,rule])=>rule.test(text.trimStart()))?.[0];
}

const pairs:Record<string,string>={'"':'"',"'":"'","“":"”","‘":"’","«":"»","(" :")","[":"]","{":"}"};
const prefixes=Object.values(headings).flat().map(label=>label+" — ");

// Keep source offsets. Grouped notes may veto suggestions but never supply
// subject cues, headings or list boundaries. Quoted copy stays opaque in both views.
function visibleText(source:string) {
  const stack:string[]=[];
  const visible=source.split("");
  const notes:string[]=[];
  for(let i=0;i<source.length;i++){
    const char=source[i];
    if(stack.length) visible[i]="_";
    const grouped=stack.length>0 && [")","]","}"].includes(stack.at(-1)!);
    if(grouped && !"()[]{}".includes(char)) notes[notes.length-1]+=char;
    if(char==="\\"){if(i+1<source.length) visible[++i]="_";continue;}
    if((char==="'" || char==="’") && /\p{L}/u.test(source[i-1]??"") && /\p{L}/u.test(source[i+1]??"")) continue;
    if(stack.length && char===stack.at(-1)){
      stack.pop();
      if(grouped && stack.length) notes.push("");
      continue;
    }
    if(stack.length && !grouped) continue;
    // Numeric primes outside quotes are units, including 6'1" and ٢٤".
    if((char==="'" || char==='"') && /\p{Nd}/u.test(source[i-1]??"")) continue;
    if(pairs[char]){
      if("([{".includes(char)) notes.push("");
      stack.push(pairs[char]);
      visible[i]="_";
    }
  }
  return {visible:stack.length ? "" : visible.join(""),notes};
}

// Techniques only, never scene facts. Require a relevant cue, and suppress a
// direction when the user already specifies that aspect of the image.
const specified={
  framing:/composition|frame|framing|layout|flat lay|full.body|close.up|crop|center|centred|wide|foreground|negative space|left|right|behind|between|beside|overhead|[0-9٠-٩]:[0-9٠-٩]|كادر|تكوين|لقطة|منتصف|يمين|شمال|يسار|فوق|تحت|خلف|وسط|بين |الترتيب|توزيع/i,
  light:/light|shadow|sun|dawn|dusk|evening|night|glow|silhouette|flash|contrast|exposure|highlight|reflection|dark|bright|moody|diffus|lit\b|flat|silhouet|إضاء|اضاء|ضوء|نور|ظلال|شمس|غروب|ليل|نهار|معتم|انعكاس/i,
  camera:/\d\s*mm|مم|lens|focus|perspective|lensless|motion|soft edges|camera|tilt|angle|bokeh|macro|blur|depth|sharp|distort|fisheye|vertical|ISO\b|f\/\d|عدسة|تركيز|منظور|زاوية|كاميرا|ضباب|حدة|عمق|رأسي/i,
  surface:/texture|finish|gloss|matte|polish|smooth|grain|detail|ملمس|خامة|تفاصيل|لامع|مطفي/i,
  styling:/styl|editorial|drape|fold|accessor|silhouette|قصة|ستايل|تنسيق|إكسسوار|طيات|انسياب/i,
};
type Direction=readonly [keyof typeof specified,string,string];
const techniques:Record<Template,{cue:RegExp;directions:Direction[]}>={
  photo:{
    cue:/\b(?:portrait|headshot|photograph|photo|landscape|still life)\b|بورتريه|صورة شخصية|تصوير فوتوغرافي|طبيعة صامتة/i,
    directions:[
      ["camera","Focus on the main subject","ركّز على العنصر الرئيسي"],
      ["light","Use light to separate the subject from its surroundings","افصل العنصر عن محيطه بالإضاءة"],
    ],
  },
  product:{
    cue:/\b(?:product|perfume|bottle|packaging|watch|bag|earbuds|serum|shoe|packshot)\b|منتج|عطر|برفان|عبوة|زجاجة|أزازة|شنطة|سيروم/i,
    directions:[
      ["surface","Show the surface texture","أبرز ملمس السطح"],
      ["light","Shape the edges with light","حدّد الحواف بالإضاءة"],
    ],
  },
  architecture:{
    cue:/\b(?:apartment|room|interior|building|villa|courtyard|facade|lobby|kitchen|house)\b|شقة|غرفة|مبنى|فيلا|واجهة|مطبخ|صالة/i,
    directions:[
      ["camera","Keep verticals straight","اضبط المنظور لتظل الخطوط الرأسية مستقيمة"],
      ["framing","Frame along the main sightline","وجّه الكادر مع محور الرؤية الرئيسي"],
    ],
  },
  fashion:{
    cue:/\b(?:fashion|dress|coat|jacket|abaya|shirt|garment|outfit)\b|أزياء|فستان|جاكيت|عباية|قميص|معطف|تيشيرت/i,
    directions:[
      ["styling","Style to reveal the garment’s cut","نسّق الإطلالة لإبراز قصّة القطعة"],
      ["light","Light the fabric to show its drape","أبرز انسياب القماش بالإضاءة"],
    ],
  },
  campaign:{
    cue:/\b(?:ad|advert|advertising|campaign|poster|banner|billboard|headline)\b|إعلان|اعلان|بوستر|حملة|بانر/i,
    directions:[
      ["framing","Give the main visual breathing room","اترك مساحة حول العنصر الرئيسي"],
      ["light","Separate focal elements with tonal contrast","ميّز العناصر الرئيسية بالتباين اللوني"],
    ],
  },
};

function withDirection(text:string,visible:string,notes:string[],template:Template,lang:number,limit:number) {
  const {cue,directions}=techniques[template];
  const context=[visible,...notes].join(" ");
  if(!cue.test(visible) || exclusion.test(context) || preserve.test(context) ||
    /reference|attached|uploaded|same |identical|strict|unchanged|original|exact|only|must|unchanged|as is|flat|vector|illustration|line art|minimalist|abstract|surreal|intentional|conflict|مرجع|مرفق|زي الصورة|في الصورة|نفس |فقط|بس |بالضبط|لازم|يجب|تجريدي|سريالي|متعارض/i.test(context)) return text;
  // Unknown grouped instructions are not evidence that a direction is safe.
  for(const note of notes){
    for(const part of note.split(/[,،;؛\n]/)){
      if(!/\p{L}/u.test(part) || /^\s*\p{Nd}+(?:[.٫]\p{Nd}+)?\s*(?:cm|ml|kg|سم|مل|كجم)\s*$/iu.test(part)) continue;
      if(!Object.values(specified).some(rule=>rule.test(part))) return text;
    }
  }
  const selected:string[]=[];
  for(const [aspect,en,ar] of directions){
    if(specified[aspect].test(context)) continue;
    if(template==="fashion" && aspect==="light" && /drape|انسياب/i.test(context)) continue;
    const hint=lang?ar:en;
    const addition=[...selected,hint].join(lang?"؛ ":"; ");
    if(addition.length>visible.trim().length || text.length+1+addition.length>limit) continue;
    selected.push(hint);
  }
  return selected.length?text+"\n"+selected.join(lang?"؛ ":"; "):text;
}

export function enhancePrompt(source:string,template:Template,locale:Locale,limit=1800):string {
  if(!source.trim() || prefixes.some(prefix=>source.trimStart().startsWith(prefix))) return source;
  const {visible,notes}=visibleText(source);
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
  const stop=Math.min(...[exclusion,preserve].map(rule=>{
    const at=visible.search(rule);
    return at<0?visible.length:at;
  }));
  for(let i=0;i<stop;i++){
    const char=visible[i];
    if("\n;؛".includes(char)) add(i+1);
    else if(char==="،" || (",.".includes(char) && /\s/.test(visible[i+1]??""))){
      const next=visible.slice(i+1).split(/[,،.;؛\n]/,1)[0];
      if(char==="." && /(?:^|\s)(?:No|Dr|Mr|Mrs|Ms|St|Prof|[A-Z])$/i.test(visible.slice(start,i))) continue;
      if(classify(next,template)) add(i+1);
    } else if(char==="و" && /\s/.test(visible[i-1]??"") &&
      classify(visible.slice(start,i),template)==="action" &&
      /^\s*[\p{L}\p{M}]+\s+(?:ماسك(?:ة)?|لابس(?:ة)?|يمسك|تمسك|يحمل|تحمل|يرتدي|ترتدي)\s+\S/u.test(visible.slice(i+1))){
      add(i);
    }
  }
  add(source.length);
  return withDirection(lines.join("\n"),visible,notes,template,lang,limit);
}
