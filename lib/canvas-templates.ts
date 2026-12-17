import { blank, layer, type Layer } from "./design";
import type { BrandKit } from "./brand-kit";
import type { Locale } from "./routes";

export const templateHeights={"1:1":1080,"4:5":1350,"9:16":1920} as const;
export type Template="F1"|"F6";

export function templateDesign(family:Template,ratio:keyof typeof templateHeights,locale:Locale,
  kit:BrandKit,logo:string|undefined,amount:string) {
  const design=blank(1080,templateHeights[ratio]);
  const h=design.height,story=h===1920,square=h===1080,rtl=locale==="ar";
  const t=(en:string,ar:string)=>rtl?ar:en;
  const edge=story?76:64, width=1080-edge*2;
  const start=story?164:square?66:88, end=h-(story?212:square?68:104);
  const layers=design.layers;
  // Leading-edge coordinates in output pixels. Mirror placement, never image pixels or copy.
  const x=(left:number,w:number)=>rtl?1080-left-w/2:left+w/2;
  function text(value:string,left:number,y:number,w:number,height:number,size:number,
    color:string,extra:Partial<Layer>={}) {
    layers.push(layer("text",x(left,w),y+height/2,w,height,{
      font:rtl?"Tahoma":"Arial",align:rtl?"right":"left",text:value,size,color,...extra,
    }));
  }
  const estate=family==="F1";
  design.name=estate?t("Luxury real estate","عقارات فاخرة"):t("Promotional offers","عروض ترويجية");
  const ivory="#fff3dc",gold="#e4bd91",ink="#21241e",bronze="#765334";
  const serif=rtl?"Traditional Arabic":"Georgia";
  const opposite=rtl?"left":"right";
  design.background=estate?"#f4efe5":"#340e19";
  const hero=story?1320:square?822:1054;
  const photo=story?1080:square?780:828;
  if(estate) layers.push(layer("image",540,hero/2,1080,hero,{src:"/art/hero-pavilion.webp",shade:true}));
  else layers.push(layer("image",x(1080-photo,photo),story?850:square?513:637,photo,photo,
    {src:"/art/concept-2.webp",feather:story?"vertical":rtl?"right":"left"}));
  if(logo) layers.push(layer("image",x(edge,150),start+48,150,96,{src:logo,fit:true}));
  else text(kit.name||"FILUMA",edge,start,440,62,42,ivory,
    {font:kit.name?kit.fonts.heading:"Arial",bold:true});

  text(estate?t("RESIDENTIAL ARCHITECTURE","عمارة سكنية"):t("FRAGRANCE","العطور"),
    1080-edge-460,start+8,460,48,rtl?30:24,ivory,{align:opposite,bold:true});
  if(estate) {
    const top=hero+(story?62:38);
    const title=t("A quieter horizon","أُفقٌ أكثر هدوءًا");
    text(story?title.replace(rtl?"أكثر ":"quieter ",rtl?"أكثر\n":"quieter\n"):title,
      edge,hero-(story?548:224),width,story?466:176,story?174:rtl?136:112,
      "#fffaf0",{font:serif,bold:rtl});
    layers.push(layer("rectangle",x(edge,70),top+25,70,2,{color:bronze}));
    text(t("PRICE","السعر"),edge+92,top,330,44,rtl?32:26,bronze,{bold:true});
    text(amount,edge,top+52,story?width:612,story?118:94,story?88:rtl?62:60,ink,
      {font:rtl?"Tahoma":"Georgia"});
    const cta=story?352:284, left=story?edge:1080-edge-cta;
    text(t("Book a viewing","احجز معاينة"),left,end-(story?94:84),cta,64,story?40:34,ink,
      {align:"center",bold:rtl});
    layers.push(layer("rectangle",x(left,cta),end-4,cta,3,{color:bronze}));
  } else {
    const align=story?"center":rtl?"right":"left";
    const span=story?width:354;
    const titleTop=story?276:square?220:320;
    text(story?t("Signature scent","عِطرٌ يُشبهك"):t("Signature\nscent","عِطرٌ\nيُشبهك"),
      edge,titleTop,span,story?152:262,story?116:rtl?104:78,ivory,{font:serif,bold:rtl,align});
    const offer=story?1280:square?552:698;
    if(!story) layers.push(layer("rectangle",x(edge,88),offer-24,88,2,{color:gold}));
    text(t("DISCOUNT","خصم"),edge,offer,span,44,rtl?36:26,gold,{align,bold:true});
    text(amount,edge,offer+48,span,story?204:182,story?160:146,ivory,
      {font:rtl?"Tahoma":"Georgia",align});
    text(t("Explore offer","اكتشف العرض"),edge,end-166,span,68,38,ivory,{align,bold:rtl});
    layers.push(layer("rectangle",540,end-58,width,2,{color:"#996955"}));
    text(t("Review offer terms before purchase.","راجِع شروط العرض قبل الشراء."),edge,end-44,width,44,28,
      "#f1d6c5",{align});
  }
  return design;
}
