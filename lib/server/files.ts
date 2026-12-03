import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { Problem, required } from "./config";
import { database } from "./db";
import { entitlement } from "./entitlements";
import { trimmed } from "./http";

export const uploadLimit = 10 * 1024 * 1024;
function bucket() {
  return createClient(required("NEXT_PUBLIC_SUPABASE_URL"), required("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const timeout = AbortSignal.timeout(25_000);
      return fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout });
    } },
  }).storage.from("workspace-assets");
}

export function imageMime(bytes: Buffer) {
  if (bytes.length < 12) return null;
  if (bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return "image/png";
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if (bytes.toString("ascii",0,4) === "RIFF" && bytes.toString("ascii",8,12) === "WEBP") return "image/webp";
  return null;
}

export async function files(workspace: string) {
  return database()`select id,display_name,mime_type,byte_size::integer from public.assets
    where workspace_id = ${workspace} and upload_state = 'ready' and hidden_at is null order by created_at desc limit 100`;
}

export async function uploadFile(workspace: string, rawName: unknown, bytes: Buffer, declared: string | null) {
  const name = trimmed(rawName, 120).replace(/[\u0000-\u001f\u007f/\\]/g, "_");
  const mime = imageMime(bytes);
  if (!mime || mime !== declared || bytes.length > uploadLimit) throw new Problem(415, "unsupported_file");
  const id = randomUUID();
  const key = `${workspace}/${id}${mime === "image/jpeg" ? ".jpg" : "." + mime.split("/")[1]}`;
  await database().begin(async (tx) => {
    await tx`select 1 from public.workspaces where id = ${workspace} for update`;
    const plan = await entitlement(workspace, "live", tx);
    const [usage] = await tx<{ bytes: string }[]>`select coalesce(sum(byte_size),0)::text as bytes
      from public.assets where workspace_id = ${workspace}`;
    if (plan.paused || BigInt(usage.bytes) + BigInt(bytes.length) > BigInt(plan.storage_bytes)) throw new Problem(409, "storage_limit");
    await tx`insert into public.assets(id,workspace_id,object_key,mime_type,byte_size,display_name,upload_state)
      values (${id},${workspace},${key},${mime},${bytes.length},${name},'pending')`;
  });
  try {
    const store = bucket();
    const { error } = await store.upload(key, bytes, { contentType: mime, upsert: false, cacheControl: "0" });
    if (error) throw new Problem(503, "storage_unavailable");
    await database()`update public.assets set upload_state = 'ready' where id = ${id} and workspace_id = ${workspace}`;
    return { id, display_name: name };
  } catch (error) {
    // Keep pending metadata if the storage outcome also cannot be determined.
    const { error: removeError } = await bucket().remove([key]);
    if (!removeError) await database()`delete from public.assets where id = ${id} and workspace_id = ${workspace} and upload_state = 'pending'`;
    throw error;
  }
}

export async function fileLink(workspace: string, id: string) {
  const [row] = await database()<[{ object_key: string; display_name: string | null }]>`
    select object_key,display_name from public.assets where id = ${id} and workspace_id = ${workspace}
      and upload_state = 'ready' and hidden_at is null
  `;
  if (!row) throw new Problem(404, "output_not_found");
  const { data, error } = await bucket().createSignedUrl(row.object_key, 90, { download: row.display_name ?? true });
  if (error || !data) throw new Problem(503, "storage_unavailable");
  return data.signedUrl;
}
