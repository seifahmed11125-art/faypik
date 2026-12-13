"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { billingTermsVersion, money, type Offer, type Tier } from "../lib/commerce";
import { creditPacks, plans, type PlanId } from "../lib/pricing";
import { models, type ModelId } from "../lib/generation";
import { href, pick, type Locale } from "../lib/routes";
import { PageHeading } from "./shell";

const review = process.env.NEXT_PUBLIC_FAYPIK_REVIEW_ONLY === "true";
const planNames = plans.reduce((names, item) => {
  names[item.id] = item.name;
  return names;
}, {} as Record<PlanId, readonly [string, string]>);
const issueLabels: Record<string, readonly [string,string]> = {
  sign_in_required: ["Sign in to open your workspace.", "سجّل الدخول لفتح مساحة العمل."],
  configuration_required: ["This service is awaiting configuration.", "الخدمة في انتظار الإعداد."],
  checkout_disabled: ["Checkout is currently closed.", "الدفع مغلق حاليًا."],
  subscription_exists: ["A subscription or checkout is already open for this workspace.", "عندك اشتراك أو طلب دفع مفتوح."],
  close_billing_first: ["Cancel renewal and resolve open checkouts before requesting deletion.", "أوقف التجديد وسوّي طلبات الدفع المفتوحة قبل طلب الحذف."],
  file_in_use: ["A generation request is using this reference.", "فيه طلب توليد بيستخدم الصورة المرجعية دي."],
  credentials_invalid: ["Check your credentials and confirm your email.", "راجع بيانات الدخول وأكّد بريدك."],
  invalid_request: ["Check the form and try again.", "راجع البيانات وجرّب تاني."],
  rate_limited: ["Too many requests. Try again later.", "طلبات كثيرة. جرّب لاحقًا."],
  mfa_required: ["Verify your authenticator in Account to continue.", "أكّد تطبيق المصادقة من صفحة الحساب."],
  admin_mfa_required: ["Verify your authenticator in Account to open the dashboard.", "أكّد تطبيق المصادقة من صفحة الحساب."],
  admin_unavailable: ["This dashboard requires a staff account.", "لوحة الإدارة لحسابات الفريق المصرح لها."],
  unsupported_file: ["Upload a JPEG, PNG or WebP image under 10 MB.", "ارفع صورة JPEG أو PNG أو WebP أقل من ١٠ ميجابايت."],
  storage_limit: ["Your workspace storage limit was reached.", "وصلت للحد المسموح لتخزين مساحة العمل."],
  workspace_paused: ["This workspace is on hold. Contact support for help.", "مساحة العمل موقوفة مؤقتًا. تواصل مع الدعم."],
  payment_requires_reconciliation: ["Payment is awaiting verification. Check your billing history later.", "الدفع في انتظار التحقق. راجع سجل الفوترة لاحقًا."],
  mfa_failed: ["The verification could not be completed. Check the code.", "تعذر التحقق. راجع الرمز."],
};

function issueText(locale: Locale, code: string) {
  const [en, ar] = issueLabels[code] ?? ["Something went wrong. Please try again.", "حصل خطأ. جرّب مرة تانية."];
  return pick(locale, en, ar);
}

async function call<T>(path: string, body?: Record<string, unknown>): Promise<T> {
  const response = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "unavailable");
  return data as T;
}

function useRemote<T>(path: string) {
  const [data, setData] = useState<T>();
  const [issue, setIssue] = useState("");
  const [loading, setLoading] = useState(!review);
  const load = useCallback(async (signal?: AbortSignal) => {
    if (review) return;
    try {
      const value = await call<T>(path);
      if (!signal?.aborted) { setData(value); setIssue(""); }
    } catch (error) { if (!signal?.aborted) { setData(undefined); setIssue((error as Error).message); } }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [path]);
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) void load(controller.signal); });
    return () => controller.abort();
  }, [load]);
  return { data, issue, loading, reload: load };
}

function useMutation() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function act(work: () => Promise<void>) {
    setBusy(true); setError(""); setMessage("");
    try { await work(); }
    catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  return { busy, error, message, setMessage, act };
}

function Feedback({ locale, error, message, loading }: { locale: Locale; error?: string; message?: string; loading?: boolean }) {
  return <>{error && <p className="notice" role="alert">{issueText(locale, error)}</p>}
    {message && <p className="notice" role="status">{message}</p>}
    {loading && <p role="status">{pick(locale, "Loading…", "جاري التحميل…")}</p>}
  </>;
}

function Plan({ locale, plan }: { locale: Locale; plan: Tier }) {
  const [en, ar] = planNames[plan];
  return <>{pick(locale, en, ar)}</>;
}

