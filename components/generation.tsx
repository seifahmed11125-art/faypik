"use client";

import { scopedFetch, useBrowserScope, identityChanged, type BrowserScope } from "./browser-scope";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { FlaskConical, Sparkles } from "lucide-react";
import { advancedCapabilities, isModel, models, needsPrompt, pendingStates, referenceLimit, type ModelId, type QuoteSummary, type State, type WorkspaceSummary } from "../lib/generation";
import { pick, type Locale } from "../lib/routes";
import { PageHeading } from "./shell";
import { StudioPreview } from "./studio-preview";

const errors: Record<string, readonly [string, string]> = {
  retry_unavailable: ["Only a failed or canceled request can be quoted again.", "تقدر تطلب عرض جديد للطلب الفاشل أو الملغي فقط."],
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
  provider_paused: ["This provider is paused. Existing jobs can still update.", "المزود متوقف مؤقتًا. الطلبات الحالية ممكن تكمل تحديث."],
  reference_unavailable: ["Use a PNG image up to 1024 pixels per side and 2 MB.", "استخدم صورة PNG أبعادها لحد ١٠٢٤ بكسل لكل ضلع وحجمها لحد ٢ ميجابايت."],
  storage_limit: ["Your workspace has reached its storage limit.", "مساحة العمل وصلت لحد التخزين."],
  mfa_required: ["Complete verification on the Account page.", "كمّل التحقق من صفحة الحساب."],
  workspace_paused: ["Generation is paused for this workspace.", "التوليد متوقف لمساحة العمل دي."],
  invalid_request: ["Check the required fields and try again.", "راجع الحقول المطلوبة وجرّب تاني."],
  rate_limited: ["Too many attempts. Wait a moment and try again.", "محاولات كثيرة. استنى شوية وجرّب تاني."],
  origin_rejected: ["The request was blocked by a security check. Reload and try again.", "الطلب اتمنع لسبب أمني. حدّث الصفحة وجرّب تاني."],
  reference_consent_required: ["Confirm the reference-image consent before requesting a quote.", "أكّد الموافقة على الصورة المرجعية قبل طلب العرض."],
  project_not_found: ["This project is unavailable. Refresh the page.", "المشروع ده غير متاح. حدّث الصفحة."],
  project_archived: ["This project is archived. Restore it from Projects first.", "المشروع مؤرشف. استرجعه من المشاريع الأول."],
  draft_limit: ["This project has reached its draft limit.", "المشروع وصل لحد المسودات المسموح بيها."],
  idempotency_conflict: ["This confirmation was already used for another request. Review a new quote.", "التأكيد ده اتستخدم لطلب تاني. راجع عرض تكلفة جديد."],
  configuration_required: ["This service is not configured for this environment yet.", "الخدمة دي لسه مش متظبطة في البيئة الحالية."],
  storage_unavailable: ["Private file storage is unavailable right now.", "تخزين الملفات الخاصة غير متاح دلوقتي."],
  output_not_found: ["This result is no longer available.", "النتيجة دي مبقتش متاحة."],
  output_unavailable: ["The result cannot be opened right now. Try again shortly.", "النتيجة مش بتفتح دلوقتي. جرّب تاني بعد شوية."],
  unavailable: ["The workspace service is unavailable right now.", "خدمة مساحة العمل غير متاحة دلوقتي."],
};

const stateLabels: Record<State, readonly [string, string]> = {
  reserved: ["Reserved", "تم الحجز"], submitting: ["Submitting", "قيد الإرسال"], queued: ["Queued", "في الطابور"],
  running: ["Running", "قيد التنفيذ"], succeeded: ["Ready", "جاهز"], failed: ["Failed · credits returned", "فشل الطلب · تم رد الرصيد"],
  canceled: ["Canceled · credits returned", "تم الإلغاء · تم رد الرصيد"], review: ["Needs review · credits held", "يحتاج مراجعة · الرصيد محجوز"],
};

async function api<T>(scope:BrowserScope,path: string, body?: Record<string, unknown>): Promise<T> {
  const response = await scopedFetch(scope,path, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : undefined);
  const result = await response.json();
  scope.signal.throwIfAborted();
  if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "unavailable");
  return result;
}

export function Generation({ locale, studio, editor, draft, children }: {
  children?: React.ReactNode; locale: Locale; studio?: "Image" | "Video"; editor?: boolean; draft?: { prompt: string; ratio: string; projectId: string };
}) {
  const query = useSearchParams();
  const preferred = query.get("model");
  const known = isModel(preferred) ? preferred : (Object.keys(models) as ModelId[]).find((id) => models[id].label === preferred);
  const defaultModel = editor ? "birefnet" : studio === "Video" ? "wan-22" : "flux-schnell";
  const matches = known && (editor ? models[known].reference : !studio || (models[known].kind === studio && !models[known].reference));
  const initial = matches ? known : defaultModel;
  return <GenerationPanel key={initial} locale={locale} initialModel={initial} studio={studio} editor={editor}
    draft={draft} initialProject={draft?.projectId || query.get("project") || ""} invalidConfirmation={query.get("confirmation") === "invalid"}>{children}</GenerationPanel>;
}

