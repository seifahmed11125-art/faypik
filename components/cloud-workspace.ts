"use client";

import { useCallback, useEffect, useState } from "react";
import type { Project } from "../lib/local-store";

const review = process.env.NEXT_PUBLIC_FAYPIK_REVIEW_ONLY === "true";
export type CloudWorkspace = { projects: (Project & { archived: boolean })[]; favorites: number[] };

export async function changeWorkspace(body: Record<string, unknown>) {
  const response = await fetch("/api/workspace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error("workspace_write_failed");
  return response.json();
}

export function useCloudWorkspace() {
  const [data, setData] = useState<CloudWorkspace>();
  const [loading, setLoading] = useState(!review);
  const [error, setError] = useState(false);
  const reload = useCallback(async (signal?: AbortSignal) => {
    if (review) return;
    try {
      const response = await fetch("/api/workspace", { signal, cache: "no-store" });
      if (signal?.aborted) return;
      if (response.status === 401) { setData(undefined); setError(false); return; }
      const result = await response.json();
      if (signal?.aborted) return;
      if (!response.ok) throw new Error("workspace_read_failed");
      setData(result.ready ? result : undefined);
      setError(false);
    } catch {
      if (!signal?.aborted) { setData(undefined); setError(true); }
    } finally { if (!signal?.aborted) setLoading(false); }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) void reload(controller.signal); });
    return () => controller.abort();
  }, [reload]);
  return { data, loading, error, reload };
}
