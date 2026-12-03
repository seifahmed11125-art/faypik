import assets from "../collection.json";
import type { Draft } from "../local-store";
import { Problem } from "./config";
import { database } from "./db";
import { trimmed, uuid } from "./http";
import { createProject, type Scope } from "./jobs";

export async function creativeWorkspace(scope: Scope) {
  const db = database();
  const [projects, drafts, favorites] = await Promise.all([
    db<{ id: string; name: string; archived: boolean }[]>`
      select id, name, archived_at is not null as archived from public.projects
      where workspace_id = ${scope.workspaceId} order by created_at desc limit 100
    `,
    db<{ project_id: string; data: Draft }[]>`
      select project_id,data from private.creative_drafts where workspace_id = ${scope.workspaceId}
      order by updated_at desc limit 300
    `,
    db<{ asset_id: number }[]>`select asset_id from private.creative_favorites where workspace_id = ${scope.workspaceId}`,
  ]);
  return {
    projects: projects.map((project) => ({ ...project, drafts: drafts.filter((draft) => draft.project_id === project.id).map((draft) => draft.data) })),
    favorites: favorites.map(({ asset_id }) => asset_id),
  };
}

export async function updateCreativeWorkspace(scope: Scope, body: Record<string, unknown>) {
  const db = database();
  if (body.action === "favorite") {
    const id = body.assetId;
    if (!assets.some((asset) => asset.id === id) || typeof body.saved !== "boolean") throw new Problem(400, "invalid_request");
    if (body.saved) await db`insert into private.creative_favorites(workspace_id,asset_id)
      values (${scope.workspaceId},${Number(id)}) on conflict do nothing`;
    else await db`delete from private.creative_favorites where workspace_id = ${scope.workspaceId} and asset_id = ${Number(id)}`;
    return { ok: true };
  }
  if (body.action === "project") return createProject(scope, body.name);
  const project = uuid(body.projectId);
  return db.begin(async (tx) => {
    const [record] = await tx<{ archived: boolean }[]>`
      select archived_at is not null as archived from public.projects
      where id = ${project} and workspace_id = ${scope.workspaceId} for update
    `;
    if (!record) throw new Problem(404, "project_not_found");
    if (body.action === "rename") {
      await tx`update public.projects set name = ${trimmed(body.name, 80)} where id = ${project}`;
    } else if (body.action === "archive" || body.action === "restore") {
      await tx`update public.projects set archived_at = case when ${body.action === "archive"} then now() else null end where id = ${project}`;
    } else if (body.action === "delete-draft") {
      await tx`delete from private.creative_drafts where workspace_id = ${scope.workspaceId}
        and project_id = ${project} and id = ${uuid(body.draftId)}`;
    } else if (body.action === "save-draft") {
      if (record.archived) throw new Problem(409, "project_archived");
      const id = uuid(body.draftId);
      const kind = body.kind;
      if (kind !== "Image" && kind !== "Video") throw new Problem(400, "invalid_request");
      const draft: Draft = { id, kind, model: trimmed(body.model, 100), prompt: trimmed(body.prompt, 4000), ratio: trimmed(body.ratio, 12),
        seconds: body.seconds ? trimmed(body.seconds, 5) : undefined,
        reference: body.reference ? trimmed(body.reference, 120) : undefined };
      const [existing] = await tx`select 1 from private.creative_drafts where workspace_id = ${scope.workspaceId}
        and project_id = ${project} and id = ${id}`;
      if (!existing) {
        const [{ count }] = await tx<{ count: number }[]>`select count(*)::integer as count from private.creative_drafts
          where workspace_id = ${scope.workspaceId} and project_id = ${project}`;
        if (count >= 100) throw new Problem(409, "draft_limit");
      }
      await tx`insert into private.creative_drafts (workspace_id,project_id,id,author_id,data)
        values (${scope.workspaceId},${project},${id},${scope.userId},${tx.json(draft)})
        on conflict (workspace_id,project_id,id) do update set data = excluded.data, updated_at = now()`;
    } else throw new Problem(400, "invalid_request");
    return { ok: true };
  });
}