export function Pricing({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const catalog = useRemote<{ environment: "test" | "live" | null; offers: Offer[] }>("/api/billing?catalogue=1");
  // USD is the base price. EGP is an independent regional target, not an FX conversion.
  const [currency, setCurrency] = useState<"EGP" | "USD">("USD");
  const options = catalog.data?.offers.filter((offer) => offer.currency === currency) ?? [];
  const amount = (usd: number, egp: number) => money((currency === "USD" ? usd : egp) * 100, currency, locale);
  const checkoutOpen = Boolean(catalog.data?.environment);
  return <>
    <PageHeading title={t("Plans & credits", "الباقات والأرصدة")}
      description={t("One credit is $0.01 of listed value. Every model shows its credit price before it runs, so the bill is never a surprise.", "الرصيد الواحد = ٠٫٠١ دولار من القيمة المعلنة. كل موديل يعرض سعره بالرصيد قبل التشغيل، فالفاتورة مش هتكون مفاجأة.")} />
    {catalog.data?.environment === "test" && <p className="notice">{t("Payment test mode", "وضع اختبار الدفع")}</p>}
    {!checkoutOpen && !catalog.loading && <p className="notice">{t("Launch pricing preview. Checkout opens after the merchant account is approved; nothing is charged today.", "معاينة أسعار الإطلاق. الدفع يفتح بعد اعتماد حساب التاجر، ومفيش أي مبلغ بيتحصّل دلوقتي.")}</p>}
    <Feedback locale={locale} error={catalog.issue} loading={catalog.loading} />
    <div className="filters" aria-label={t("Currency", "العملة")}>
      {(["USD", "EGP"] as const).map((code) => <button key={code} type="button" aria-pressed={currency === code} onClick={() => setCurrency(code)}>{code}</button>)}
    </div>
    <div className="card-grid pricing-grid">
      {plans.map((plan) => {
        const offer = options.find((item) => item.plan === plan.id && item.kind === "subscription");
        const price = plan.id === "free" ? amount(0, 0) : amount(plan.usd, plan.egp);
        const imageEstimate = Math.floor(plan.credits / 5);
        const clipEstimate = Math.floor(plan.credits / 50);
        return <article className={`panel plan ${plan.id === "creator" ? "plan-featured" : ""}`} key={plan.id}>
          <h2><Plan locale={locale} plan={plan.id} /></h2>
          <div className="price"><strong>{price}</strong>{plan.usd > 0 && <small>{t("per month", "شهريًا")}</small>}</div>
          <p>{pick(locale, plan.audience[0], plan.audience[1])}</p>
          <ul className="plan-points">
            <li>{plan.id === "free"
              ? t(`${plan.welcomeCredits} welcome credits, one time`, `${plan.welcomeCredits} رصيد ترحيبي لمرة واحدة`)
              : t(`${plan.credits.toLocaleString("en-US")} credits every month`, `${plan.credits.toLocaleString("en-US")} رصيد شهريًا`)}</li>
            {plan.credits > 0 && <li>{t(`≈ ${imageEstimate.toLocaleString("en-US")} images or ${clipEstimate} × 5s clips`, `≈ ${imageEstimate.toLocaleString("en-US")} صورة أو ${clipEstimate} مقطع ٥ ثوانٍ`)}</li>}
            <li>{t(`${plan.parallel} parallel request${plan.parallel > 1 ? "s" : ""} · ${plan.dailyJobs} requests/day`, `${plan.parallel} طلب متزامن · ${plan.dailyJobs} طلب يوميًا`)}</li>
            <li>{t(`Up to ${plan.maxImage === "1024" ? "1K" : plan.maxImage === "2048" ? "2K" : "4K"} images`, `حتى ${plan.maxImage === "1024" ? "1K" : plan.maxImage === "2048" ? "2K" : "4K"} للصور`)}{plan.videoAudio ? t(" · video with audio", " · فيديو بصوت") : ""}</li>
            <li>{plan.commercial ? t("Commercial licence", "ترخيص تجاري") : t("Personal use only", "استخدام شخصي فقط")}{plan.watermark ? t(" · watermark", " · علامة مائية") : ""}{plan.priority ? t(" · priority queue", " · أولوية في الطابور") : ""}</li>
          </ul>
          <div className="card-actions">{offer
            ? <Link className="button primary" href={href(locale, "billing", { offer: offer.id })}>{t("Subscribe", "اشترك")}</Link>
            : plan.id === "free"
              ? <Link className="button secondary" href={href(locale, "account")}>{t("Start free", "ابدأ مجانًا")}</Link>
              : <Link className="button secondary" href={href(locale, "account")}>{t("Request early access", "اطلب وصولًا مبكرًا")}</Link>}</div>
        </article>;
      })}
    </div>
    <p className="fine-print">{t("Credits never expire while a paid plan is active. Unused subscription credits carry over for one billing period. Model prices are published per generation and re-verified weekly against provider invoices.", "الأرصدة لا تنتهي أثناء سريان باقة مدفوعة، ورصيد الباقات غير المستخدم يُرحّل لفترة فوترة واحدة. أسعار الموديلات معلنة لكل تشغيل وتُراجع أسبوعيًا مقابل فواتير المزود.")}</p>
    <section className="section">
      <h2>{t("Credit packs", "باقات الرصيد")}</h2>
      <p>{t("Add credits any time without changing your plan.", "أضف أرصدة في أي وقت بدون تغيير باقتك.")}</p>
      <div className="card-grid">{creditPacks.map((pack) => <article className="panel" key={pack.credits}>
        <h2>{pick(locale, pack.name[0], pack.name[1])}</h2>
        <div className="price"><strong>{amount(pack.usd, pack.egp)}</strong></div>
        <p>{t(`≈ ${Math.floor(pack.credits / 5).toLocaleString("en-US")} standard images or ${Math.floor(pack.credits / 50)} × 5s clips`, `≈ ${Math.floor(pack.credits / 5).toLocaleString("en-US")} صورة أو ${Math.floor(pack.credits / 50)} مقطع ٥ ثوانٍ`)}</p>
        <div className="card-actions"><Link className="button secondary" href={href(locale, "account")}>{checkoutOpen ? t("Buy credits", "اشترِ رصيدًا") : t("Available at launch", "متاح عند الإطلاق")}</Link></div>
      </article>)}</div>
    </section>
  </>;
}

type AccountData = { ready: boolean; email?: string; name?: string; level?: string; factorId?: string | null };
export function Account({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const query = useSearchParams();
  const account = useRemote<AccountData>("/api/account");
  const change = useMutation();
  const [mfa, setMfa] = useState<{ factorId: string; secret: string }>();
  const recovery = query.get("recovery") === "ok";
  const returning = query.get("next");
  const billingReturn = returning && /^[0-9a-f-]{36}$/i.test(returning) ? href(locale, "billing", { offer: returning }) : undefined;

  function sign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const action = button?.value ?? "login";
    void change.act(async () => {
      await call("/api/account", { action, email: form.get("email"), password: form.get("password") });
      if (action === "login") {
        if (billingReturn) window.location.assign(billingReturn);
        else await account.reload();
      } else change.setMessage(t("Check your email for the next step.", "راجع بريدك للخطوة التالية."));
    });
  }

  function submit(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void change.act(async () => {
      await call("/api/account", { action, ...Object.fromEntries(data) });
      if (action === "mfa-verify") setMfa(undefined);
      if (action === "password") change.setMessage(t("Password updated. Sign in again.", "كلمة المرور اتحدثت. سجّل الدخول مرة تانية."));
      await account.reload();
    });
  }

  return <>
    <PageHeading title={t("Account", "الحساب")} description={t("Sign in and manage your profile and security.", "سجّل الدخول وأدر ملفك وأمان حسابك.")} />
    <Feedback locale={locale} error={change.error || (account.issue === "sign_in_required" ? "" : account.issue)} message={change.message} loading={account.loading} />
    {review || account.data?.ready === false ? <p className="notice">{t("Account access is available in a configured environment.", "الحسابات متاحة في بيئة متصلة بالخدمة.")}</p> : null}
    {account.issue === "sign_in_required" && <form className="panel form-stack account-form" onSubmit={sign}>
      <label>{t("Email", "البريد الإلكتروني")}<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
      <label>{t("Password", "كلمة المرور")}<input name="password" type="password" minLength={8} autoComplete="current-password" /></label>
      <div className="card-actions">
        <button className="button primary" value="login" disabled={change.busy}>{t("Sign in", "دخول")}</button>
        <button className="button secondary" value="signup" disabled={change.busy}>{t("Create account", "أنشئ حسابًا")}</button>
        <button className="button secondary" value="recovery" disabled={change.busy}>{t("Reset password", "استرجاع كلمة المرور")}</button>
      </div>
    </form>}
    {account.data?.email && <>
      <div className="toolbar"><strong>{account.data.email}</strong>
        <button className="button secondary" type="button" disabled={change.busy} onClick={() => void change.act(async () => {
          await call("/api/account", { action: "logout" }); await account.reload();
        })}>{t("Sign out", "خروج")}</button></div>
      <div className="card-grid">
        <form className="panel form-stack" onSubmit={(event) => submit(event, "profile")}>
          <h2>{t("Profile", "الملف الشخصي")}</h2><label>{t("Display name", "اسم العرض")}<input name="name" defaultValue={account.data.name} maxLength={80} required /></label>
          <button className="button secondary" disabled={change.busy}>{t("Save profile", "احفظ الملف")}</button>
        </form>
        <form className="panel form-stack" onSubmit={(event) => submit(event, "password")}>
          <h2>{t("Change password", "تغيير كلمة المرور")}</h2>
          {!recovery && <label>{t("Current password", "كلمة المرور الحالية")}<input name="currentPassword" type="password" autoComplete="current-password" required /></label>}
          <label>{t("New password", "كلمة المرور الجديدة")}<input name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
          <button className="button secondary" disabled={change.busy}>{t("Update password", "حدّث كلمة المرور")}</button>
        </form>
        <section className="panel form-stack">
          <h2>{t("Authenticator", "تطبيق المصادقة")}</h2>
          {account.data.level === "aal2" ? <p>{t("Two-factor verification is active.", "التحقق الثنائي فعال.")}</p>
            : mfa || account.data.factorId ? <form className="form-stack" onSubmit={(event) => submit(event, "mfa-verify")}>
              {mfa && <p>{t("Add this key to your authenticator app.", "ضيف المفتاح ده لتطبيق المصادقة.")} <code className="wrap-code">{mfa.secret}</code></p>}
              <input type="hidden" name="factorId" value={mfa?.factorId ?? account.data.factorId ?? ""} />
              <label>{t("Verification code", "رمز التحقق")}<input name="code" inputMode="numeric" pattern="[0-9]{6}" required /></label>
              <button className="button secondary" disabled={change.busy}>{t("Verify", "تحقق")}</button>
            </form> : <button className="button secondary" disabled={change.busy} onClick={() => void change.act(async () => {
              setMfa(await call("/api/account", { action: "mfa-enroll" }));
            })}>{t("Set up two-factor verification", "فعّل التحقق الثنائي")}</button>}
        </section>
      </div>
      <AccountPrivacy key={account.data.email} locale={locale} />
    </>}
  </>;
}

function AccountPrivacy({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const change = useMutation();
  const [requested, setRequested] = useState<string | null>();
  const [showRequest, setShowRequest] = useState(false);
  const load = useCallback(async (signal: AbortSignal) => {
    try {
      const value = await call<{ requestedAt: string | null }>("/api/account", { action: "privacy-status" });
      if (!signal.aborted) setRequested(value.requestedAt);
    } catch { /* Account features remain available when privacy data requires MFA. */ }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) void load(controller.signal); });
    return () => controller.abort();
  }, [load]);
  return <section className="panel section form-stack">
    <h2>{t("Your data", "بياناتك")}</h2>
    <Feedback locale={locale} error={change.error} message={change.message} />
    <p>{t("Export your account data as JSON. Download media from Files and generation history.",
      "نزّل بيانات حسابك بصيغة JSON. الصور والفيديوهات تقدر تنزّلها من الملفات وسجل التوليد.")}</p>
    <div className="card-actions">
      <button type="button" className="button secondary" disabled={change.busy} onClick={() => void change.act(async () => {
        const response = await fetch("/api/account/export", { method: "POST" });
        if (!response.ok) throw new Error((await response.json()).error);
        const url = URL.createObjectURL(await response.blob());
        const link = document.createElement("a");
        link.href = url; link.download = "filuma-account.json";
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      })}>{t("Export account data", "نزّل بيانات الحساب")}</button>
      <button type="button" className="button secondary" onClick={() => setShowRequest(!showRequest)}>
        {requested ? t("Withdraw deletion request", "اسحب طلب الحذف") : t("Request account deletion", "اطلب حذف الحساب")}
      </button>
    </div>
    {requested && <p role="status">{t("Deletion requested. The support team will review it.", "طلب الحذف اتسجل. فريق الدعم هيراجعه.")}</p>}
    {showRequest && <form className="form-stack" onSubmit={(event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      void change.act(async () => {
        const result = await call<{ requestedAt: string | null }>("/api/account", {
          ...Object.fromEntries(data), action: requested ? "withdraw-deletion" : "request-deletion",
        });
        setRequested(result.requestedAt);
        form.reset();
        setShowRequest(false);
      });
    }}>
      <p>{t("New generation and checkout pause while an account deletion request is pending. Billing records may need to be retained.",
        "التوليد الجديد والدفع بيتوقفوا لحد ما طلب الحذف يتراجع. بعض سجلات الفوترة ممكن نحتاج نحتفظ بيها.")}</p>
      <label>{t("Current password", "كلمة المرور الحالية")}<input name="password" type="password" autoComplete="current-password" required /></label>
      <label>{t("Type DELETE to confirm", "اكتب DELETE للتأكيد")}<input name="confirmation" pattern="DELETE" required /></label>
      <button className="button primary" disabled={change.busy}>{t("Confirm request", "أكّد الطلب")}</button>
    </form>}
  </section>;
}

