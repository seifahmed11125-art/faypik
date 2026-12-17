import { blank, layer, type Layer } from "./design";
import type { BrandKit } from "./brand-kit";
import type { Locale } from "./routes";

export const templateHeights={"1:1":1080,"4:5":1350,"9:16":1920} as const;
export const templates={
  F1:["Luxury real estate","عقارات فاخرة"],
  F2:["Fashion editorial","مجلة الموضة"],
  F3:["Product showcase","عرض المنتج"],
  F4:["Restaurant menu","قائمة المطعم"],
  F5:["Corporate report","تقرير الأعمال"],
  F6:["Promotional offers","عروض ترويجية"],
} as const;
export type Template=keyof typeof templates;

export function templateDesign(family:Template,ratio:keyof typeof templateHeights,locale:Locale,
  kit:BrandKit,logo:string|undefined,amount:string,metricLabel="") {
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
  design.name=templates[family][rtl?1:0];
  const ivory="#fff3dc",gold="#e4bd91",ink="#21241e",bronze="#765334";
  const serif=rtl?"Traditional Arabic":"Georgia";
  const opposite=rtl?"left":"right";
  function rule(y:number,color:string,left=edge,w=width,thickness=2) {
    layers.push(layer("rectangle",x(left,w),y,w,thickness,{color}));
  }
  function brand(y:number,color:string,w=logo?170:420) {
    if(logo) layers.push(layer("image",x(edge,w),y+40,w,80,{src:logo,fit:true}));
    else text(kit.name||"FILUMA",edge,y,w,64,39,color,{
      font:kit.name?kit.fonts.heading:"Arial",bold:true,
    });
  }
  if(family==="F2") {
    const paper="#fffaf0",red="#fa4337";
    const mast=story?270:square?168:208;
    const rail=end-(story?426:square?304:358);
    design.background="#100f10";
    const top=start+mast-20;
    const photoTop=square?top-104:top;
    layers.push(layer("image",540,(photoTop+h)/2,1080,h-photoTop,{src:"/art/concept-1.webp",shade:true,
      crop:{scale:1,x:story?74:62,y:0}}));
    // Separate cover type from the face and keep contrast over pale fabric.
    layers.push(layer("rectangle",540,top/2,1080,top,{color:"#100f10"}));
    text(t("MODE","أزياء"),edge,start,width,mast-24,mast*.8,paper,{font:serif,bold:true,align:"center"});
    layers.push(layer("rectangle",540,(rail-24+h)/2,1080,h-rail+24,{color:"#0c090a",opacity:.68}));
    rule(rail+12,red,edge,100,9);
    text(t("STYLE NOTES","ملف الأناقة"),edge,rail+28,width,52,32,paper,{bold:true});
    text(t("The art of contrast","فنّ التباين"),edge,rail+82,width,story?188:square?116:148,
      story?114:square?88:102,paper,{font:serif,bold:rtl});
    brand(end-80,paper);
    text(amount,1080-edge-484,end-66,484,54,34,paper,{font:rtl?"Tahoma":"Courier New",align:opposite,bold:true});
    return design;
  }
  if(family==="F3") {
    const field=story?1172:square?616:800;
    design.background="#f4f1ea";
    const inset=story?92:square?26:42;
    layers.push(layer("image",540,(field+inset)/2,1080,field-inset,{src:"/art/hero-monolith.webp"}));
    rule(inset/2,"#090b11",0,1080,inset);
    brand(start,"#ffffff",story?214:278);
    const label=field+(story?68:32);
    const center={align:"center"} as const;
    text(t("E A U   D E   P A R F U M","ماء العطر"),edge,label,width,52,rtl?36:26,"#645443",{...center,bold:true});
    text(t("Obsidian","أوبسيديان"),edge,label+54,width,story?218:square?154:176,
      story?148:116,"#16151b",{...center,font:rtl?"Tahoma":"Segoe UI"});
    rule(end-(story?170:124),"#aa885d",470,140,3);
    text(amount,edge,end-(story?130:94),width,story?130:94,story?84:62,"#28242e",center);
    return design;
  }
  if(family==="F4") {
    const paprika="#9b3625",olive="#23443a";
    const side=story?714:square?472:534;
    const photoTop=story?348:square?270:346;
    const col=story?width:width-side-46;
    design.background="#fbf1de";
    layers.push(layer("image",story?540:x(1080-edge-side,side),photoTop+side/2,side,side,
      {src:"/art/menu-plate.webp",arch:true}));
    brand(start,olive);
    text(t("THE MENU","قائمة الطعام"),1080-edge-400,start+6,400,64,36,paprika,{align:opposite,bold:true});
    rule(start+108,olive);
    const title=story?1100:photoTop;
    text(t("DESSERTS","الحلويات"),edge,title,col,52,32,paprika,{bold:true});
    text(story?t("Citrus tart","تارت الحمضيات"):t("Citrus\ntart","تارت\nالحمضيات"),edge,title+68,col,
      story?164:242,story?116:rtl?88:96,olive,{font:serif,bold:true});
    const menu=story?title+248:title+(square?352:388);
    text(t("Lemon & orange","ليمون وبرتقال"),edge,menu,col,64,story?46:39,ink,{font:serif,bold:rtl});
    rule(end-172,paprika);
    text(t("Price","السعر"),edge,end-140,246,96,54,olive,{font:serif,bold:rtl});
    text("· · · · ·",edge+248,end-110,148,54,32,paprika,{align:"center"});
    text(amount,1080-edge-518,end-140,518,96,60,paprika,{align:opposite,bold:true});
    rule(end-8,paprika);
    return design;
  }
  if(family==="F5") {
    const navy="#10263e",accent="#dfad54";
    const band=start+134,strip=story?1024:square?626:764;
    const bottom=end-116;
    design.background="#f5f4ef";
    layers.push(layer("image",540,(strip+bottom)/2,1080,bottom-strip,{src:"/art/concept-3.webp",shade:true}));
    layers.push(layer("rectangle",540,(strip+bottom)/2,1080,bottom-strip,{color:navy,opacity:.38}));
    rule(band/2,navy,0,1080,band);
    brand(start,"#ffffff");
    text(t("BUSINESS REVIEW","مراجعة الأعمال"),1080-edge-452,start+8,452,54,30,"#ffffff",{bold:true,align:opposite});
    rule(band,accent,edge,142,12);
    text(t("In focus","تحت المجهر"),edge,band+32,width,story?186:122,story?128:82,navy,{bold:true});
    const row=band+(story?262:180);
    rule(row,navy);
    text(amount,edge,row+16,story?width:468,story?286:square?188:224,story?218:144,navy,{bold:true});
    text(metricLabel,story?edge:edge+512,story?row+320:row+42,story?width:width-512,
      story?100:122,story?66:50,navy);
    text(t("Read the report","اقرأ التقرير"),edge,end-84,width,76,44,navy,{bold:true});
    rule(end-36,accent,1080-edge-170,170,8);
    return design;
  }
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
