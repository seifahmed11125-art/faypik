import { Problem } from "./config";
import { reportError } from "./monitoring";

export function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
}

export function problem(error: unknown) {
  if (error instanceof Problem) return json({ error: error.code }, error.status);
  reportError("request", error);
  return json({ error: "unavailable" }, 503);
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const app = process.env.FAYPIK_APP_ORIGIN;
  if (request.headers.get("sec-fetch-site") === "cross-site" || (origin && origin !== new URL(app ?? request.url).origin)) {
    throw new Problem(403, "origin_rejected");
  }
}

export async function readBytes(request: Request, max: number) {
  const reader = request.body?.getReader();
  if (!reader || Number(request.headers.get("content-length")) > max) throw new Problem(413, "invalid_request");
  const chunks: Buffer[] = [];
  let size = 0;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.length;
    if (size > max) {
      await reader.cancel();
      throw new Problem(413, "invalid_request");
    }
    chunks.push(Buffer.from(chunk.value));
  }
  return Buffer.concat(chunks, size);
}

export async function readObject(request: Request, callback = false): Promise<Record<string, unknown>> {
  if (!callback) sameOrigin(request);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") throw new Problem(415, "invalid_request");
  const body = await readBytes(request, callback ? 128 * 1024 : 8192);
  let value: unknown;
  try { value = JSON.parse(body.toString("utf8")); } catch { throw new Problem(400, "invalid_request"); }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Problem(400, "invalid_request");
  return value as Record<string, unknown>;
}

export function uuid(value: unknown): string {
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new Problem(400, "invalid_request");
  }
  return value.toLowerCase();
}

export function trimmed(value: unknown, maxLength: number) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength || value.includes("\0")) {
    throw new Problem(400, "invalid_request");
  }
  return value.trim();
}