type Billing = { ready: boolean; environment: "test" | "live" | null; plan?: { id: Tier };
  balance: { available: number; reserved: number };
  subscriptions: { id: string; plan_id: Tier; state: string; paid_through: string; cancel_requested_at: string | null }[];
  transactions: { amount_minor: number; currency: Offer["currency"]; status: string; occurred_at: string }[];
  orders: { id: string; status: string; created_at: string }[] };

export function Billing({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const query = useSearchParams();
  const selected = query.get("offer");
  const data = useRemote<Billing>("/api/billing");
  const catalog = useRemote<{ offers: Offer[] }>("/api/billing?catalogue=1");
  const change = useMutation();
  const offer = catalog.data?.offers.find(({ id }) => id === selected);
  const checkoutOpen = Boolean(data.data?.environment);
  const [confirm, setConfirm] = useState<string>();
  const date = (value: string) => new Date(value).toLocaleDateString(locale);

  function checkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!offer) return;
    const form = new FormData(event.currentTarget);
    void change.act(async () => {
      const { url } = await call<{ url: string }>("/api/billing", { action: "checkout", offerId: offer.id, locale,
        ...Object.fromEntries(form) });
      if (new URL(url).origin !== "https://accept.paymob.com") throw new Error("unavailable");
      window.location.assign(url);
    });
  }

  return <>
    <PageHeading title={t("Billing", "الفوترة")} description={t("Review your plan, credits, and payment history.", "راجع الباقة والأرصدة وسجل المدفوعات.")} />
    <Feedback locale={locale} loading={data.loading} error={change.error || (data.issue === "sign_in_required" ? "" : data.issue)} message={change.message} />
    {(review || data.data?.ready === false) && <p className="notice">{t("Billing access is available in a configured environment.", "الفوترة متاحة في بيئة متصلة بالخدمة.")}</p>}
    {data.issue === "sign_in_required" && <Link className="button primary" href={href(locale, "account", selected ? { next: selected } : undefined)}>{t("Sign in to continue", "سجّل الدخول للمتابعة")}</Link>}
    {data.data?.ready && <>
      {data.data.environment === "test" && <p className="notice">{t("Payment test mode", "وضع اختبار الدفع")}</p>}
      <div className="toolbar"><p><strong><Plan locale={locale} plan={data.data.plan?.id ?? "free"} /></strong> · {data.data.balance.available} {t("available credits", "رصيد متاح")}</p>
        <Link className="button secondary" href={href(locale, "pricing")}>{t("View offers", "عرض الباقات")}</Link></div>
      {offer && data.data.environment && <form className="panel form-stack account-form" onSubmit={checkout}>
        <h2>{offer.name} · {money(offer.amount, offer.currency, locale)}</h2>
        {offer.days && <p>{t("Renews every", "يتجدد كل")} {offer.days} {t("days until canceled.", "يوم حتى الإلغاء.")}</p>}
        <div className="form-row">
          <label>{t("First name", "الاسم الأول")}<input name="firstName" autoComplete="given-name" maxLength={60} required /></label>
          <label>{t("Last name", "اسم العائلة")}<input name="lastName" autoComplete="family-name" maxLength={60} required /></label>
        </div>
        <label>{t("Phone with country code", "رقم الهاتف بمفتاح الدولة")}<input name="phone" type="tel" placeholder="+201…" autoComplete="tel" required /></label>
        <label>{t("Two-letter billing country", "رمز بلد الفوترة بحرفين")}<input name="country" maxLength={2} defaultValue={offer.currency === "EGP" ? "EG" : "US"} autoComplete="country" required /></label>
        <label className="check-label"><input type="checkbox" name="consent" value={billingTermsVersion} required />
          <span>{t("I accept the", "أوافق على")} <Link className="inline-link" href={href(locale, "terms")}>{t("Terms", "الشروط")}</Link> {t("and", "و")} <Link className="inline-link" href={href(locale, "refunds")}>{t("Refund Policy", "سياسة الاسترداد")}</Link>.</span>
        </label>
        <button className="button primary" disabled={change.busy}>{t("Continue to Paymob", "تابع إلى Paymob")}</button>
      </form>}
      <section className="section"><h2>{t("Subscriptions", "الاشتراكات")}</h2>
        {data.data.subscriptions.length === 0 && <p className="empty">{t("No subscriptions yet.", "مفيش اشتراكات لسه.")}</p>}
        <ul className="generation-jobs">{data.data.subscriptions.map((sub) => <li className="panel generation-job" key={sub.id}>
          <div><strong><Plan locale={locale} plan={sub.plan_id} /></strong><p>{sub.state} · {t("Paid through", "مدفوع حتى")} {date(sub.paid_through)}</p></div>
          {sub.state === "active" && checkoutOpen && (confirm === sub.id
            ? <div className="card-actions">
              <button className="button secondary" onClick={() => setConfirm(undefined)}>{t("Keep subscription", "احتفظ بالاشتراك")}</button>
              <button className="button primary" disabled={change.busy} onClick={() => void change.act(async () => {
                await call("/api/billing", { action: "cancel", id: sub.id }); setConfirm(undefined); await data.reload();
              })}>{t("Confirm cancellation", "أكّد الإلغاء")}</button></div>
            : <button className="button secondary" onClick={() => setConfirm(sub.id)}>{t("Stop renewal", "أوقف التجديد")}</button>)}
        </li>)}</ul>
      </section>
      <section className="section"><h2>{t("Payment history", "سجل الدفع")}</h2>
        {data.data.transactions.length === 0 && <p className="empty">{t("Verified payments will appear here.", "المدفوعات المؤكدة هتظهر هنا.")}</p>}
        <ul className="generation-jobs">{data.data.transactions.map((item, index) => <li className="panel generation-job" key={index}>
          <strong>{money(item.amount_minor, item.currency, locale)}</strong><span>{item.status} · {date(item.occurred_at)}</span>
        </li>)}</ul>
        {data.data.orders.some((order) => ["creating","open","review"].includes(order.status)) && <p className="notice">{t("Some orders are awaiting confirmation. Refresh to check again.", "بعض الطلبات في انتظار التأكيد. حدّث الصفحة للمراجعة.")}</p>}
      </section>
    </>}
  </>;
}

