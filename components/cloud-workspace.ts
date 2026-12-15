"use client";

import { useCallback, useEffect, useState } from "react";
import type { Project } from "../lib/local-store";

import { scopedFetch, useBrowserScope, type BrowserScope } from "./browser-scope";
export type CloudWorkspace = { projects: (Project & { archived: boolean })[]; favorites: number[] };

async function changeWorkspace(scope:BrowserScope,body: Record<string, unknown>) {
  const response = await scopedFetch(scope,"/api/workspace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error("workspace_write_failed");
  const result=await response.json();
  scope.signal.throwIfAborted();
  return result;
}

export function useCloudWorkspace() {
  const scope=useBrowserScope();
  const local=scope.owner==="guest";
  const [data, setData] = useState<CloudWorkspace>();
  const [loading, setLoading] = useState(!local);
  const [error, setError] = useState(false);
  const reload = useCallback(async (signal?: AbortSignal) => {
    if (local) return;
    try {
      const response = await scopedFetch(scope,"/api/workspace", { signal, cache: "no-store" });
      if (signal?.aborted) return;
      const result = await response.json();
      if (signal?.aborted) return;
      if (!response.ok || result.ready!==true || !Array.isArray(result.projects) || !Array.isArray(result.favorites)) throw new Error("workspace_read_failed");
      setData(result);
      setError(false);
    } catch {
      if (!signal?.aborted) { setData(undefined); setError(true); }
    } finally { if (!signal?.aborted) setLoading(false); }
  }, [local,scope]);
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) void reload(controller.signal); });
    return () => controller.abort();
  }, [reload]);
  return { change:(body:Record<string,unknown>)=>changeWorkspace(scope,body), data, loading, error, reload };
}
