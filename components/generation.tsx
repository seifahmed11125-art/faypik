"use client";

import { scopedFetch, useBrowserScope, identityChanged, type BrowserScope } from "./browser-scope";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { FlaskConical, Sparkles } from "lucide-react";
import { advancedCapabilities, isModel, models, needsPrompt, pendingStates, referenceLimit, type ModelId, type VariationBatch, type QuoteSummary, type State, type WorkspaceSummary } from "../lib/generation";
import { pick, type Locale } from "../lib/routes";
import { PageHeading } from "./shell";
import { PromptEnhancer } from "./prompt-enhancer";
import { StudioPreview } from "./studio-preview";

const errors: Record<string, readonly [string, string]> = {
  batch_unavailable: ["This batch can’t be recovered. Check recent jobs before starting another.", "تعذّر استعادة المجموعة. راجع الطلبات الأخيرة قبل بدء مجموعة أخرى."],
  quote_not_found: ["Quote unavailable. Check recent jobs before continuing.", "العرض غير متاح. راجع الطلبات الأخيرة قبل المتابعة."],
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
  children?: React.ReactNode; locale: Locale; studio?: "Image" | "Video"; editor?: boolean; draft?: { model:string; prompt: string; ratio: string; projectId: string };
}) {
  const query = useSearchParams();
  const preferred = draft?.model ?? query.get("model");
  const known = isModel(preferred) ? preferred : (Object.keys(models) as ModelId[]).find((id) => models[id].label === preferred);
  const defaultModel = editor ? "birefnet" : studio === "Video" ? "wan-22" : "flux-schnell";
  const matches = known && (editor ? models[known].reference : !studio || (models[known].kind === studio && !models[known].reference));
  const initial = matches ? known : defaultModel;
  const project=draft?.projectId || query.get("project") || "";
  return <GenerationPanel key={JSON.stringify([preferred,project,studio,editor])} requested={preferred!==null}
    invalidModel={preferred!==null&&!matches} locale={locale} initialModel={initial} studio={studio} editor={editor}
    draft={draft} initialProject={project} invalidConfirmation={query.get("confirmation") === "invalid"}>{children}</GenerationPanel>;
}

const reviewOnly = process.env.NEXT_PUBLIC_FAYPIK_REVIEW_ONLY === "true";

