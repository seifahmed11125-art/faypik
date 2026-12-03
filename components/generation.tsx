"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { FlaskConical, Sparkles } from "lucide-react";
import { isModel, models, pendingStates, type ModelId, type QuoteSummary, type State, type WorkspaceSummary } from "../lib/generation";
import { pick, type Locale } from "../lib/routes";
import { PageHeading } from "./shell";

const errors: Record<string, readonly [string, string]> = {
  generation_disabled: ["Generation is disabled in this preview. Your local drafts are still available.", "التوليد مغلق في المعاينة دي. مسوداتك المحلية تفضل متاحة."],
  credentials_invalid: ["Check your email and password and confirm your email before signing in.", "راجع البريد وكلمة المرور وأكّد بريدك قبل تسجيل الدخول."],
  staging_access_required: ["This live workspace is limited to approved staging accounts.", "التوليد الفعلي متاح لحسابات الاختبار المصرّح لها فقط."],
  signup_unavailable: ["Signup is unavailable right now. Check your details or try again later.", "التسجيل غير متاح دلوقتي. راجع البيانات أو جرّب لاحقًا."],
  insufficient_credits: ["Your available credit balance is too low for this quote.", "رصيدك المتاح غير كافٍ لهذا العرض."],
  quote_expired: ["This quote expired. Review a fresh quote to continue.", "انتهى العرض. راجع عرضًا جديدًا للمتابعة."],
  pricing_unavailable: ["Pricing is awaiting verification.", "التسعير في انتظار التحقق."],
  job_limit: ["Your workspace has too many open requests. Check the job list.", "عندك طلبات مفتوحة كتير. راجع قائمة الطلبات."],
  quote_limit: ["Too many open quotes. Wait for one to expire.", "عروض كثيرة مفتوحة. استنى لحد ما ينتهي أحد العروض."],
  cancel_unavailable: ["This request can only be canceled before submission.", "الإلغاء متاح قبل إرسال الطلب فقط."],
  provider_budget_reached: ["The provider budget has been reached. Try again later.", "تم الوصول لحد ميزانية المزود. جرّب لاحقًا."],
  invalid_request: ["Check the required fields and try again.", "راجع الحقول المطلوبة وجرّب تاني."],
  unavailable: ["The workspace service is unavailable right now.", "خدمة مساحة العمل غير متاحة دلوقتي."],
};

const stateLabels: Record<State, readonly [string, string]> = {
  reserved: ["Reserved", "تم الحجز"], submitting: ["Submitting", "قيد الإرسال"], queued: ["Queued", "في الطابور"],
  running: ["Running", "قيد التنفيذ"], succeeded: ["Ready", "جاهز"], failed: ["Failed · credits returned", "فشل الطلب · تم رد الرصيد"],
  canceled: ["Canceled · credits returned", "تم الإلغاء · تم رد الرصيد"], review: ["Needs review · credits held", "يحتاج مراجعة · الرصيد محجوز"],
};

async function api<T>(path: string, body?: Record<string, unknown>): Promise<T> {
  const response = await fetch(path, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : undefined);
  const result = await response.json();
  if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "unavailable");
  return result;
}

export function Generation({ locale }: { locale: Locale }) {
  const query = useSearchParams();
  const preferred = query.get("model");
  return <GenerationPanel key={preferred} locale={locale} initialModel={isModel(preferred) ? preferred : "flux-schnell"}
    invalidConfirmation={query.get("confirmation") === "invalid"} />;
}

