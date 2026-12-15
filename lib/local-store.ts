"use client";

import { useMemo, useSyncExternalStore } from "react";

import { storageKey, useBrowserScope } from "../components/browser-scope";

const changed = "filuma:storage";

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(changed, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(changed, notify);
  };
}

function read(key: string) {
  try {
    return localStorage.getItem(key) ?? "[]";
  } catch {
    return "[]";
  }
}

export function parseList<T>(raw: string, isItem: (item: unknown) => item is T): T[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(isItem) : [];
  } catch {
    return [];
  }
}

export function useLocalList<T>(name: string, isItem: (item: unknown) => item is T) {
  const scope=useBrowserScope();
  const key=storageKey(scope,name);
  const raw = useSyncExternalStore(subscribe, () => scope.owner==="guest" && !scope.signal.aborted ? read(key) : "[]", () => "[]");
  const items = useMemo(() => parseList(raw, isItem), [raw, isItem]);

  function update(change: (previous: T[]) => T[]) {
    try {
      if(scope.owner!=="guest" || scope.signal.aborted) return false;
      const current = parseList(read(key), isItem);
      localStorage.setItem(key, JSON.stringify(change(current)));
      window.dispatchEvent(new Event(changed));
      return true;
    } catch {
      return false;
    }
  }

  return [items, update] as const;
}

export type Draft = {
  id: string;
  kind: "Image" | "Video";
  model: string;
  prompt: string;
  ratio: string;
  seconds?: string;
  resolution?: string;
  reference?: string;
  seed?: string;
  negative?: string;
  count?: number;
};

export type Project = { id: string; name: string; drafts: Draft[] };

export function isDraft(value: unknown): value is Draft {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<Draft>;
  return typeof item.id === "string" && (item.kind === "Image" || item.kind === "Video")
    && typeof item.model === "string" && typeof item.prompt === "string" && typeof item.ratio === "string"
    && (item.seconds === undefined || typeof item.seconds === "string")
    && (item.resolution === undefined || ["480p","580p","720p"].includes(item.resolution))
    && (item.seed === undefined || typeof item.seed === "string")
    && (item.negative === undefined || typeof item.negative === "string")
    && (item.count === undefined || item.count === 1 || item.count === 3)
    && (item.reference === undefined || typeof item.reference === "string");
}

function isProject(value: unknown): value is Project {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<Project>;
  return typeof item.id === "string" && typeof item.name === "string"
    && Array.isArray(item.drafts) && item.drafts.every(isDraft);
}

export function useProjects() {
  return useLocalList("filuma-projects-v1", isProject);
}