function GenerationPanel({ requested, invalidModel, children, locale, initialModel, invalidConfirmation, studio, editor, initialProject, draft }: {
  requested:boolean; invalidModel:boolean; children?: React.ReactNode; locale: Locale; initialModel: ModelId; invalidConfirmation: boolean; studio?: "Image" | "Video"; editor?: boolean; initialProject: string; draft?: { prompt: string; ratio: string };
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
  const [imagePrompt,setImagePrompt]=useState(draft?.prompt??"");
  const [project, setProject] = useState(initialProject);
  const [reference, setReference] = useState<{ file: File; id: string }>();
  const [blocked,setBlocked]=useState(invalidModel);
  const [consent,setConsent]=useState(false);
  const batchConsent=useRef(false);
  const [reuse,setReuse]=useState(false);
  const [offer,setOffer]=useState<QuoteSummary & { idempotencyKey:string; variations:boolean; consent:boolean }>();
  const [batch,setBatch]=useState<VariationBatch>();
  const [balanceStatus,setBalanceStatus]=useState<"current"|"checking"|"stale">("current");
  const [refused,setRefused]=useState("");
  const [interruption,setInterruption]=useState<{slot:number;code:string}>();
  const [stage,setStage]=useState<"review"|"interrupted"|"expired">("review");
  const selection=useRef(initialModel);
  const context=useRef({project:initialProject,mode:""});
  const reads=useRef(0);
  const version=useRef(0);
  const busy=useRef(false);
  const resetQuote=useCallback(()=>{
    version.current++;
    setOffer(undefined);
    batchConsent.current=false;
    setBatch(undefined);
    setStage("review");
    setInterruption(undefined);
    setMessage("");
    setIssue("");
  },[]);
  const compatible=useCallback((id:ModelId)=>isModel(id) && (editor ? models[id].reference
    : !studio || (models[id].kind===studio && !models[id].reference)),[editor,studio]);
  const eligible=summary?.availableModels.filter(compatible)??[];
  const valid=!blocked && eligible.includes(model);
  const chosen=model;
  const projectId = summary?.projects.some((item) => item.id === project) ? project : summary?.projects[0]?.id;
  const visibleJobs = summary?.jobs.filter((job) => !studio && !editor || (editor ? models[job.modelId].reference
    : models[job.modelId].kind === studio && !models[job.modelId].reference)) ?? [];
  const saved=summary?.batches?.filter(b=>b.modelId===chosen && b.projectId===projectId && b.id!==batch?.id)??[];
  const progress=summary?.batches?.find(b=>b.id===batch?.id);
  const unavailable=!!batch && (progress?.recoverable===false || refused===batch.id);
  const remaining=batch?.items.filter(item=>!item.accepted)??[];
  const resolved=interruption && progress?.acceptedSlots?.includes(interruption.slot);
  const recoveryHint=t("This batch can’t be recovered. Check Recent jobs before starting another.",
    "تعذّر استعادة هذه المجموعة. راجع الطلبات الأخيرة قبل بدء مجموعة جديدة.");
  const isProcessing = summary?.jobs.some((job) => pendingStates.includes(job.state));
  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (reviewOnly) return;
    const read=++reads.current;
    const at=version.current;
    const obsolete=()=>signal?.aborted || scope.signal.aborted || read!==reads.current;
    try {
      const next=await api<WorkspaceSummary>(scope,"/api/generation");
      if(obsolete() || at!==version.current) return;
      const options=next.availableModels.filter(compatible);
      const previous=context.current;
      const active=next.projects.find(p=>p.id===previous.project)?.id??next.projects[0]?.id??"";
      // Defaults belong only to the first load of an unconfigured form.
      if(!previous.mode && !requested && !options.includes(selection.current) && options.length){
        selection.current=options[0];
        setModel(options[0]);
      }
      const missing=!options.includes(selection.current);
      if(missing || (previous.mode && (previous.mode!==next.mode || previous.project!==active))){
        resetQuote();
        setConsent(false);
        setReuse(false);
        if(missing) setBlocked(true);
      }
      context.current={project:active,mode:next.mode};
      setProject(active);
      // Acceptance is monotonic. Completed batches leave the pending list.
      setBatch(current=>{
        if(!current) return current;
        const slots=next.batches?.find(b=>b.id===current.id)?.acceptedSlots;
        if(!slots?.length) return current;
        return {...current,items:current.items.map((item,index)=>
          slots.includes(index+1)?{...item,accepted:true}:item)};
      });
      setSummary(next);
      setBalanceStatus("current");
      setSignedOut(false);
    } catch(error) {
      if(obsolete() || at!==version.current) return;
      const code = error instanceof Error ? error.message : "unavailable";
      if(code==="sign_in_required" || code==="generation_disabled"){
        resetQuote();
        setSummary(undefined);
        setReference(undefined);
        setConsent(false);
        setReuse(false);
      }
      if(code==="sign_in_required") setSignedOut(true);
      else if(!context.current.mode || code==="generation_disabled") setIssue(code);
      else setBalanceStatus("stale");
    } finally {
      if(!obsolete()) setLoading(false);
    }
  },[scope,compatible,requested,resetQuote]);

  useEffect(()=>{
    const controller=new AbortController();
    const update=()=>{if(!busy.current) void refresh(controller.signal);};
    const epoch=version;
    queueMicrotask(()=>{if(!controller.signal.aborted) update();});
    window.addEventListener("focus",update);
    return ()=>{
      epoch.current++;
      controller.abort();
      window.removeEventListener("focus",update);
    };
  },[refresh]);

  useEffect(() => {
    if (!isProcessing) return;
    const controller = new AbortController();
    let polling=false;
    const timer = window.setInterval(async()=>{
      if(polling || busy.current) return;
      polling=true;
      try { await refresh(controller.signal); } finally { polling=false; }
    },3000);
    return () => { window.clearInterval(timer); controller.abort(); };
  }, [isProcessing, refresh]);

  async function action(work: () => Promise<void>) {
    if(busy.current || scope.signal.aborted) return;
    busy.current=true;
    const at=version.current;
    setPending(true);
    setIssue("");
    setMessage("");
    try { await work(); }
    catch(error){
      if(at!==version.current || scope.signal.aborted) return;
      const code=error instanceof Error?error.message:"unavailable";
      if(code==="provider_paused" || code==="pricing_unavailable"){
        resetQuote();
        setBlocked(true);
        setConsent(false);
        setReuse(false);
        void refresh();
      }
      if(code==="quote_expired" || code==="quote_not_found") setOffer(undefined);
      setIssue(code);
    } finally {busy.current=false;setPending(false);}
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
      resetQuote();
      context.current.project=next.id;
      setProject(next.id);
      await refresh();
    });
  }

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if(!valid || busy.current || batch) return;
    resetQuote();
    const at=version.current;
    const approved=data.get("consent")==="on";
    void action(async () => {
      let referenceId: string | undefined;
      if (models[chosen].reference) {
        if(!approved) throw new Error("reference_consent_required");
        const file = data.get("reference");
        if (!(file instanceof File) || file.type !== "image/png" || !file.size || file.size > referenceLimit) {
          throw new Error("reference_unavailable");
        }
        if(reference?.file===file){
          referenceId = reference.id;
        } else {
          const result = await scopedFetch(scope,"/api/files?" + new URLSearchParams({ name: file.name, purpose: "reference" }), {
            method: "POST", headers: { "Content-Type": file.type }, body: file,
          });
          const uploaded = await result.json();
          if(at!==version.current || scope.signal.aborted) return;
          if (!result.ok) throw new Error(uploaded.error ?? "reference_unavailable");
          referenceId = uploaded.id;
          if (typeof referenceId !== "string") throw new Error("reference_unavailable");
          setReference({ file, id: referenceId });
        }
      }
      const next = await api<QuoteSummary>(scope,"/api/generation", {
        action: "quote", modelId: chosen, projectId, referenceId, referenceConsent: approved,
        prompt: data.get("prompt"), ratio: data.get("ratio"),
        seed: data.get("seed") || undefined, negativePrompt: data.get("negativePrompt") || undefined,
      });
      if(at===version.current) setOffer({...next,idempotencyKey:crypto.randomUUID(),variations:true,consent:approved});
    });
  }

  function prepare(id:string,approved:boolean){
    if(!valid) return;
    const at=version.current;
    void action(async()=>{
      let next:VariationBatch;
      try {
        next=await api<VariationBatch>(scope,"/api/generation",{
          action:"variations",batchId:id,referenceConsent:approved,
        });
      } catch(error){
        if(at!==version.current || scope.signal.aborted) return;
        if(error instanceof Error && error.message==="batch_unavailable"){
          setRefused(id);
          if(offer?.id===id) setOffer(undefined);
          await refresh();
          if(batch?.id===id) return;
        }
        throw error;
      }
      if(at!==version.current) return;
      if(next.id!==id || next.modelId!==chosen || next.projectId!==projectId || next.items.length!==3)
        throw new Error("batch_unavailable");
      setOffer(undefined);
      batchConsent.current=approved;
      setBatch(next);
      setInterruption(undefined);
      setStage("review");
      setReuse(false);
      await refresh();
    });
  }

  function queueVariations(){
    if(!valid || !batch || unavailable || stage==="expired") return;
    const at=version.current;
    void action(async()=>{
      // Invalidate any pre-submit read. Only a new workspace snapshot can confirm credits.
      reads.current++;
      setBalanceStatus("checking");
      let current=batch;
      for(const item of remaining){
        if(at!==version.current || scope.signal.aborted) return;
        try {
          // The immutable quote UUID doubles as the per-slot replay key in every tab.
          const job=await api<{id:string}>(scope,"/api/generation",{
            action:"submit",quoteId:item.id,idempotencyKey:item.id,
          });
          if(!job.id) throw new Error("unavailable");
        } catch(error){
          if(at!==version.current || scope.signal.aborted) return;
          const code=error instanceof Error?error.message:"unavailable";
          setInterruption({slot:batch.items.indexOf(item)+1,code});
          setStage(["quote_expired","quote_not_found"].includes(code)?"expired":"interrupted");
          await refresh();
          if(code==="provider_paused" || code==="pricing_unavailable"){
            if(at===version.current && !scope.signal.aborted){
              resetQuote();
              setBlocked(true);
              setIssue(code);
            }
          }
          return;
        }
        if(at!==version.current) return;
        current={...current,items:current.items.map(i=>i.id===item.id?{...i,accepted:true}:i)};
        setBatch(current);
      }
      setInterruption(undefined);
      setStage("review");
      setMessage(t("All three requests were accepted.", "تم قبول الطلبات الثلاثة."));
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
          {balanceStatus==="current" ? <p>{t("Available", "متاح")} <strong>{number.format(summary.credits.available)}</strong> · {t("Reserved", "محجوز")} <strong>{number.format(summary.credits.reserved)}</strong></p>
            : <p role="status">{balanceStatus==="checking"
              ? t("Checking balance…","جارٍ التحقق من الرصيد…")
              : t("Balance and jobs may be outdated. Refresh Recent jobs before continuing.",
                  "قد لا يكون الرصيد والطلبات محدّثين. حدّث قائمة الطلبات الأخيرة قبل المتابعة.")}</p>}
          <button className="button secondary" type="button" disabled={pending} onClick={() => void action(async () => {
            await api(scope,"/api/account", { action: "logout" });
            identityChanged();
          })}>{t("Sign out", "خروج")}</button>
        </div>
        <form className="panel project-form" onSubmit={addProject}>
          <label>{t("Cloud project name", "اسم المشروع السحابي")}<input name="name" maxLength={80} required /></label>
          <button className="button secondary" disabled={pending}>{t("Create cloud project", "أنشئ مشروعًا سحابيًا")}</button>
        </form>
        {!valid && <p className="notice" role="alert">{eligible.length
          ? t("Selected model unavailable. Choose a model to continue.", "النموذج المحدد غير متاح. اختر نموذجًا للمتابعة.")
          : t("No model for this tool is enabled.", "لا يوجد نموذج متاح لهذه الأداة حاليًا.")}</p>}
        {summary.projects.length > 0 && <section className="section studio-grid">
          <form className="panel form-stack" onSubmit={review} onChange={resetQuote}>
            <fieldset className="form-stack studio-fields" disabled={pending && !!(batch || offer)}>
              <label>{t("Project", "المشروع")}
                <select value={projectId} onChange={(event) => {context.current.project=event.target.value;setProject(event.target.value);setReuse(false);setConsent(false);}}>
                  {summary.projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label>{t("Model", "النموذج")}
                <select value={valid?chosen:""} onChange={event=>{
                  const id=event.target.value;
                  if(!isModel(id) || !eligible.includes(id)) return;
                  selection.current=id;
                  setModel(id);
                  setBlocked(false);
                  setConsent(false);
                  setReuse(false);
                  setReference(undefined);
                }}>
                  {!valid && <option value="" disabled>{t("Choose a model","اختر نموذجًا")}</option>}
                  {eligible.map((id) => <option key={id} value={id}>{models[id].label}</option>)}
                </select>
              </label>
              {needsPrompt(chosen) && (studio==="Image" ? <>
                <label>{t("Prompt", "الوصف")}<textarea name="prompt" required maxLength={1800} rows={5}
                  dir="auto" value={imagePrompt} onChange={e=>setImagePrompt(e.target.value)}/></label>
                <PromptEnhancer key={projectId} locale={locale} prompt={imagePrompt} limit={1800}
                  onApply={text=>{resetQuote();setImagePrompt(text);}}/>
              </> : <label>{t("Prompt", "الوصف")}<textarea name="prompt" required maxLength={1800} rows={5} defaultValue={draft?.prompt} /></label>)}
              {models[chosen].ratios.length > 1 ? <label>{t("Aspect ratio", "نسبة الأبعاد")}
                <select name="ratio" defaultValue={models[chosen].ratios.find((ratio) => ratio === draft?.ratio)}>{models[chosen].ratios.map((ratio) => <option key={ratio}>{ratio}</option>)}</select>
              </label> : <input type="hidden" name="ratio" value={models[chosen].ratios[0]} />}
              {advancedCapabilities[chosen].seed && <label>{t("Seed (optional)", "Seed (اختياري)")}<input name="seed" type="number" min={0} max={2147483647} inputMode="numeric" /><small>{t("Same seed + prompt = repeatable result.", "نفس الـ seed والوصف = نتيجة قابلة للتكرار.")}</small></label>}
              {advancedCapabilities[chosen].negative && <label>{t("Negative prompt", "الوصف السلبي")}<textarea name="negativePrompt" rows={2} maxLength={500} placeholder={t("blur, text, watermark", "ضبابية، نص، علامة مائية")} /></label>}
              {models[chosen].reference && <>
                <label>{t("Reference image", "الصورة المرجعية")}<input name="reference" type="file" accept="image/png" required onChange={() => {setReference(undefined);setConsent(false);}} />
                  <small>{t("PNG, up to 1024 × 1024 and 2 MB.", "PNG لحد ١٠٢٤ × ١٠٢٤ و٢ ميجابايت.")}</small></label>
                <label className="check-label"><input type="checkbox" name="consent" required checked={consent} onChange={e=>setConsent(e.target.checked)} />
                  {summary.mode === "sandbox" ? t("Store the image in my private test workspace.", "احفظ الصورة في مساحة الاختبار الخاصة بيا.")
                    : t("Send this reference to the model provider when I confirm.", "ابعث الصورة للمزود لما أأكد الطلب.")}</label>
              </>}
              {models[chosen].kind === "Video" && <small>{t("Approximately 5 seconds · 480p", "حوالي ٥ ثوانٍ · 480p")}</small>}
              <button className="button primary" disabled={pending || !valid || !!batch}><Sparkles size={16} />{t("Review quote", "راجع عرض التكلفة")}</button>
            </fieldset>
          </form>
          <section className="panel form-stack" aria-label={t("Quote", "عرض التكلفة")}>
            <h2>{t("Quote", "عرض التكلفة")}</h2>
            {valid && models[chosen].reference && !batch && <label className="check-label">
              <input type="checkbox" checked={reuse} onChange={e=>setReuse(e.target.checked)} />
              {t("Allow the saved reference for the request I reopen.", "أوافق على استخدام الصورة المحفوظة للطلب الذي أعيد فتحه.")}
            </label>}
            {valid && batch ? <>
              <p role="status">{t("Accepted requests", "الطلبات المقبولة")} · {3-remaining.length}/3</p>
              <p dir="auto" className="prompt-output">{batch.prompt}</p>
              {batch.negativePrompt && <p>{t("Negative prompt","الوصف السلبي")} · <bdi>{batch.negativePrompt}</bdi></p>}
              <p>{models[chosen].label} · {batch.ratio} · {t("Seeds","البذور")} <bdi>{batch.items.map(i=>i.seed).join(", ")}</bdi></p>
              {unavailable ? <p role="alert">{recoveryHint}</p> : interruption && <div role="status">
                <p>{t("Submission interrupted. Check Recent jobs for generation progress.",
                  "توقف إرسال المجموعة. تابع حالة التوليد في الطلبات الأخيرة.")}</p>
                {resolved ? <p>{t("The server confirmed acceptance after the response was lost.",
                  "أكّد الخادم قبول الطلب بعد انقطاع الرد.")}</p>
                  : stage==="expired" ? <p>{t("A quote expired or is unavailable. Review remaining quotes and confirm again.",
                    "انتهت صلاحية أحد العروض أو لم يعد متاحًا. راجع العروض المتبقية وأكّد مجددًا.")}</p>
                  : <p>{errors[interruption.code] && interruption.code!=="unavailable"
                    ? t(...errors[interruption.code])
                    : t("The last submission is unconfirmed. Resume safely with the same request IDs.",
                      "لم يتأكد قبول الطلب الأخير. استأنف بأمان باستخدام معرّفات الطلبات نفسها.")}</p>}
              </div>}
              {!unavailable && (stage==="expired" ? <button className="button primary" disabled={pending} onClick={()=>prepare(batch.id,batchConsent.current)}>
                {t("Review remaining quotes","راجع العروض المتبقية")}</button>
                : remaining.length>0 && <button className="button primary" disabled={pending} onClick={queueVariations}>
                  {stage==="interrupted"?t("Resume batch","استأنف المجموعة"):t("Confirm variations","أكّد التنويعات")}
                  {" · "}{t("Up to","بحد أقصى")} {number.format(remaining.reduce((sum,i)=>sum+i.credits,0))} {t("credits","رصيد")}
                </button>)}
              <button className="button secondary" disabled={pending} onClick={resetQuote}>
                {remaining.length?t("Back to form","العودة للنموذج"):t("New request","طلب جديد")}</button>
            </> : valid && offer ? <>
              <p>{number.format(offer.credits)} {t("credits", "رصيد")} · {t("Expires", "ينتهي")} {new Date(offer.expiresAt).toLocaleTimeString(locale)}</p>
              <button className="button primary" type="button" disabled={pending || summary.credits.available < offer.credits} onClick={() => void action(async () => {
                const at=version.current;
                await api(scope,"/api/generation", { action: "submit", quoteId: offer.id, idempotencyKey: offer.idempotencyKey });
                if(at!==version.current) return;
                setOffer(undefined);
                setMessage(t("Request queued.", "تمت إضافة الطلب للطابور."));
                await refresh();
              })}>{t("Confirm and queue", "أكّد وأرسل للطابور")}</button>
              {offer.variations && advancedCapabilities[chosen].seed &&
                <button className="button secondary" type="button" disabled={pending} onClick={()=>prepare(offer.id,offer.consent)}>
                  {t("Review 3 variations","راجع ٣ تنويعات")}</button>}
            </> : <p>{t("Review a quote before reserving credits.", "راجع عرض التكلفة قبل حجز الرصيد.")}</p>}
            {valid && !batch && saved.some(b=>!b.recoverable || b.id===refused) && <p role="status">
              {t("An earlier batch is no longer recoverable. Check Recent jobs before starting another.",
                "تعذّر استعادة مجموعة سابقة. راجع الطلبات الأخيرة قبل بدء مجموعة جديدة.")}</p>}
            {valid && !batch && saved.filter(b=>b.recoverable && b.id!==refused).map(b=><button key={b.id} className="button secondary" disabled={pending}
              onClick={()=>prepare(b.id,reuse)}>
              {t("Review saved batch","راجع المجموعة المحفوظة")} · {b.accepted}/3 · {new Date(b.createdAt).toLocaleString(locale)}
            </button>)}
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
                {(job.state==="failed" || job.state==="canceled") && valid && job.modelId===chosen && job.projectId===projectId &&
                  <button className="button secondary" disabled={pending || !!batch}
                  onClick={() => void action(async () => {
                    const at=version.current;
                    const next=await api<QuoteSummary>(scope,"/api/generation",{action:"retry",jobId:job.id,referenceConsent:reuse});
                    if(at!==version.current) return;
                    setOffer({...next,idempotencyKey:crypto.randomUUID(),variations:false,consent:reuse});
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