function GenerationPanel({ locale, initialModel, invalidConfirmation }: {
  locale: Locale; initialModel: ModelId; invalidConfirmation: boolean;
}) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const [summary, setSummary] = useState<WorkspaceSummary>();
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [issue, setIssue] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [model, setModel] = useState(initialModel);
  const [project, setProject] = useState("");
  const [offer, setOffer] = useState<(QuoteSummary & { idempotencyKey: string })>();
  const isProcessing = summary?.jobs.some((job) => pendingStates.includes(job.state));
  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const next = await api<WorkspaceSummary>("/api/generation");
      if (signal?.aborted) return;
      setSummary(next);
      setSignedOut(false);
    } catch (error) {
      if (signal?.aborted) return;
      const code = error instanceof Error ? error.message : "unavailable";
      if (code === "sign_in_required") {
        setSignedOut(true);
        setSummary(undefined);
      } else setIssue(code);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) void refresh(controller.signal); });
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    if (!isProcessing) return;
    const controller = new AbortController();
    const timer = window.setInterval(() => void refresh(controller.signal), 3000);
    return () => { window.clearInterval(timer); controller.abort(); };
  }, [isProcessing, refresh]);

  async function action(work: () => Promise<void>) {
    setPending(true);
    setIssue("");
    setMessage("");
    try { await work(); }
    catch (error) { setIssue(error instanceof Error ? error.message : "unavailable"); }
    finally { setPending(false); }
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const kind = submitter?.value === "signup" ? "signup" : "login";
    void action(async () => {
      await api("/api/account", { action: kind, email: data.get("email"), password: data.get("password") });
      if (kind === "signup") setMessage(t("Check your inbox for the confirmation link.", "راجع بريدك لفتح رابط التأكيد."));
      else await refresh();
    });
  }

  function addProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = new FormData(form).get("name");
    void action(async () => {
      const next = await api<{ id: string }>("/api/generation", { action: "project", name });
      form.reset();
      setOffer(undefined);
      setProject(next.id);
      await refresh();
    });
  }

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setOffer(undefined);
    void action(async () => {
      const next = await api<QuoteSummary>("/api/generation", {
        action: "quote", modelId: model, projectId: project || summary?.projects[0]?.id,
        prompt: data.get("prompt"), ratio: data.get("ratio"),
      });
      setOffer({ ...next, idempotencyKey: crypto.randomUUID() });
    });
  }

  const fallback = errors.unavailable;
  const errorText = errors[issue] ?? fallback;
  const number = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US");
  return (
    <>
      <PageHeading title={t("Generation beta", "التوليد التجريبي")}
        description={t("Request a quote, confirm the credit cost and follow your image or video job.", "اطلب عرض تكلفة، أكّد الرصيد المطلوب، وتابع طلب الصورة أو الفيديو.")} />
      {invalidConfirmation && signedOut && <p className="notice">{t("The confirmation link is invalid or expired.", "رابط التأكيد غير صالح أو انتهت مدته.")}</p>}
      {issue && <p className="notice" role="alert">{t(errorText[0], errorText[1])}</p>}
      {message && <p className="notice" role="status">{message}</p>}
      {loading && <p role="status">{t("Loading workspace…", "جاري تحميل مساحة العمل…")}</p>}
      {signedOut && <form className="panel form-stack account-form" onSubmit={signIn}>
        <h2>{t("Sign in to your workspace", "سجّل الدخول لمساحة عملك")}</h2>
        <label>{t("Email", "البريد الإلكتروني")}<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
        <label>{t("Password", "كلمة المرور")}<input name="password" type="password" required minLength={8} maxLength={72} autoComplete="current-password" /></label>
        <div className="card-actions">
          <button className="button primary" value="login" disabled={pending}>{t("Sign in", "دخول")}</button>
          <button className="button secondary" value="signup" disabled={pending}>{t("Create account", "أنشئ حسابًا")}</button>
        </div>
      </form>}
      {summary && <>
        {summary.mode === "sandbox" && <p className="notice"><FlaskConical size={17} /> {t("Sandbox. Jobs return test samples and use test credits.", "وضع اختبار. الطلبات تعرض عينات جاهزة وتستخدم رصيدًا تجريبيًا.")}</p>}
        <div className="toolbar generation-balance">
          <p>{t("Available", "متاح")} <strong>{number.format(summary.credits.available)}</strong> · {t("Reserved", "محجوز")} <strong>{number.format(summary.credits.reserved)}</strong></p>
          <button className="button secondary" type="button" disabled={pending} onClick={() => void action(async () => {
            await api("/api/account", { action: "logout" });
            setOffer(undefined);
            setProject("");
            await refresh();
          })}>{t("Sign out", "خروج")}</button>
        </div>
        <form className="panel project-form" onSubmit={addProject}>
          <label>{t("Cloud project name", "اسم المشروع السحابي")}<input name="name" maxLength={80} required /></label>
          <button className="button secondary" disabled={pending}>{t("Create cloud project", "أنشئ مشروعًا سحابيًا")}</button>
        </form>
        {summary.projects.length > 0 && <section className="section studio-grid">
          <form className="panel form-stack" onSubmit={review} onChange={() => setOffer(undefined)}>
            <fieldset className="form-stack studio-fields" disabled={pending}>
              <label>{t("Project", "المشروع")}
                <select value={project || summary.projects[0].id} onChange={(event) => setProject(event.target.value)}>
                  {summary.projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label>{t("Model", "النموذج")}
                <select value={model} onChange={(event) => { if (isModel(event.target.value)) setModel(event.target.value); }}>
                  {Object.entries(models).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}
                </select>
              </label>
              <label>{t("Prompt", "الوصف")}<textarea name="prompt" required maxLength={1800} rows={5} /></label>
              <label>{t("Aspect ratio", "نسبة الأبعاد")}
                <select name="ratio" key={model}>{models[model].ratios.map((ratio) => <option key={ratio}>{ratio}</option>)}</select>
              </label>
              {models[model].kind === "Video" && <small>{t("Approximately 5 seconds · 480p", "حوالي ٥ ثوانٍ · 480p")}</small>}
              <button className="button primary" disabled={pending}><Sparkles size={16} />{t("Review quote", "راجع عرض التكلفة")}</button>
            </fieldset>
          </form>
          <section className="panel form-stack" aria-label={t("Quote", "عرض التكلفة")}>
            <h2>{t("Quote", "عرض التكلفة")}</h2>
            {offer ? <>
              <p>{number.format(offer.credits)} {t("credits", "رصيد")} · {t("Expires", "ينتهي")} {new Date(offer.expiresAt).toLocaleTimeString(locale)}</p>
              <button className="button primary" type="button" disabled={pending || summary.credits.available < offer.credits} onClick={() => void action(async () => {
                await api("/api/generation", { action: "submit", quoteId: offer.id, idempotencyKey: offer.idempotencyKey });
                setOffer(undefined);
                setMessage(t("Request queued.", "تمت إضافة الطلب للطابور."));
                await refresh();
              })}>{t("Confirm and queue", "أكّد وأرسل للطابور")}</button>
            </> : <p>{t("Review a quote before reserving credits.", "راجع عرض التكلفة قبل حجز الرصيد.")}</p>}
          </section>
        </section>}
        <section className="section">
          <div className="section-heading"><h2>{t("Recent jobs", "الطلبات الأخيرة")}</h2>
            <button className="button secondary" type="button" disabled={pending} onClick={() => void action(() => refresh())}>{t("Refresh", "تحديث")}</button>
          </div>
          {summary.jobs.length ? <ul className="generation-jobs">
            {summary.jobs.map((job) => {
              const status = stateLabels[job.state];
              return <li key={job.id} className="panel generation-job">
                <div><strong>{models[job.modelId].label}</strong><p>{t(status[0], status[1])} · {number.format(job.credits)} {t("credits", "رصيد")}</p></div>
                {job.state === "succeeded" && <a className="button secondary" href={`/api/generation/output/${job.id}`} target="_blank" rel="noreferrer">
                  {summary.mode === "sandbox" ? t("Open test sample", "افتح عينة الاختبار") : t("Open result", "افتح النتيجة")}
                </a>}
                {job.state === "reserved" && <button className="button secondary" type="button" disabled={pending} onClick={() => void action(async () => {
                  await api("/api/generation", { action: "cancel", jobId: job.id });
                  await refresh();
                })}>{t("Cancel", "ألغِ الطلب")}</button>}
              </li>;
            })}
          </ul> : <p className="empty">{t("Your image and video requests will appear here.", "طلبات الصور والفيديو هتظهر هنا.")}</p>}
        </section>
      </>}
    </>
  );
}