export function Files({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const data = useRemote<{ ready: boolean; files: { id: string; display_name: string; mime_type: string; byte_size: number; upload_state: string }[] }>("/api/files");
  const change = useMutation();
  const [deleteId, setDeleteId] = useState<string>();
  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("file");
    if (!(file instanceof File) || !file.size) return;
    void change.act(async () => {
      const result = await fetch("/api/files?" + new URLSearchParams({ name: file.name }), { method: "POST", body: file, headers: { "Content-Type": file.type } });
      if (!result.ok) throw new Error((await result.json()).error);
      form.reset();
      await data.reload();
    });
  }
  return <>
    <PageHeading title={t("Private files", "الملفات الخاصة")} description={t("Upload reference images and download your own workspace files.", "ارفع الصور المرجعية ونزّل ملفات مساحة عملك.")} />
    <Feedback locale={locale} loading={data.loading} error={change.error || (data.issue === "sign_in_required" ? "" : data.issue)} />
    {(review || data.data?.ready === false) && <p className="notice">{t("Private uploads require a configured workspace.", "الرفع الخاص يحتاج مساحة عمل متصلة بالخدمة.")}</p>}
    {data.issue === "sign_in_required" && <Link className="button primary" href={href(locale, "account")}>{t("Sign in", "سجّل الدخول")}</Link>}
    {data.data?.ready && <>
      <form className="panel project-form" onSubmit={upload}>
        <label>{t("Reference image", "الصورة المرجعية")}<input name="file" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
        <button className="button primary" disabled={change.busy}>{t("Upload image", "ارفع الصورة")}</button>
      </form>
      {data.data.files.length === 0 && <p className="empty">{t("No files uploaded yet.", "مفيش ملفات مرفوعة لسه.")}</p>}
      <ul className="generation-jobs">{data.data.files.map((file) => <li key={file.id} className="panel generation-job"><div><strong dir="auto">{file.display_name}</strong>
        <p>{Math.ceil(file.byte_size / 1024)} KB · {file.mime_type}</p></div>
        <div className="card-actions">
          {file.upload_state === "ready" && <a className="button secondary" href={`/api/files/${file.id}`}>{t("Download", "نزّل")}</a>}
          <button type="button" className="button secondary" disabled={change.busy} onClick={() => {
            if (deleteId !== file.id && file.upload_state === "ready") { setDeleteId(file.id); return; }
            void change.act(async () => {
              const response = await fetch(`/api/files/${file.id}`, { method: "DELETE" });
              await data.reload();
              if (!response.ok) throw new Error((await response.json()).error);
              setDeleteId(undefined);
            });
          }}>{file.upload_state === "deleting" ? t("Retry removal", "أعد محاولة الحذف")
            : deleteId === file.id ? t("Confirm file deletion", "أكّد حذف الملف") : t("Delete file", "احذف الملف")}</button>
        </div></li>)}</ul>
    </>}
  </>;
}

