// Single-use module worker. Only public weights enter Cache Storage.
const root = "/modnet-assets/";
const hashes = {
  "model.onnx": "07c308cf0fc7e6e8b2065a12ed7fc07e1de8febb7dc7839d7b7f15dd66584df9",
  "model_quantized.onnx": "92e49898c3e05a6d7a944fc67a8cb87c4aad754ffb6ebd949528c7d1105fee3a",
};

async function weights(name) {
  const url = root + name;
  const cache = await self.caches?.open("filuma-modnet-fa2fa54").catch(() => null);
  const cached = await cache?.match(url).catch(()=>null);
  const response = cached || await fetch(url, { credentials:"omit", redirect:"error", cache:"no-store" });
  if (!response.ok) throw Error("download");
  const bytes = await response.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  if (Array.from(new Uint8Array(digest), b=>b.toString(16).padStart(2,"0")).join("") !== hashes[name]) {
    await cache?.delete(url);
    throw Error("integrity");
  }
  if (!cached) await cache?.put(url, new Response(bytes)).catch(()=>{});
  return new Uint8Array(bytes);
}

function context(w,h) {
  const ctx = new OffscreenCanvas(w,h).getContext("2d");
  if (!ctx) throw Error("canvas");
  return ctx;
}

self.onmessage = async ({ data: { file, quantized=false } }) => {
  let stage = "load";
  const start = performance.now();
  try {
    if (!["localhost","127.0.0.1","[::1]"].includes(location.hostname)) throw Error("private");
    const ort = await import(root+"ort.wasm.min.mjs");
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    ort.env.wasm.wasmPaths = new URL(root,location.origin).href;
    const bytes = await weights(quantized?"model_quantized.onnx":"model.onnx");
    stage = "prepare";
    self.postMessage({stage});
    const session = await ort.InferenceSession.create(bytes,{executionProviders:["wasm"]});
    const image = await createImageBitmap(file);
    const {width,height} = image;
    if (width>4096 || height>4096 || width*height>6000000) throw Error("size");
    const scale = Math.min(512/Math.min(width,height), 896/Math.max(width,height));
    const side = n=>Math.max(32,Math.round(n*scale/32)*32);
    const w = side(width), h = side(height), n = w*h;
    const mask = context(w,h);
    mask.drawImage(image,0,0,w,h);
    const pixels = mask.getImageData(0,0,w,h);
    const input = new Float32Array(3*n);
    for (let i=0;i<n;i++) {
      for (let c=0;c<3;c++) input[c*n+i]=pixels.data[4*i+c]/127.5-1;
    }
    stage = "infer";
    self.postMessage({stage});
    const before = performance.now();
    const {output} = await session.run({input:new ort.Tensor("float32",input,[1,3,h,w])});
    const inference = performance.now()-before;
    if (output.dims.join() !== [1,1,h,w].join()) throw Error("shape");
    stage = "export";
    self.postMessage({stage});
    for (let i=0;i<n;i++) {
      const a=output.data[i];
      if (!Number.isFinite(a)) throw Error("alpha");
      pixels.data[4*i+3] = a*255;
    }
    mask.putImageData(pixels,0,0);
    const result = context(width,height);
    result.drawImage(image,0,0);
    image.close();
    result.globalCompositeOperation = "destination-in";
    result.imageSmoothingQuality = "high";
    result.drawImage(mask.canvas,0,0,width,height);
    const png = await result.canvas.convertToBlob({type:"image/png"});
    self.postMessage({png,width,height,inference,total:performance.now()-start});
  } catch (error) {
    self.postMessage({error:error.message==="integrity"?"integrity":stage});
  } finally {
    self.close();
  }
};