const reviewOnly = process.env.NEXT_PUBLIC_FAYPIK_REVIEW_ONLY === "true";

function GenerationPanel({ children, locale, initialModel, invalidConfirmation, studio, editor, initialProject, draft }: {
  children?: React.ReactNode; locale: Locale; initialModel: ModelId; invalidConfirmation: boolean; studio?: "Image" | "Video"; editor?: boolean; initialProject: string; draft?: { prompt: string; ratio: string };
}) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const scope=useBrowserScope();
  const [summary, setSummary] = useState<WorkspaceSummary>();
  const [loading, setLoading] = useState(!reviewOnly);
  const [signedOut, setSignedOut] = useState(false);
  const [issue, setIssue] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [model, setModel] = useState(initialModel);
  const [project, setProject] = useState(initialProject);
  const [reference, setReference] = useState<{ file: File; id: string }>();
  const eligible = summary?.availableModels.filter((id) => editor ? models[id].reference
    : !studio || (models[id].kind === studio && !models[id].reference)) ?? [];
  const chosen = eligible.includes(model) ? model : eligible[0];
  const projectId = summary?.projects.some((item) => item.id === project) ? project : summary?.projects[0]?.id;
  const visibleJobs = summary?.jobs.filter((job) => !studio && !editor || (editor ? models[job.modelId].reference
    : models[job.modelId].kind === studio && !models[job.modelId].reference)) ?? [];
  const [offer, setOffer] = useState<(QuoteSummary & { idempotencyKey: string })>();
  const [variation, setVariation] = useState<{ modelId: ModelId; projectId?: string; prompt: string; ratio: string; referenceId?: string; seed?: number }>();
  const isProcessing = summary?.jobs.some((job) => pendingStates.includes(job.state));
  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (reviewOnly) return;
    try {
      const next = await api<WorkspaceSummary>(scope,"/api/generation");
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
  }, [scope]);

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
      await api(scope,"/api/account", { action: kind, email: data.get("email"), password: data.get("password") });
      if (kind === "signup") setMessage(t("Check your inbox for the confirmation link.", "راجع بريدك لفتح رابط التأكيد."));
      else identityChanged();
    });
  }

  function addProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = new FormData(form).get("name");
    void action(async () => {
      const next = await api<{ id: string }>(scope,"/api/generation", { action: "project", name });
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
    if (!chosen) return;
    void action(async () => {
      let referenceId: string | undefined;
      if (models[chosen].reference) {
        const file = data.get("reference");
        if (!(file instanceof File) || file.type !== "image/png" || !file.size || file.size > referenceLimit) {
          throw new Error("reference_unavailable");
        }
        if (reference?.file === file || (reference && reference.file.name === file.name
          && reference.file.size === file.size && reference.file.lastModified === file.lastModified)) {
          referenceId = reference.id;
        } else {
          const result = await scopedFetch(scope,"/api/files?" + new URLSearchParams({ name: file.name, purpose: "reference" }), {
            method: "POST", headers: { "Content-Type": file.type }, body: file,
          });
          const uploaded = await result.json();
          if (!result.ok) throw new Error(uploaded.error ?? "reference_unavailable");
          referenceId = uploaded.id;
          if (typeof referenceId !== "string") throw new Error("reference_unavailable");
          setReference({ file, id: referenceId });
        }
      }
      const next = await api<QuoteSummary>(scope,"/api/generation", {
        action: "quote", modelId: chosen, projectId, referenceId, referenceConsent: data.get("consent") === "on",
        prompt: data.get("prompt"), ratio: data.get("ratio"),
        seed: data.get("seed") || undefined, negativePrompt: data.get("negativePrompt") || undefined,
      });
      setOffer({ ...next, idempotencyKey: crypto.randomUUID() });
      setVariation({ modelId: chosen, projectId, prompt: String(data.get("prompt") ?? ""), ratio: String(data.get("ratio")), referenceId, seed: data.get("seed") ? Number(data.get("seed")) : undefined });
    });
  }

  async function queueVariations() {
    if (!variation || !offer) return;
    await action(async () => {
      const base = variation.seed ?? Math.floor(Math.random() * 1000000);
      for (let index = 1; index <= 3; index += 1) {
        const next = await api<QuoteSummary>(scope,"/api/generation", {
          action: "quote", modelId: variation.modelId, projectId: variation.projectId,
          prompt: variation.prompt, ratio: variation.ratio, referenceId: variation.referenceId,
          referenceConsent: Boolean(variation.referenceId),
          seed: advancedCapabilities[variation.modelId].seed ? base + index : undefined,
        });
        if (next.credits!==offer.credits) throw new Error("quote_expired");
        await api(scope,"/api/generation", { action: "submit", quoteId: next.id, idempotencyKey: crypto.randomUUID() });
      }
      setVariation(undefined);
      setMessage(t("Three variations queued. Each reserves its own credits.", "تمت إضافة ٣ تنويعات للطابور، كل واحدة تحجز رصيدها."));
      await refresh();
    });
  }

  const fallback = errors.unavailable;
  const errorText = errors[issue] ?? fallback;
  const number = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US");
  return (
    <>
      {!studio && !editor && <PageHeading title={t("Generation history", "سجل التوليد")}
        description={t("Review credits and follow your image and video requests.", "راجع الأرصدة وتابع طلبات الصور والفيديو.")} />}
      {reviewOnly && <p className="notice">{t("Generation is disabled in this private preview.", "التوليد مقفول في المعاينة الخاصة دي.")}</p>}
      {invalidConfirmation && signedOut && <p className="notice">{t("The confirmation link is invalid or expired.", "رابط التأكيد غير صالح أو انتهت مدته.")}</p>}
      {issue && <p className="notice" role="alert">{t(errorText[0], errorText[1])}</p>}
      {message && <p className="notice" role="status">{message}</p>}
      {loading && <p role="status">{t("Loading workspace…", "جاري تحميل مساحة العمل…")}</p>}
      {!summary && !signedOut && (reviewOnly || issue === "generation_disabled") && (children ?? <StudioPreview locale={locale} kind={studio} />)}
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
            await api(scope,"/api/account", { action: "logout" });
            identityChanged();
          })}>{t("Sign out", "خروج")}</button>
        </div>
        <form className="panel project-form" onSubmit={addProject}>
          <label>{t("Cloud project name", "اسم المشروع السحابي")}<input name="name" maxLength={80} required /></label>
          <button className="button secondary" disabled={pending}>{t("Create cloud project", "أنشئ مشروعًا سحابيًا")}</button>
        </form>
        {!chosen && <p className="notice">{t("No model for this tool is enabled.", "مفيش نموذج مفعّل للأداة دي.")}</p>}
        {summary.projects.length > 0 && chosen && <section className="section studio-grid">
          <form className="panel form-stack" onSubmit={review} onChange={() => setOffer(undefined)}>
            <fieldset className="form-stack studio-fields" disabled={pending}>
              <label>{t("Project", "المشروع")}
                <select value={projectId} onChange={(event) => setProject(event.target.value)}>
                  {summary.projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label>{t("Model", "النموذج")}
                <select value={chosen} onChange={(event) => { if (isModel(event.target.value)) setModel(event.target.value); }}>
                  {eligible.map((id) => <option key={id} value={id}>{models[id].label}</option>)}
                </select>
              </label>
              {needsPrompt(chosen) && <label>{t("Prompt", "الوصف")}<textarea name="prompt" required maxLength={1800} rows={5} defaultValue={draft?.prompt} /></label>}
              {models[chosen].ratios.length > 1 ? <label>{t("Aspect ratio", "نسبة الأبعاد")}
                <select name="ratio" key={chosen} defaultValue={models[chosen].ratios.find((ratio) => ratio === draft?.ratio)}>{models[chosen].ratios.map((ratio) => <option key={ratio}>{ratio}</option>)}</select>
              </label> : <input type="hidden" name="ratio" value={models[chosen].ratios[0]} />}
              {advancedCapabilities[chosen].seed && <label>{t("Seed (optional)", "Seed (اختياري)")}<input name="seed" type="number" min={0} max={2147483647} inputMode="numeric" /><small>{t("Same seed + prompt = repeatable result.", "نفس الـ seed والوصف = نتيجة قابلة للتكرار.")}</small></label>}
              {advancedCapabilities[chosen].negative && <label>{t("Negative prompt", "الوصف السلبي")}<textarea name="negativePrompt" rows={2} maxLength={500} placeholder={t("blur, text, watermark", "ضبابية، نص، علامة مائية")} /></label>}
              {models[chosen].reference && <>
                <label>{t("Reference image", "الصورة المرجعية")}<input name="reference" type="file" accept="image/png" required onChange={() => setReference(undefined)} />
                  <small>{t("PNG, up to 1024 × 1024 and 2 MB.", "PNG لحد ١٠٢٤ × ١٠٢٤ و٢ ميجابايت.")}</small></label>
                <label className="check-label"><input type="checkbox" name="consent" required />
                  {summary.mode === "sandbox" ? t("Store the image in my private test workspace.", "احفظ الصورة في مساحة الاختبار الخاصة بيا.")
                    : t("Send this reference to the model provider when I confirm.", "ابعث الصورة للمزود لما أأكد الطلب.")}</label>
              </>}
              {models[chosen].kind === "Video" && <small>{t("Approximately 5 seconds · 480p", "حوالي ٥ ثوانٍ · 480p")}</small>}
              <button className="button primary" disabled={pending}><Sparkles size={16} />{t("Review quote", "راجع عرض التكلفة")}</button>
            </fieldset>
          </form>
          <section className="panel form-stack" aria-label={t("Quote", "عرض التكلفة")}>
            <h2>{t("Quote", "عرض التكلفة")}</h2>
            {offer ? <>
              <p>{number.format(offer.credits)} {t("credits", "رصيد")} · {t("Expires", "ينتهي")} {new Date(offer.expiresAt).toLocaleTimeString(locale)}</p>
              <button className="button primary" type="button" disabled={pending || summary.credits.available < offer.credits} onClick={() => void action(async () => {
                await api(scope,"/api/generation", { action: "submit", quoteId: offer.id, idempotencyKey: offer.idempotencyKey });
                setOffer(undefined);
                setMessage(t("Request queued.", "تمت إضافة الطلب للطابور."));
                await refresh();
              })}>{t("Confirm and queue", "أكّد وأرسل للطابور")}</button>
              {variation && advancedCapabilities[variation.modelId].seed && <button className="button secondary" type="button" disabled={pending || summary.credits.available < offer.credits * 3} onClick={() => void queueVariations()}>{t("Queue 3 variations", "أضف ٣ تنويعات")} · {offer.credits*3} {t("credits","رصيد")}</button>}
            </> : <p>{t("Review a quote before reserving credits.", "راجع عرض التكلفة قبل حجز الرصيد.")}</p>}
          </section>
        </section>}
        <section className={studio ? "section creative-jobs" : "section"}>
          <div className="section-heading"><h2>{t("Recent jobs", "الطلبات الأخيرة")}</h2>
            <button className="button secondary" type="button" disabled={pending} onClick={() => void action(() => refresh())}>{t("Refresh", "تحديث")}</button>
          </div>
          {visibleJobs.length ? <ul className="generation-jobs">
            {visibleJobs.map((job) => {
              const status = stateLabels[job.state];
              const video = models[job.modelId].kind === "Video";
              const preview = job.state === "succeeded" && job.hasOutput;
              return <li key={job.id} className="panel generation-job">
                {preview && <a className="generation-preview" href={`/api/generation/output/${job.id}`}
                  target="_blank" rel="noreferrer" aria-label={`${t("Open result", "افتح النتيجة")} · ${models[job.modelId].label}`}>
                  {video
                    // The signed result URL is short-lived and workspace-scoped, so the browser renders it directly.
                    ? <video src={`/api/generation/output/${job.id}`} muted playsInline preload="metadata" aria-hidden="true" />
                    // eslint-disable-next-line @next/next/no-img-element
                    : <img src={`/api/generation/output/${job.id}`} alt="" width={96} height={96} loading="lazy" />}
                </a>}
                <div><strong>{models[job.modelId].label}</strong><p>{t(status[0], status[1])} · {number.format(job.credits)} {t("credits", "رصيد")}</p></div>
                {job.state === "succeeded" && <div className="card-actions">
                  <a className="button secondary" href={`/api/generation/output/${job.id}`} target="_blank" rel="noreferrer">
                    {summary.mode === "sandbox" ? t("Open test sample", "افتح عينة الاختبار") : t("Open result", "افتح النتيجة")}
                  </a>
                  <a className="button secondary" href={`/api/generation/output/${job.id}?download=1`}>
                    {summary.mode === "sandbox" ? t("Download sample", "نزّل العينة") : t("Download result", "نزّل النتيجة")}
                  </a>
                </div>}
                {(job.state === "failed" || job.state === "canceled") && chosen && <button className="button secondary" disabled={pending}
                  onClick={() => void action(async () => {
                    const next = await api<QuoteSummary>(scope,"/api/generation", { action: "retry", jobId: job.id });
                    setOffer({ ...next, idempotencyKey: crypto.randomUUID() });
                    setMessage(t("Review the fresh quote before sending another request.", "راجع عرض التكلفة الجديد قبل ما تبعت طلب تاني."));
                  })}>{t("Quote again", "اطلب عرض جديد")}</button>}
                {job.state === "reserved" && <button className="button secondary" type="button" disabled={pending} onClick={() => void action(async () => {
                  await api(scope,"/api/generation", { action: "cancel", jobId: job.id });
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