type Dashboard = {
  totals: { users: number; subscribers: number; files: number };
  workspaces: { id: string; email: string; paused: boolean; billing_hold: boolean }[];
  subscriptions: { id: string; environment: string; plan_id: Tier; state: string; paid_through: string }[];
  files: { id: string; display_name: string | null; mime_type: string; hidden_at: string | null }[];
  revenue: { currency: Offer["currency"]; status: string; amount_minor: string; count: number }[];
  jobs: { model_id: string; mode: string; state: string; count: number; ceiling_microusd: string; verified_microusd: string | null; consumed_credits: string }[];
  availability: { id: ModelId; ready: boolean }[];
  pricing: { id: string; model_id: ModelId; credits: number; maximum_microusd: number; enabled: boolean; verified_at: string }[];
  deletionRequests: { workspace_id: string; requested_at: string; email: string }[];
  dispatchPaused: boolean;
  audit: { action: string; created_at: string }[];
  recentUsage: { id: string; provider_request_id: string; provider_billable_units: string | null; verified_cost_microusd: number | null }[];
  orders: { id: string; environment: string; status: string; kind: string; amount_minor: number; currency: Offer["currency"] }[];
};

function Report({ title, children }: { title: string; children: ReactNode }) {
  return <section className="section panel"><h2>{title}</h2><div className="admin-report">{children}</div></section>;
}

