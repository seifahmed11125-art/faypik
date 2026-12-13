import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Clapperboard, Code2, Globe2, Layers3, ScanLine, ShieldCheck, Sparkles, Wallet, WandSparkles } from "lucide-react";
import { availableModels, catalogueModels } from "../lib/models";
import { CreativeGallery } from "./creative-gallery";
import { CompareSlider } from "./compare-slider";
import { plans } from "../lib/pricing";
import { href, home, pick, type Locale } from "../lib/routes";

/**
 * Public marketing home. Deliberately outside the workspace shell so the product has a real front
 * door, search metadata and a clear explanation of the pricing model.
 */
export function Landing({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const otherLocale = locale === "en" ? "ar" : "en";
  const available = availableModels.length;
  const planned = catalogueModels.length;

  const steps = [
    [t("Describe or drop a reference", "اكتب الوصف أو ارفع مرجعًا"), t("Start from a prompt, a product photo or a reference you already own.", "ابدأ بوصف نصي أو صورة منتج أو مرجع تملكه.")],
    [t("See the credit price first", "شوف سعر الرصيد الأول"), t("Every run shows its model, credits and limits before you confirm. No surprise bills.", "كل تشغيل يعرض الموديل والرصيد والحدود قبل التأكيد، بدون فواتير مفاجئة.")],
    [t("Keep it in one workspace", "احفظ كل حاجة في مساحة واحدة"), t("Projects, drafts, private files and results stay together for the next iteration.", "المشاريع والمسودات والملفات والنتائج في مكان واحد للتعديل التالي.")],
  ] as const;

  const values = [
    [Wallet, t("Transparent credits", "أرصدة واضحة"), t("One credit is $0.01 of listed value. The price of every model is published before it runs, and credits don't expire on a paid plan.", "الرصيد = ٠٫٠١ دولار من القيمة المعلنة. سعر كل موديل معلن قبل التشغيل، والأرصدة لا تنتهي في الباقة المدفوعة.")],
    [Globe2, t("Arabic-first, not translated", "عربي أولًا، مش ترجمة"), t("RTL layouts, Arabic microcopy written as a native experience, and EGP pricing for local purchasing power.", "واجهات من اليمين لليسار، ونصوص عربية مكتوبة أصلًا، وأسعار بالجنيه المصري تناسب القوة الشرائية.")],
    [Layers3, t("Model choice, honestly labelled", "اختيار الموديل بصدق"), t(`Only ${available} models are connected today. The other ${planned} are a catalogue, marked clearly until rights and costs are verified.`, `${available} موديلًا فقط متصل اليوم. الباقي (${planned}) دليل مرشحين معلَّم بوضوح حتى يتم التحقق من الحقوق والتكلفة.`)],
    [ShieldCheck, t("Private by default", "خصوصية افتراضية"), t("Uploads and results live in private storage with short-lived signed links and workspace-scoped access.", "الملفات والنتائج في تخزين خاص بروابط موقّعة قصيرة الأجل ووصول مقصور على مساحة العمل.")],
  ] as const;

  return (
    <div className="landing">
      <header className="landing-nav">
        <Link className="wordmark" href={home(locale)} aria-label="filuma">
          <Image className="brand-symbol" src="/brand/icon-color.png" alt="" width={30} height={30} unoptimized />
          <span className="brand-wordmark">filuma</span>
        </Link>
        <nav aria-label={t("Main navigation", "التنقل الرئيسي")}>
          <a href="#how">{t("How it works", "كيف يعمل")}</a>
          <Link href={href(locale, "models")}>{t("Models", "النماذج")}</Link>
          <Link href={href(locale, "pricing")}>{t("Pricing", "الأسعار")}</Link>
          <a href="#faq">{t("FAQ", "أسئلة")}</a>
        </nav>
        <div className="landing-actions">
          <Link className="language" href={home(otherLocale)} hrefLang={otherLocale} lang={otherLocale} aria-label={t("العربية — switch language", "English — switch language")}>
            <Globe2 size={16} /><span>{t("العربية", "English")}</span>
          </Link>
          <Link className="button primary" href={href(locale, "account")}>{t("Open workspace", "ادخل مساحة العمل")}<ArrowRight size={16} className="directional" /></Link>
        </div>
      </header>

      <main id="main">
        <section className="landing-hero">
          <div className="landing-copy">
            <p className="eyebrow"><Sparkles size={15} />{t("Creative AI workspace", "مساحة عمل إبداعية بالذكاء الاصطناعي")}</p>
            <h1>{t("Create beyond", "ابتكر أبعد")}<br /><em>{t("vision.", "مما تتخيل.")}</em></h1>
            <p className="landing-lede">{t("Image and video generation, private references and project history in one bilingual workspace — with the credit cost of every run shown before you spend it.", "توليد صور وفيديو ومراجع خاصة وسجل مشاريع في مساحة عمل واحدة بالعربية والإنجليزية — مع عرض تكلفة كل تشغيل بالرصيد قبل الصرف.")}</p>
            <div className="landing-cta">
              <Link className="button primary" href={href(locale, "account")}>{t("Start free with 100 credits", "ابدأ مجانًا بـ ١٠٠ رصيد")}</Link>
              <Link className="button secondary" href={href(locale, "models")}>{t("See what is available", "شوف المتاح")}</Link>
            </div>
            <p className="landing-note"><Check size={15} />{t("Private beta. Checkout opens after merchant approval — nothing is charged today.", "بيتا خاصة. الدفع يفتح بعد اعتماد التاجر — مفيش أي تحصيل دلوقتي.")}</p>
          </div>
          <div className="hero-stage" aria-hidden="true">
            <div className="stage-glow" />
            <div className="stage-main">
              <Image src="/art/concept-3.avif" alt="" fill sizes="(max-width: 900px) 92vw, 40vw" preload unoptimized />
              <span className="stage-tag">{t("Editorial · Architecture", "تحريري · عمارة")}</span>
            </div>
            <div className="stage-float">
              <Image src="/art/concept-2.webp" alt="" width={54} height={54} />
              <div>
                <small>{t("Prompt", "البرومبت")}</small>
                <p>{t("Amber glass bottle on wet stone, golden hour", "زجاجة عنبر على حجر مبلل، ساعة ذهبية")}</p>
                <span>50 {t("credits", "رصيد")}</span>
              </div>
            </div>
            <div className="stage-row">
              {["/art/concept-1.webp", "/art/concept-5.webp", "/art/concept-4.webp"].map((src) => (
                <span key={src}><Image src={src} alt="" fill sizes="80px" /></span>
              ))}
            </div>
            <div className="stage-chip"><strong>5</strong><span>{t("models live", "موديل متصل")}</span></div>
          </div>
        </section>

        <section className="landing-strip" aria-label={t("Product principles", "مبادئ المنتج")}>
          {[
            [t("Price before run", "السعر قبل التشغيل"), t("Quoted credits, no hidden metering.", "رصيد معلن بدون قياس خفي.")],
            [t("USD and EGP", "دولار وجنيه"), t("EGP is a regional price, not an FX markup.", "الجنيه سعر إقليمي، مش هامش تحويل.")],
            [t("Export your work", "نزّل أعمالك"), t("JSON account export and downloadable results.", "تصدير بيانات الحساب وتنزيل النتائج.")],
          ].map(([title, detail]) => <div key={title}><Check size={16} /><div><strong>{title}</strong><small>{detail}</small></div></div>)}
        </section>

        <section className="landing-section">
          <div className="landing-heading">
            <h2>{t("Creative directions, not one template", "اتجاهات إبداعية، مش قالب واحد")}</h2>
            <p>{t("Fashion, product, architecture, packaging — the workspace adapts to the brief instead of repeating one look.", "أزياء ومنتج وعمارة وتغليف — مساحة العمل تتكيف مع الفكرة بدل تكرار شكل واحد.")}</p>
          </div>
          <CreativeGallery locale={locale} />
        </section>

        <section className="landing-section" id="how">
          <div className="landing-heading">
            <h2>{t("From brief to asset in three steps", "من الفكرة للأصل في ٣ خطوات")}</h2>
            <p>{t("No model catalogue to decode, no credit maths to reverse-engineer.", "بدون دليل موديلات معقّد، وبدون حسابات رصيد معكوسة.")}</p>
          </div>
          <div className="landing-steps">
            {steps.map(([title, detail], index) => <article key={title}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <h3>{title}</h3>
              <p>{detail}</p>
            </article>)}
          </div>
        </section>

        <section className="landing-section">
          <div className="landing-heading">
            <h2>{t("Built for people who bill for creative work", "مبنيّ لمن يبيع عمله الإبداعي")}</h2>
            <p>{t("Not a toy generator. A workspace with costs, limits and records.", "مش مولّد تجريبي، بل مساحة عمل بتكاليف وحدود وسجلات.")}</p>
          </div>
          <div className="landing-values">
            {values.map(([Icon, title, detail]) => <article key={title}>
              <span className="tool-icon"><Icon size={20} /></span>
              <h3>{title}</h3>
              <p>{detail}</p>
            </article>)}
          </div>
        </section>

        <section className="landing-section">
          <div className="landing-heading">
            <h2>{t("Connected today", "المتصل اليوم")}</h2>
            <p>{t("Each model below runs through the same quote, ledger and private storage path.", "كل موديل هنا يمر بنفس مسار العرض والرصيد والتخزين الخاص.")}</p>
          </div>
          <div className="landing-models">
            {availableModels.map((model) => <article key={model.key}>
              <strong>{model.name}</strong>
              <small>{model.developer} · {model.kind === "Image" ? t("Image", "صور") : t("Video", "فيديو")}</small>
              <span className="model-status" data-status="available">{t("Available now", "متاح الآن")}</span>
            </article>)}
          </div>
          <div className="landing-inline-actions">
            <Link className="button secondary" href={href(locale, "models")}>{t(`Browse ${available + planned} documented models`, `تصفّح ${available + planned} موديلًا موثّقًا`)}</Link>
          </div>
        </section>

        <section className="landing-section">
          <div className="landing-heading">
            <h2>{t("Tools, with an honest label", "أدوات بوسم صادق")}</h2>
            <p>{t("Available means it works end to end. Planned means it is not built yet — and we say so.", "«متاح» يعني يعمل من البداية للنهاية، و«مخطط» يعني لم يُبنَ بعد — ونقولها صراحة.")}</p>
          </div>
          <ul className="landing-tools">
            {([
              { Icon: Clapperboard, name: ["Text to video", "نص إلى فيديو"], ready: true },
              { Icon: Sparkles, name: ["Text to image", "نص إلى صورة"], ready: true },
              { Icon: ScanLine, name: ["Background removal", "إزالة الخلفية"], ready: true },
              { Icon: WandSparkles, name: ["Image upscaling", "رفع دقة الصورة"], ready: true },
              { Icon: Layers3, name: ["Image to image", "صورة إلى صورة"], ready: true },
              { Icon: Code2, name: ["Generative fill & inpainting", "الملء التوليدي والتعديل الموضعي"], ready: false },
              { Icon: Globe2, name: ["Arabic typography engine", "محرك الطباعة العربية"], ready: false },
              { Icon: Wallet, name: ["Brand kit & campaigns", "هوية العلامة والحملات"], ready: false },
            ] as const).map(({ Icon, name, ready }) => <li key={name[0]} data-ready={ready}>
              <span className="tool-icon"><Icon size={18} /></span>
              <span>{t(name[0], name[1])}</span>
              <small>{ready ? t("Available", "متاح") : t("Planned", "مخطط")}</small>
            </li>)}
          </ul>
        </section>

        <section className="landing-section">
          <div className="landing-heading">
            <h2>{t("See the edit, not a promise", "شوف التعديل، مش وعد")}</h2>
            <p>{t("Drag the handle to compare a rebuild against a degraded copy. This illustrates the interaction; it is not a model benchmark.", "اسحب المقبض لمقارنة إعادة البناء بنسخة منخفضة الجودة. ده توضيح للتفاعل، مش قياس للنموذج.")}</p>
          </div>
          <CompareSlider src="/art/concept-5.webp"
            before={t("Degraded", "منخفضة")} after={t("Rebuilt", "معاد بناؤه")}
            caption={t("Illustration of the upscaling interaction using the project's concept artwork.", "توضيح لتفاعل رفع الدقة باستخدام أعمال المشروع الأصلية.")}
            locale={locale} />
        </section>

        <section className="landing-section" id="pricing">
          <div className="landing-heading">
            <h2>{t("Pricing that survives your invoice", "أسعار تصمد أمام الفاتورة")}</h2>
            <p>{t("USD is the base price. EGP is set for local purchasing power. No unlimited plan.", "الدولار هو السعر الأساسي، والجنيه مُحدد للقوة الشرائية المحلية. مفيش باقة غير محدودة.")}</p>
          </div>
          <div className="landing-plans">
            {plans.map((plan) => <article key={plan.id} className={plan.id === "creator" ? "featured" : undefined}>
              <h3>{pick(locale, plan.name[0], plan.name[1])}</h3>
              <div className="landing-price"><strong>{plan.usd === 0 ? "$0" : `$${plan.usd}`}</strong><small>{t("per month", "شهريًا")}</small></div>
              <p>{plan.usd === 0 ? t("100 welcome credits, one time", "١٠٠ رصيد ترحيبي لمرة واحدة") : t(`${plan.credits.toLocaleString("en-US")} credits`, `${plan.credits.toLocaleString("en-US")} رصيد`)}</p>
              <small>{plan.egp === 0 ? t("No card required", "بدون بطاقة") : `${plan.egp.toLocaleString("en-US")} ${t("EGP", "جنيه")}`}</small>
            </article>)}
          </div>
          <div className="landing-inline-actions">
            <Link className="button primary" href={href(locale, "pricing")}>{t("Compare plans and credits", "قارن الباقات والأرصدة")}</Link>
          </div>
        </section>

        <section className="landing-section landing-arabic">
          <div>
            <p className="eyebrow"><Globe2 size={15} />{t("العربية", "Arabic")}</p>
            <h2>{t("An Arabic creative experience, not a translated menu", "تجربة إبداعية عربية، مش قائمة مترجمة")}</h2>
            <p>{t("Right-to-left layouts, Arabic number and date formatting, Egyptian-friendly microcopy and EGP checkout. Arabic typography inside generated images is the next milestone — we will not claim it before it works.", "واجهات من اليمين لليسار، وتنسيق أرقام وتواريخ عربي، ونصوص قريبة من المستخدم المصري، ودفع بالجنيه. الطباعة العربية داخل الصور المولّدة هي المرحلة القادمة — ومش هنتحقق منها قبل ما تعمل فعليًا.")}</p>
            <Link className="button secondary" href={`/${locale === "en" ? "ar" : "en"}/pricing`}>{t("العربية", "English")}</Link>
          </div>
        </section>

        <section className="landing-section" id="faq">
          <div className="landing-heading"><h2>{t("Questions we would ask too", "أسئلة كنا هنطرحها")}</h2></div>
          <div className="landing-faq">
            {[
              [t("What does one credit cost?", "بكام الرصيد الواحد؟"), t("One credit equals $0.01 of listed value. A model's credit price is its provider cost with a published markup, rounded up.", "الرصيد = ٠٫٠١ دولار من القيمة المعلنة، وسعر الموديل هو تكلفة المزود مع هامش معلن ومقرّب لأعلى.")],
              [t("Is there an unlimited plan?", "فيه باقة غير محدودة؟"), t("No. Unlimited generation at these model costs is a loss, and it hides throttling in the terms. We publish limits instead.", "لا. التوليد غير المحدود بالتكاليف دي خسارة، وبيخفي تخفيض السرعة في الشروط. إحنا بنعلن الحدود بدلًا من ذلك.")],
              [t("Can I use results commercially?", "أقدر أستخدم النتائج تجاريًا؟"), t("Paid plans include a commercial licence for outputs you generate, subject to the provider's terms for the selected model.", "الباقات المدفوعة تشمل ترخيصًا تجاريًا للمخرجات، وفق شروط المزود للموديل المختار.")],
              [t("Why are most catalogued models disabled?", "ليه أغلب النماذج معلّلة؟"), t("Availability, resale rights, geography and cost must be verified per model. Until then they are labelled as a catalogue, not as products.", "التوافر وحقوق إعادة التقديم والنطاق الجغرافي والتكلفة لازم تتحقق لكل موديل. ولهذا تُعرض كدليل، لا كمنتجات.")],
              [t("When does paid checkout open?", "الدفع يفتح إمتى؟"), t("After the Egyptian merchant account and the provider agreement are approved. The beta runs on sandbox generation and a welcome credit grant.", "بعد اعتماد حساب التاجر المصري واتفاق المزود. البيتا تعمل على توليد تجريبي ومنحة رصيد ترحيبية.")],
            ].map(([question, answer]) => <details key={String(question)}>
              <summary>{question}</summary><p>{answer}</p>
            </details>)}
          </div>
        </section>

        <section className="landing-final">
          <h2>{t("Bring your next brief here.", "هات فكرتك الجديدة هنا.")}</h2>
          <p>{t("Open the workspace, start with 100 credits and see the price of every run before you spend it.", "ادخل مساحة العمل، ابدأ بـ ١٠٠ رصيد، وشوف سعر كل تشغيل قبل ما تصرفه.")}</p>
          <Link className="button primary" href={href(locale, "account")}>{t("Start free", "ابدأ مجانًا")}</Link>
        </section>
      </main>

      <footer className="landing-footer">
        <div>
          <Link className="wordmark" href={home(locale)} aria-label="filuma">
            <Image className="brand-symbol" src="/brand/icon-color.png" alt="" width={26} height={26} unoptimized />
            <span className="brand-wordmark">filuma</span>
          </Link>
          <p>{t("Creative AI workspace. Private beta.", "مساحة عمل إبداعية بالذكاء الاصطناعي. بيتا خاصة.")}</p>
        </div>
        <nav aria-label={t("Footer", "تذييل")}>
          <Link href={href(locale, "models")}>{t("Models", "النماذج")}</Link>
          <Link href={href(locale, "pricing")}>{t("Pricing", "الأسعار")}</Link>
          <Link href={href(locale, "privacy")}>{t("Privacy", "الخصوصية")}</Link>
          <Link href={href(locale, "terms")}>{t("Terms", "الشروط")}</Link>
          <Link href={href(locale, "refunds")}>{t("Refunds", "الاسترداد")}</Link>
        </nav>
        <small>© {new Date().getFullYear()} filuma</small>
      </footer>
    </div>
  );
}
