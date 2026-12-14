import { plan as cataloguePlan } from "../pricing";
import { credit, entitlement } from "./entitlements";
import { database } from "./db";
import { Problem } from "./config";
import { emailAddress, fingerprint, mailbox } from "./account-security";
import { limit } from "./limits";
import type { Scope } from "./jobs";

export async function claimWelcome(scope: Scope) {
  await limit("welcome",scope.userId,5,900);
  await limit("welcome-global","global",60,60);
  const db=database();
  const granted=await db.begin(async tx=>{
    // Serialize across all accounts, including simultaneous claims for the last credits.
    await tx`select pg_advisory_xact_lock(9928542)`;
    const [gate]=await tx`select promo_global_cap,promo_user_cap from private.launch_gates where singleton`;
    if (!gate?.promo_global_cap || !gate.promo_user_cap) return false;
    const [legacy]=await tx`select 1 from private.generation_ledger where mode='live' and grant_reference like 'welcome:%' and grant_reference not like 'welcome:v2:%' limit 1`;
    if (legacy) return false;
    const [owner]=await tx`
      select u.email,a.subject_key,a.mailbox_key,a.step_up,a.phone_verified_at
      from public.workspaces w join private.runtime_user_identities u on u.id=w.owner_id
      join private.promo_approvals a on a.user_id=u.id
      where w.id=${scope.workspaceId} and w.kind='personal' and u.id=${scope.userId}
        and u.email_confirmed_at is not null and a.expires_at>now()
      for update of w`;
    if (!owner || (owner.step_up && (process.env.FAYPIK_PHONE_REVIEW!=="true" || !owner.phone_verified_at))) return false;
    const key=fingerprint("email",mailbox(emailAddress(owner.email,true)));
    if (key!==owner.mailbox_key) return false;
    const plan=await entitlement(scope.workspaceId,"live",tx);
    const amount=plan.monthly_free_credits;
    if (plan.paused || plan.id!=="free" || amount!==cataloguePlan("free").welcomeCredits || amount<=0 || amount>gate.promo_user_cap) return false;
    const [{total}]=await tx`select coalesce(sum(credits),0)::text as total from private.promo_claims`;
    if (BigInt(total)+BigInt(amount)>BigInt(gate.promo_global_cap)) return false;
    const [claim]=await tx`
      insert into private.promo_claims(subject_key,mailbox_key,user_key,workspace_key,credits)
      values (${owner.subject_key},${key},${fingerprint("user",scope.userId)},${fingerprint("workspace",scope.workspaceId)},${amount})
      on conflict do nothing returning credits`;
    if (!claim) return false;
    const issued=await credit(tx,scope.workspaceId,"live",amount,`welcome:v2:${scope.workspaceId}`);
    if (!issued) throw new Problem(409,"promotion_unavailable");
    await tx`insert into private.audit_events(actor_id,workspace_id,action)
      values (${scope.userId},${scope.workspaceId},'welcome_granted')`;
    return true;
  });
  if (!granted) {
    await db`insert into private.audit_events(actor_id,action) values (${scope.userId},'welcome_not_eligible')`;
    throw new Problem(403,"promotion_unavailable");
  }
}