export function Admin({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const dash = useRemote<Dashboard>("/api/admin");
  const change = useMutation();
  const [cancelId, setCancelId] = useState<string>();
  function verifyCost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    void change.act(async () => {
      await call("/api/admin", { action: "verify-cost", id: values.get("id"), providerRequestId: values.get("providerRequestId"),
        actualMicrousd: Number(values.get("actualMicrousd")) });
      await dash.reload();
    });
  }
  function manage(action: string, id: string) {
    void change.act(async () => { await call("/api/admin", { action, id }); await dash.reload(); });
  }
  const data = dash.data;
  return <>
    <PageHeading title={t("Administration", "الإدارة")} description={t("Manage access and review billing, content, and usage.", "أدر الوصول وراجع الفوترة والمحتوى والاستخدام.")} />
    <Feedback locale={locale} error={change.error || dash.issue} loading={dash.loading} />
    {review && <p className="notice">{t("Administration requires a staff account and two-factor verification.", "الإدارة تتطلب حساب فريق وتحققًا ثنائيًا.")}</p>}
    {dash.issue === "admin_mfa_required" && <Link className="button primary" href={href(locale, "account")}>{t("Open account security", "افتح إعدادات أمان الحساب")}</Link>}
    {data && <>
      <div className="card-grid">{([[data.totals.users, t("Verified users", "مستخدمون موثقون")],
        [data.totals.subscribers, t("Paid subscribers", "مشتركون مدفوعون")], [data.totals.files, t("Stored uploads", "ملفات محفوظة")]] as const)
        .map(([n, label]) => <article className="panel" key={label}><strong className="price">{n}</strong><p>{label}</p></article>)}</div>
      <Report title={t("Workspace access", "وصول مساحات العمل")}>{data.workspaces.map((item) => <div className="generation-job" key={item.id}>
        <span>{item.email}{item.billing_hold ? " · " + t("Billing hold", "تعليق الفوترة") : ""}</span>
        <button className="button secondary" disabled={change.busy} onClick={() => manage(item.paused ? "resume-generation" : "pause-generation", item.id)}>
          {item.paused ? t("Resume generation", "استأنف التوليد") : t("Pause generation", "أوقف التوليد")}
        </button></div>)}</Report>
      <Report title={t("Recent subscriptions", "آخر الاشتراكات")}>{data.subscriptions.map((item) => <div className="generation-job" key={item.id}>
        <p><Plan locale={locale} plan={item.plan_id} /> · {item.state} · {item.environment} · {new Date(item.paid_through).toLocaleDateString(locale)}</p>
        {item.state === "active" && (cancelId === item.id
          ? <button className="button primary" disabled={change.busy} onClick={() => manage("cancel-subscription", item.id)}>{t("Confirm stop renewal", "أكّد إيقاف التجديد")}</button>
          : <button className="button secondary" onClick={() => setCancelId(item.id)}>{t("Stop renewal", "أوقف التجديد")}</button>)}
      </div>)}</Report>
      <Report title={t("Content", "المحتوى")}>{data.files.map((item) => <div className="generation-job" key={item.id}>
        <span>{item.display_name ?? item.mime_type}</span>
        <button className="button secondary" disabled={change.busy} onClick={() => manage(item.hidden_at ? "restore-file" : "hide-file", item.id)}>
          {item.hidden_at ? t("Restore download", "أعد إتاحة التنزيل") : t("Hide file", "أخفِ الملف")}</button></div>)}</Report>
      <Report title={t("Payment totals · 30 days", "المدفوعات · آخر ٣٠ يومًا")}>{data.revenue.map((item) => <p key={item.currency + item.status}>
        {money(Number(item.amount_minor), item.currency, locale)} · {item.status} · {item.count}</p>)}</Report>
      <Report title={t("Model prices and dispatch", "أسعار النماذج والتحكم في الإرسال")}>
        <p>{data.dispatchPaused ? t("Outbound dispatch is paused.", "إرسال الطلبات للمزود متوقف.")
          : t("Model readiness depends on an approved price and live deployment settings.", "جاهزية النموذج تعتمد على سعر متحقق وإعدادات التشغيل الفعلي.")}</p>
        {data.availability.map(({ id, ready }) => <p key={id}>{models[id].label} · {ready
          ? t("Price current", "السعر متحقق") : t("Price unavailable or paused", "السعر غير متاح أو موقوف")}</p>)}
        <form className="form-stack" onSubmit={(event) => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          void change.act(async () => {
            await call("/api/admin", { action: "model-price", modelId: values.get("modelId"), credits: Number(values.get("credits")),
              maximum: Number(values.get("maximum")), enabled: values.get("enabled") === "on", confirmed: values.get("confirmed") === "on" });
            await dash.reload();
          });
        }}>
          <label>{t("Model", "النموذج")}<select name="modelId">{Object.entries(models).map(([id, model]) =>
            <option key={id} value={id}>{model.label}</option>)}</select></label>
          <label>{t("Credits per request", "أرصدة لكل طلب")}<input type="number" name="credits" min={1} max={1_000_000} required /></label>
          <label>{t("Maximum cost in USD microdollars", "حد التكلفة بجزء من مليون دولار")}<input type="number" name="maximum" min={1} max={100_000_000} required /></label>
          <label className="check-label"><input type="checkbox" name="enabled" />{t("Allow this model when live generation is approved", "أتح النموذج لما التوليد الفعلي يبقى معتمد")}</label>
          <label className="check-label"><input type="checkbox" name="confirmed" required />{t("I verified the provider price and operation limits today", "راجعت سعر المزود وحدود العملية النهارده")}</label>
          <button className="button secondary" disabled={change.busy}>{t("Record price revision", "سجّل مراجعة السعر")}</button>
        </form>
        {data.pricing.map((item) => <p key={item.id}>{models[item.model_id].label} · {item.credits} {t("credits", "رصيد")}
          {" · $"}{(item.maximum_microusd / 1e6).toFixed(6)} · {item.enabled ? t("Enabled", "متاح") : t("Paused", "موقوف")}
          {" · "}{new Date(item.verified_at).toLocaleString(locale)}</p>)}
      </Report>
      {data.deletionRequests.length > 0 && <Report title={t("Account deletion requests", "طلبات حذف الحسابات")}>
        {data.deletionRequests.map((item) => <p key={item.workspace_id}>{item.email} · {new Date(item.requested_at).toLocaleString(locale)}</p>)}
      </Report>}
      <Report title={t("Usage · 30 days", "الاستخدام · آخر ٣٠ يومًا")}>{data.jobs.map((item) => <p key={item.mode + item.model_id + item.state}>
        {item.model_id} · {item.mode} · {item.state} · {item.count} · {item.consumed_credits} {t("credits used", "رصيد مستخدم")} · {t("ceiling", "الحد المحجوز")} ${(Number(item.ceiling_microusd) / 1e6).toFixed(3)}
        {item.verified_microusd !== null ? " · " + t("verified", "مؤكد") + " $" + (Number(item.verified_microusd) / 1e6).toFixed(3) : ""}</p>)}</Report>
      {data.recentUsage.length > 0 && <Report title={t("Verify invoiced generation cost", "راجع تكلفة التوليد في الفاتورة")}>
        {data.recentUsage.map((job) => <form className="project-form" key={job.id} onSubmit={verifyCost}>
          <p className="wrap-code">{job.provider_request_id} · {job.provider_billable_units ?? "—"} {t("units", "وحدة")}</p>
          <input type="hidden" name="id" value={job.id} />
          <input type="hidden" name="providerRequestId" value={job.provider_request_id} />
          <label>{t("Cost in USD microdollars", "التكلفة بجزء من مليون دولار")}<input name="actualMicrousd" type="number" required min={0}
            max={1_000_000_000} step={1} defaultValue={job.verified_cost_microusd ?? undefined} /></label>
          <button className="button secondary" disabled={change.busy}>{t("Record cost", "سجّل التكلفة")}</button>
        </form>)}
      </Report>}
      <Report title={t("Orders for reconciliation", "طلبات قيد التسوية")}>{data.orders.map((item) => <p key={item.id}>
        {money(item.amount_minor, item.currency, locale)} · {item.kind} · {item.status} · {item.environment}</p>)}</Report>
      <Report title={t("Audit trail", "سجل المراجعة")}>{data.audit.map((item, i) => <p key={i}>{item.action} · {new Date(item.created_at).toLocaleString(locale)}</p>)}</Report>
    </>}
  </>;
}
