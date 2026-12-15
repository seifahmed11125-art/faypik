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

function renderText(ctx:CanvasRenderingContext2D,l:Layer) {
  const {w,h,text="",align="center"}=l;
  const pad=l.background ? Math.min(w,h)*.14 : 0;
  const width=w-2*pad;
  const font=(l.font || "Arial").replace(/[^\p{L}\p{N} -]/gu,"");
  let size=l.size ?? 56;
  let lines:string[]=[];
  // Keep Arabic runs intact so the browser can shape connected letters.
  for(let pass=0;pass<18;pass++) {
    ctx.font=(l.bold ? "700 " : "400 ")+size+'px "'+font+'", "Segoe UI", sans-serif';
    lines=[];
    for (const paragraph of text.split("\n")) {
      let line="";
      for (const word of paragraph.split(/\s+/)) {
        const next=line ? line+" "+word : word;
        if(line && ctx.measureText(next).width>width) {lines.push(line);line=word;}
        else line=next;
      }
      lines.push(line);
    }
    if(lines.length*size*1.23<=h) break;
    size*=.84;
  }
  if(l.background) {
    ctx.fillStyle=l.background;
    ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,h/2);ctx.fill();
  }
  ctx.textAlign=align;
  ctx.textBaseline="middle";
  ctx.fillStyle=l.color;
  const x=align==="left" ? -width/2 : align==="right" ? width/2 : 0;
  const y=l.background ? -(lines.length-1)*size*.615 : h/2-size*.615-(lines.length-1)*size*1.23;
  lines.forEach((line,i)=>{
    ctx.direction=/^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(line) ? "rtl" : "ltr";
    ctx.fillText(line,x,y+i*size*1.23,width);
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
