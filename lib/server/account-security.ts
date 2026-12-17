import type { SupabaseClient } from "@supabase/supabase-js";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { domainToASCII } from "node:url";
import { isIP } from "node:net";
import domains from "./disposable-domains.json";
import { Problem, required } from "./config";
import { database } from "./db";
import { limit } from "./limits";

// CC0 snapshot and refresh instructions in HANDOVER.md. Never send a mailbox to a lookup service.
const blocked = new Set(domains);
export function emailAddress(raw: unknown, registration=false) {
  if (typeof raw !== "string" || raw.length > 254) throw new Problem(400,"invalid_request");
  const [local, host, extra] = raw.trim().split("@");
  if (extra !== undefined || !host || !/^[^\s\x00-\x1f\x7f/\\?#:%\[\]]+$/u.test(host)
    || !/^[a-z0-9!#$%&'*+/=?^_`{|}~.-]{1,64}$/i.test(local) || /^\.|\.$|\.\./.test(local))
    throw new Problem(400,"invalid_request");
  const domain=domainToASCII(host).toLowerCase();
  const parts=domain.split(".");
  if (parts.length<2 || parts.some(part=>!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))
    || /^\d+$/.test(parts.at(-1)!) || domain.length+local.length+1>254) throw new Problem(400,"invalid_request");
  if (registration && parts.some((_,i)=>blocked.has(parts.slice(i).join(".")))) throw new Problem(403,"signup_unavailable");
  return local+"@"+domain;
}

// Abuse correlation only. Preserve the login address and all other providers' alias rules.
export function mailbox(email:string) {
  const [local,domain]=email.toLowerCase().split("@");
  return domain==="gmail.com" || domain==="googlemail.com"
    ? local.split("+")[0].replaceAll(".","")+"@gmail.com" : local+"@"+domain;
}

export function fingerprint(kind:string, value:string) {
  const key=required("FAYPIK_RISK_HMAC_KEY");
  if (Buffer.byteLength(key)<32) throw new Problem(503,"configuration_required");
  return createHmac("sha256",key).update(kind+":"+value).digest("hex");
}

export function captchaToken(value:unknown) {
  // Supabase Auth performs Siteverify. A second verification would consume the same token twice.
  if (!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || process.env.FAYPIK_SUPABASE_CAPTCHA_VERIFIED!=="true")
    throw new Problem(503,"configuration_required");
  if (typeof value!=="string" || !/^[\x21-\x7e]{1,2048}$/.test(value)) throw new Problem(400,"captcha_required");
  return value;
}

export async function authLimits(action:string,email:string) {
  await limit("auth-global:"+action,"global",action==="login"?240:80,60);
  await limit("auth:"+action,fingerprint("email",mailbox(email)),action==="login"?15:5,900);
}

export async function verificationLimits(token:string) {
  await limit("verify-global","global",120,60);
  await limit("verify-token",token,5,900);
}

export async function signupPermit(email:string,request:Request,device?:string) {
  const db=database();
  const [gate]=await db`select signup_open from private.launch_gates where singleton`;
  if (process.env.FAYPIK_SIGNUPS_CLOSED!=="false" || gate?.signup_open!==true) throw new Problem(403,"signup_unavailable");
  // Only trust the edge header on an origin restricted to that proxy. Shared signals
  // trigger review telemetry only; neither signal participates in an eligibility decision.
  const ip=process.env.FAYPIK_TRUST_CF_EDGE==="true"?request.headers.get("cf-connecting-ip"):null;
  const signals=[ip && isIP(ip) ? fingerprint("network",ip):null,
    device && /^[a-f0-9]{32}$/.test(device)?fingerprint("device",device):null];
  for (const signal of signals) if (signal) {
    const hits=await limit("registration-signal",signal,1000000,900);
    if (hits>=6) await db`insert into private.audit_events(action,resource_id)
      values ('registration_velocity_review',${fingerprint("review",mailbox(email))})`;
  }
  const ticket=randomBytes(32).toString("hex");
  const digest=createHash("sha256").update(email.toLowerCase()+":"+ticket).digest("hex");
  await db`delete from private.signup_permits where expires_at<=now()`;
  await db`insert into private.signup_permits(digest) values (${digest})`;
  return ticket;
}

export async function verifiedLogin(client:SupabaseClient,email:string,password:string,token:unknown) {
  const {data,error}=await client.auth.signInWithPassword({email,password,options:{captchaToken:captchaToken(token)}});
  if (error || !data.session || !data.user?.email_confirmed_at) throw new Problem(401,"credentials_invalid");
  return data.user.id;
}
