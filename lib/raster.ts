import type { Design, Layer } from "./design";

export const formats = ["png","jpeg","webp"] as const;
export type Format = typeof formats[number];
export const validSize = (n:number) => Number.isInteger(n) && n >= 1 && n <= 4096;

export function decode(src:string) {
  if (!/^(data:image\/(png|jpeg|webp);base64,|\/art\/[a-z0-9-]+\.(webp|avif)$)/i.test(src)) throw Error("Invalid local image");
  const img = new Image();
  img.src=src;
  return img.decode().then(()=>img);
}

export async function importImage(file:Blob) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 20*1024**2) throw Error("Invalid file");
  const src = await new Promise<string>((resolve,reject)=>{
    const reader = new FileReader();
    reader.onload=()=>resolve(String(reader.result));
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(file);
  });
  const image = await decode(src);
  if (image.naturalWidth * image.naturalHeight > 40000000) throw Error("Image too large");
  return {src,image};
}

export function encode(canvas:HTMLCanvasElement, format:Format, quality:number) {
  return new Promise<Blob>((resolve,reject) => {
    const mime="image/"+format;
    canvas.toBlob(blob=>blob?.type===mime ? resolve(blob) : reject(Error("Unsupported format")),mime,quality/100);
  });
}

export function download(signal:AbortSignal,blob:Blob,name:string) {
  signal.throwIfAborted();
  const link = document.createElement("a");
  link.download=name;
  link.href=URL.createObjectURL(blob);
  link.click();
  const release=()=>{URL.revokeObjectURL(link.href);signal.removeEventListener("abort",release);};
  signal.addEventListener("abort",release,{once:true});
  setTimeout(release,30000);
}

function layerFont(l:Layer,size:number) {
  const font=(l.font || "Arial").replace(/[^\p{L}\p{N} -]/gu,"");
  return (l.bold ? "700 " : "400 ")+size+'px "'+font+'", "Segoe UI", sans-serif';
}

export async function readyFonts(design:Design) {
  await Promise.all(design.layers.filter(l=>l.kind==="text" && l.text).map(l=>
    document.fonts.load(layerFont(l,l.size ?? 56),l.text)));
}

function renderText(ctx:CanvasRenderingContext2D,l:Layer) {
  const {w,h,text="",align="center"}=l;
  const pad=l.background ? Math.min(w,h)*.14 : 0;
  const width=w-2*pad;
  let size=l.size ?? 56;
  const lines:{value:string;dir:"rtl"|"ltr";ink:TextMetrics}[]=[];
  ctx.textAlign=align;
  ctx.textBaseline="middle";
  let step=0, top=0, bottom=0;
  for(let pass=0;pass<18;pass++) {
    ctx.font=layerFont(l,size);
    lines.length=0;
    top=bottom=size*.615;
    let widest=0;
    for(const paragraph of text.split("\n")) {
      // Keep paragraph direction even when a continuation starts with Latin text or digits.
      const first=paragraph.match(/\p{L}/u)?.[0] ?? "";
      const dir=/[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(first) ? "rtl" : "ltr";
      ctx.direction=dir;
      const push=(value:string)=>{
        const ink=ctx.measureText(value);
        top=Math.max(top,ink.actualBoundingBoxAscent+1);
        bottom=Math.max(bottom,ink.actualBoundingBoxDescent+1);
        widest=Math.max(widest,ink.width,ink.actualBoundingBoxLeft+ink.actualBoundingBoxRight+2);
        lines.push({value,dir,ink});
      };
      let line="";
      // Prefer complete offer fields. Preserve internal spaces, nonbreaking
      // spaces and explicit bidi isolates without changing the editable string.
      const append=(part:string)=>{
        const next=line+part;
        if(line && ctx.measureText(next).width>width) {
          push(line);
          line=part.replace(/^[ \t]+/,"");
        } else line=next;
      };
      for(const field of paragraph.match(/[^|]*\||[^|]+$/gu) ?? []) {
        if(ctx.measureText(field.trimStart()).width<=width) append(field);
        else for(const word of field.match(/[ \t]*(?:[\u2066-\u2068][^\u2069]*\u2069|[^ \t]+)|[ \t]+$/gu) ?? []) append(word);
      }
      push(line);
    }
    step=top+bottom;
    if((lines.length*step<=h && widest<=width) || pass===17) break;
    size*=Math.min(pass<3 ? .94 : .80,width/widest);
  }
  if(l.background) {
    ctx.fillStyle=l.background;
    ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,h/2);ctx.fill();
  }
  ctx.fillStyle=l.color;
  const x=align==="left" ? -width/2 : align==="right" ? width/2 : 0;
  const y=(l.background ? -lines.length*step/2 : h/2-lines.length*step)+top;
  lines.forEach(({value,dir,ink},i)=>{
    ctx.direction=dir;
    const origin=Math.max(-width/2+ink.actualBoundingBoxLeft+1,Math.min(x,width/2-ink.actualBoundingBoxRight-1));
    ctx.fillText(value,origin,y+i*step);
  });
}

