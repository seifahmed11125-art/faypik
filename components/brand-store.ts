"use client";

import { useCallback, useEffect, useState } from "react";
import { emptyBrandKit, parseBrandKit, type BrandKit } from "../lib/brand-kit";

import { storageKey, useBrowserScope, scopedFetch } from "./browser-scope";

export type BrandMedia = { logo?: string; references: string[]; cover: number };

function readLocal(storageKey:string) {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    const kit = parseBrandKit(data);
    if (!kit) return null;
    const raw = data.media;
    const valid = (src: unknown): src is string => typeof src === "string" && /^data:image\/(webp|png);base64,/.test(src);
    const media: BrandMedia = {
      logo: valid(raw?.logo) ? raw.logo : undefined,
      references: Array.isArray(raw?.references) ? raw.references.filter(valid).slice(0, 4) : [],
      cover: Number.isInteger(raw?.cover) && raw.cover >= 0 ? raw.cover : 0,
    };
    return { kit, media };
  } catch { return null; }
}

/**
 * Authenticated kits come only from the verified workspace. Guest media stays local.
 * The campaign generator and the studio read the same object.
 */
export function useBrandKit() {
  const scope=useBrowserScope();
  const key=storageKey(scope,"filuma-brand-v1");
  const [kit, setKit] = useState<BrandKit>(emptyBrandKit);
  const [media, setMedia] = useState<BrandMedia>({ references: [], cover: 0 });
  const [mode, setMode] = useState<"loading" | "cloud" | "local">("loading");
  const [failed,setFailed]=useState(false);
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState<string>("");

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        if(scope.owner==="guest"){
          const local=readLocal(key);
          if(local){setKit(local.kit);setMedia(local.media);}
          setMode("local");
          return;
        }
        const response=await scopedFetch(scope,"/api/brand",{signal:controller.signal});
        const result=await response.json();
        if(controller.signal.aborted || scope.signal.aborted) return;
        if(!response.ok || result.ready!==true) throw new Error();
        if(result.kit!=null){
          const parsed=parseBrandKit(result.kit);
          if(!parsed) throw new Error();
          setKit(parsed);
        }
        setMode("cloud");
      } catch {
        if(!controller.signal.aborted && !scope.signal.aborted){
          setMode("cloud");
          setFailed(true);
          setError("unavailable");
        }
      }
    })();
    return () => controller.abort();
  }, [key,scope]);

  const save = useCallback(async (next: BrandKit, visuals: BrandMedia) => {
    if(failed || mode==="loading" || scope.signal.aborted) return false;
    setError("");
    const parsed = parseBrandKit(next);
    if (!parsed) {
      setError("invalid_brand_kit");
      return false;
    }
    if (mode === "cloud") {
      try {
        const response = await scopedFetch(scope,"/api/brand", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kit: parsed }) });
        const result = await response.json().catch(() => ({}));
        if(scope.signal.aborted) return false;
        if (!response.ok) {
          setError(typeof result.error === "string" ? result.error : "unavailable");
          return false;
        }
        setKit(parsed);
        setSavedAt(new Date().toISOString());
        return true;
      } catch {
        setError("unavailable");
        return false;
      }
    }
    try {
      localStorage.setItem(key, JSON.stringify({ ...parsed, media: visuals }));
      setMedia(visuals);
      setKit(parsed);
      setSavedAt(new Date().toISOString());
      return true;
    } catch {
      setError("storage_unavailable");
      return false;
    }
  }, [mode,key,scope,failed]);

  return { kit, media, setKit, save, mode, error, savedAt };
}
