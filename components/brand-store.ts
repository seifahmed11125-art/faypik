"use client";

import { useCallback, useEffect, useState } from "react";
import { emptyBrandKit, parseBrandKit, type BrandKit } from "../lib/brand-kit";

const storageKey = "filuma-brand-v1";

export type BrandMedia = { logo?: string; references: string[]; cover: number };

function readLocal() {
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
 * Brand kit store: cloud when the workspace API is configured, browser storage otherwise.
 * The campaign generator and the studio read the same object.
 */
export function useBrandKit() {
  const [kit, setKit] = useState<BrandKit>(emptyBrandKit);
  const [media, setMedia] = useState<BrandMedia>({ references: [], cover: 0 });
  const [mode, setMode] = useState<"loading" | "cloud" | "local">("loading");
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState<string>("");

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/brand", { signal: controller.signal, cache: "no-store" });
        const result = await response.json().catch(() => ({}));
        if (controller.signal.aborted) return;
        if (response.ok && result.ready && result.kit) {
          const parsed = parseBrandKit(result.kit);
          if (parsed) setKit(parsed);
          setMode("cloud");
          return;
        }
        if (response.ok && result.ready && !result.kit) {
          // A signed-in workspace must never inherit a guest brand kit from a shared device.
          try { localStorage.removeItem(storageKey); } catch { /* storage may be unavailable */ }
          setMode("cloud");
          return;
        }
        setMode("local");
        const local = readLocal();
        if (local) { setKit(local.kit); setMedia(local.media); }
      } catch {
        if (!controller.signal.aborted) {
          setMode("local");
          const local = readLocal();
          if (local) { setKit(local.kit); setMedia(local.media); }
        }
      }
    })();
    return () => controller.abort();
  }, []);

  const save = useCallback(async (next: BrandKit, visuals: BrandMedia) => {
    setError("");
    const parsed = parseBrandKit(next);
    if (!parsed) {
      setError("invalid_brand_kit");
      return false;
    }
    if (mode === "cloud") {
      try {
        const response = await fetch("/api/brand", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kit: parsed }) });
        const result = await response.json().catch(() => ({}));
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
      localStorage.setItem(storageKey, JSON.stringify({ ...parsed, media: visuals }));
      setMedia(visuals);
      setKit(parsed);
      setSavedAt(new Date().toISOString());
      return true;
    } catch {
      setError("storage_unavailable");
      return false;
    }
  }, [mode]);

  return { kit, media, setKit, save, mode, error, savedAt };
}
