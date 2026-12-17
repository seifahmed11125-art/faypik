import {encode,validSize,type Format} from "./raster";
import type {LocalTool} from "./image-tool-registry";
export type Box={x:number;y:number;w:number;h:number};
export type Size={w:number;h:number};
export type Source=Size & {file:File;url:string;image:HTMLImageElement};
export type Settings={box:Box;size:Size;linked:boolean;fit:boolean;format:Format;quality:number};
export type Output=Size & {blob:Blob;url:string;format:Format;ms:number};
export const bytes=(n:number)=>n>=1048576?(n/1048576).toFixed(2)+" MiB":(n/1024).toFixed(1)+" KiB";
export function bounded({w,h}:Size){
  const scale=Math.min(1,4096/Math.max(w,h));
  return {w:Math.max(1,Math.round(w*scale)),h:Math.max(1,Math.round(h*scale))};
}
export function initial(tool:LocalTool,{w,h,file}:Source):Settings{
  const format=tool==="compress"&&file.type==="image/jpeg"?"jpeg":tool==="compress"||tool==="convert"&&file.type==="image/png"?"webp":"png";
  return {box:{x:0,y:0,w,h},size:tool==="resize"?bounded({w,h}):{w,h},fit:true,linked:true,format,quality:82};
}

// Bound the raster before allocating a decoder. Reject unknown or unusually long headers.
export async function inspect(file:File,portrait:boolean,signal:AbortSignal) {
  if (file.size>(portrait?12:20)*1024**2) throw Error();
  const v=new DataView(await file.slice(0,524288).arrayBuffer());
  let w=0,h=0;
  if(file.type==="image/png" && v.getUint32(0)===0x89504e47 && v.getUint32(4)===0x0d0a1a0a && v.getUint32(12)===0x49484452){
    w=v.getUint32(16);h=v.getUint32(20);
  } else if(file.type==="image/jpeg" && v.getUint16(0)===0xffd8){
    for(let p=2;p+9<v.byteLength && v.getUint8(p)===255;){
      const marker=v.getUint8(p+1);
      if(marker===255){p++;continue;}
      if([192,193,194].includes(marker)){h=v.getUint16(p+5);w=v.getUint16(p+7);break;}
      if(marker===218 || marker===217) break;
      p+=2+v.getUint16(p+2);
    }
  } else if(!portrait && file.type==="image/webp" && v.getUint32(0)===0x52494646 && v.getUint32(8)===0x57454250){
    const kind=v.getUint32(12);
    if(kind===0x56503858){
      if(v.getUint8(20)&2)throw Error();
      w=1+(v.getUint32(24,true)&0xffffff);h=1+(v.getUint32(27,true)&0xffffff);
    }else if(kind===0x5650384c){
      const bits=v.getUint32(21,true);
      w=1+(bits&16383);h=1+((bits>>>14)&16383);
    }else if(kind===0x56503820){
      w=v.getUint16(26,true)&16383;h=v.getUint16(28,true)&16383;
    }
  }
  if(!w || !h || w*h>40000000 || (portrait && (Math.max(w,h)>4096 || w*h>6000000 || Math.max(w,h)>4*Math.min(w,h)))) throw Error();

  signal.throwIfAborted();
  const image=new Image(),url=URL.createObjectURL(file);
  const release=()=>{image.removeAttribute("src");URL.revokeObjectURL(url)};
  signal.addEventListener("abort",release,{once:true});
  image.src=url;
  await image.decode();
  signal.throwIfAborted();
  if(image.naturalWidth*image.naturalHeight!==w*h) throw Error();
  return {file,url,image,w:image.naturalWidth,h:image.naturalHeight};
}

export async function render(source:Source,{box,size,fit,format,quality}:Settings){
  if(!validSize(size.w)||!validSize(size.h))throw Error();
  const canvas=document.createElement("canvas");
  canvas.width=size.w;canvas.height=size.h;
  try{
    const ctx=canvas.getContext("2d")!;
    if(format==="jpeg"){ctx.fillStyle="#fff";ctx.fillRect(0,0,size.w,size.h)}
    ctx.imageSmoothingQuality="high";
    const scale=(fit?Math.min:Math.max)(size.w/box.w,size.h/box.h);
    const dw=box.w*scale,dh=box.h*scale;
    ctx.drawImage(source.image,box.x,box.y,box.w,box.h,(size.w-dw)/2,(size.h-dh)/2,dw,dh);
    return await encode(canvas,format,quality);
  }finally{canvas.width=canvas.height=0}
}
