import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";

function localUrl(value: string | undefined, protocol: string) {
  const url = new URL(value ?? "about:blank");
  expect(url.protocol).toBe(protocol);
  expect(["127.0.0.1", "localhost", "[::1]"]).toContain(url.hostname);
  return url.toString();
}

function totp(secret: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const key: number[] = [];
  let bits = 0;
  let value = 0;
  for (const symbol of secret.toUpperCase().replace(/=+$/, "")) {
    const index = alphabet.indexOf(symbol);
    expect(index).toBeGreaterThanOrEqual(0);
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      key.push((value >>> bits) & 255);
    }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac("sha1", Buffer.from(key)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

test("private identities stay behind the runtime role and the admin MFA gate", async ({ request }) => {
  test.skip(process.env.FAYPIK_TEST_SUPABASE_SECURITY !== "true", "Requires disposable Supabase with the runtime role and a local operator");
  test.setTimeout(90_000);
  localUrl(process.env.FAYPIK_TEST_URL, "http:");
  const supabaseUrl = localUrl(process.env.NEXT_PUBLIC_SUPABASE_URL, "http:");
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const operator = postgres(localUrl(process.env.FAYPIK_TEST_ADMIN_DATABASE_URL, "postgresql:"));
  const runtime = postgres(localUrl(process.env.FAYPIK_DATABASE_URL, "postgresql:"));
  const client = (key: string) => createClient(supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const guest = client(publicKey);
  const owner = client(publicKey);
  const other = client(publicKey);
  const fixtures = client(serviceKey);
  const password = crypto.randomUUID();
  const email = `staff-${crypto.randomUUID()}@example.test`;
  const otherEmail = `viewer-${crypto.randomUUID()}@example.test`;

  try {
    const versions = await operator`select version from supabase_migrations.schema_migrations order by version`;
    expect(versions.map(({ version }) => version)).toEqual([
      "20261202000000", "20261202010000", "20261203000000", "20261203010000", "20261203020000",
    ]);
    const [tables] = await operator`select count(*)::int as total,
      count(*) filter (where c.relrowsecurity)::int as secured
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname in ('public','private') and c.relkind = 'r'`;
    expect(tables).toEqual({ total: 22, secured: 22 });
    const [view] = await operator`select pg_get_userbyid(relowner) as owner, reloptions as options
      from pg_class where oid = 'private.runtime_user_identities'::regclass and relkind = 'v'`;
    expect(view).toEqual({ owner: "postgres", options: expect.arrayContaining(["security_barrier=true", "security_invoker=false"]) });
    const acl = await operator`select pg_get_userbyid(a.grantee) as grantee, a.privilege_type, a.is_grantable
      from pg_class c cross join lateral aclexplode(c.relacl) a
      where c.oid = 'private.runtime_user_identities'::regclass and a.grantee <> c.relowner`;
    expect(acl).toEqual([{ grantee: "faypik_runtime", privilege_type: "SELECT", is_grantable: false }]);
    const [role] = await operator`select rolcanlogin, rolsuper, rolcreaterole, rolcreatedb, rolreplication, rolbypassrls,
      exists(select from pg_auth_members where member = r.oid) as inherits_role,
      exists(select from pg_class where relowner = r.oid) as owns_relation
      from pg_roles r where rolname = 'faypik_runtime'`;
    expect(role).toEqual({
      rolcanlogin: false, rolsuper: false, rolcreaterole: false, rolcreatedb: false, rolreplication: false,
      rolbypassrls: false, inherits_role: false, owns_relation: false,
    });
    const [connection] = await runtime`select current_user as login, pg_has_role(current_user, 'faypik_runtime', 'USAGE') as inherits_runtime,
      rolsuper, rolcreaterole, rolcreatedb, rolreplication, rolbypassrls
      from pg_roles where rolname = current_user`;
    expect(connection.login).not.toBe("postgres");
    expect(connection).toMatchObject({
      inherits_runtime: true, rolsuper: false, rolcreaterole: false, rolcreatedb: false, rolreplication: false, rolbypassrls: false,
    });

    const { data: registered, error: registrationError } = await fixtures.auth.admin.createUser({ email, password, email_confirm: true });
    expect(registrationError).toBeNull();
    const userId = registered.user!.id;
    expect((await fixtures.auth.admin.createUser({ email: otherEmail, password, email_confirm: true })).error).toBeNull();
    expect((await owner.auth.signInWithPassword({ email, password })).error).toBeNull();
    expect((await other.auth.signInWithPassword({ email: otherEmail, password })).error).toBeNull();

    const [identity] = await runtime`select * from private.runtime_user_identities where id = ${userId}`;
    expect(identity).toEqual({ id: userId, email, email_confirmed_at: expect.any(Date) });
    await expect(runtime`select email from auth.users where id = ${userId}`).rejects.toMatchObject({ code: "42501" });
    await expect(runtime`update private.runtime_user_identities set email = ${email} where id = ${userId}`).rejects.toMatchObject({ code: "42501" });
    await expect(runtime`update public.assets set workspace_id = ${userId} where false`).rejects.toMatchObject({ code: "42501" });
    for (const requester of [guest, owner, fixtures]) {
      expect((await requester.schema("private").from("runtime_user_identities").select("email")).error).toBeTruthy();
    }
    expect((await guest.rpc("ensure_personal_workspace")).error).toBeTruthy();
    expect((await owner.schema("private").rpc("workspace_role", { target: userId })).error).toBeTruthy();
    const workspace = await owner.rpc("ensure_personal_workspace");
    expect(workspace.error).toBeNull();
    expect((await owner.rpc("ensure_personal_workspace")).data).toBe(workspace.data);
    const project = await owner.from("projects").insert({ workspace_id: workspace.data, name: "RLS boundary" }).select("id").single();
    expect(project.error).toBeNull();
    const read = await other.from("projects").select("id").eq("id", project.data!.id);
    expect(read).toMatchObject({ data: [], error: null });
    const write = await other.from("projects").update({ name: "Foreign write" }).eq("id", project.data!.id).select("id");
    expect(write).toMatchObject({ data: [], error: null });

    expect((await request.post("/api/account", { data: { action: "login", email, password } })).status()).toBe(200);
    expect((await request.get("/api/admin")).status()).toBe(404);
    await operator`insert into private.staff (user_id, role) values (${userId}, 'admin')`;
    expect((await request.get("/api/admin")).status()).toBe(403);
    const factor = await request.post("/api/account", { data: { action: "mfa-enroll" } });
    expect(factor.status()).toBe(200);
    const { factorId, secret } = await factor.json() as { factorId: string; secret: string };
    const verify = await request.post("/api/account", { data: { action: "mfa-verify", factorId, code: totp(secret) } });
    expect(verify.status()).toBe(200);
    const admin = await request.get("/api/admin");
    expect(admin.status()).toBe(200);
    const dashboard = await admin.json();
    expect(dashboard.workspaces).toContainEqual(expect.objectContaining({ id: workspace.data, email }));
  } finally {
    await Promise.all([operator.end(), runtime.end()]);
  }
});