export function paint(canvas:HTMLCanvasElement,design:Design,images:Map<string,HTMLImageElement>,scale=1) {
  canvas.width=Math.max(1,Math.round(design.width*scale));
  canvas.height=Math.max(1,Math.round(design.height*scale));
  const ctx=canvas.getContext("2d")!;
  ctx.scale(scale,scale);
  ctx.fillStyle=design.background;
  ctx.fillRect(0,0,design.width,design.height);
  for(const l of design.layers) {
    const {w,h}=l;
    ctx.save();
    ctx.translate(l.x,l.y);
    ctx.rotate(l.rotation*Math.PI/180);
    ctx.globalAlpha=l.opacity;
    ctx.beginPath();
    if(l.kind==="ellipse") ctx.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);
    else if(l.arch) ctx.roundRect(-w/2,-h/2,w,h,[Math.min(w,h)/2,Math.min(w,h)/2,0,0]);
    else ctx.rect(-w/2,-h/2,w,h);
    ctx.clip();
    if(l.kind==="text") renderText(ctx,l);
    else if(l.kind==="image") {
      const img=images.get(l.src!);
      if(img) {
        const factor=(l.fit ? Math.min : Math.max)(w/img.naturalWidth,h/img.naturalHeight)*(l.crop?.scale ?? 1);
        const dw=img.naturalWidth*factor, dh=img.naturalHeight*factor;
        const left=-w/2+(w-dw)*(l.crop?.x ?? 50)/100;
        const top=-h/2+(h-dh)*(l.crop?.y ?? 50)/100;
        ctx.drawImage(img,left,top,dw,dh);
        if(l.feather) {
          // Blend the photographic edges into the editable paper color.
          const clear=design.background+"00";
          const fade=ctx.createLinearGradient(0,-h/2,0,h/2);
          fade.addColorStop(0,design.background);
          fade.addColorStop(.13,clear);
          fade.addColorStop(.76,clear);
          fade.addColorStop(1,design.background);
          ctx.fillStyle=fade;
          ctx.fillRect(-w/2,-h/2,w,h);
          if(l.feather!=="vertical") {
            const side=l.feather==="left"?-w/2:w/2;
            const edge=ctx.createLinearGradient(side,0,side*.44,0);
            edge.addColorStop(0,design.background);
            edge.addColorStop(.44,design.background);
            edge.addColorStop(1,clear);
            ctx.fillStyle=edge;
            ctx.fillRect(-w/2,-h/2,w,h);
          }
        }
        if(l.shade) {
          const fade=ctx.createLinearGradient(0,-h/2,0,h/2);
          fade.addColorStop(0,"#0005");fade.addColorStop(.4,"#0001");fade.addColorStop(1,"#000b");
          ctx.fillStyle=fade;ctx.fillRect(-w/2,-h/2,w,h);
        }
      }
    } else {ctx.fillStyle=l.color;ctx.fill();}
    ctx.restore();
  }
}
