import type { Preview } from "../lib/server/fx";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, Check, Clapperboard, Code2, Globe2, Layers3, ScanLine, ShieldCheck, Sparkles, Wallet, WandSparkles,
} from "lucide-react";
import { availableModels, catalogueModels } from "../lib/models";
import { modelCredits } from "../lib/pricing";
import type { ModelId } from "../lib/generation";
import { href, home, pick, type Locale } from "../lib/routes";
import { CompareSlider } from "./compare-slider";
import { CreativeGallery } from "./creative-gallery";
import { HeroStage } from "./hero-stage";
import { LandingPricing } from "./landing-pricing";
import { LandingStudioDemo } from "./landing-studio-demo";

/**
 * Public marketing home. Deliberately outside the workspace shell so the product has a cinematic
 * front door, transparent pricing math, interactive workflow demos and bilingual parity.
 */
export function Landing({ locale, fx }: { locale: Locale; fx:Preview }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const otherLocale = locale === "en" ? "ar" : "en";
  const available = availableModels.length;
  const planned = catalogueModels.length;

  const steps = [
    [
      t("Describe or drop a reference", "اكتب الوصف أو ارفع مرجعًا"),
      t("Start from a prompt, a product photo or a private reference you already own.", "ابدأ بوصف نصي أو صورة منتج أو مرجع خاص تملكه."),
    ],
    [
      t("See the credit price first", "شوف سعر الرصيد الأول"),
      t("Every run shows its model, credits and limits before you confirm. No surprise bills.", "كل تشغيل يعرض الموديل والرصيد والحدود قبل التأكيد، بدون فواتير مفاجئة."),
    ],
    [
      t("Keep it in one workspace", "احفظ كل حاجة في مساحة واحدة"),
      t("Projects, drafts, private files and results stay together for the next iteration.", "المشاريع والمسودات والملفات والنتائج في مكان واحد للتعديل التالي."),
    ],
  ] as const;

  const values = [
    [
      Wallet,
      t("Transparent credits", "أرصدة واضحة"),
      t("One credit is $0.01 of listed value. Check the credit calculator for estimates and current balance rules.", "الرصيد = ٠٫٠١ دولار من القيمة المعلنة. راجع حاسبة الرصيد للتقديرات وقواعد الاحتفاظ بالرصيد."),
    ],
    [
      Globe2,
      t("Arabic-first, not translated", "عربي أولًا، مش ترجمة"),
      t("Native RTL layouts, Egyptian-friendly Arabic microcopy, and EGP estimates based on USD prices.", "واجهات من اليمين لليسار، ونصوص عربية مكتوبة أصلًا، ومقابل تقديري بالجنيه المصري لأسعار الدولار."),
    ],
    [
      Layers3,
      t("Model choice, honestly labelled", "اختيار الموديل بصدق"),
      t(`Only ${available} models are connected today. The other ${planned} sit in a clearly marked catalogue until verified.`, `${available} موديلًا فقط متصل اليوم. الباقي (${planned}) في دليل معلَّم بوضوح حتى التحقق من الحقوق والتكلفة.`),
    ],
    [
      ShieldCheck,
      t("Private by default", "خصوصية افتراضية"),
      t("Uploads and outputs stay in private storage with short-lived signed URLs and workspace-scoped access.", "الملفات والنتائج في تخزين خاص بروابط موقّعة قصيرة الأجل ووصول مقصور على مساحة العمل."),
    ],
  ] as const;

  const tools = [
    { Icon: Clapperboard, name: ["Text to video", "نص إلى فيديو"], ready: true },
    { Icon: Sparkles, name: ["Text to image", "نص إلى صورة"], ready: true },
    { Icon: ScanLine, name: ["Background removal", "إزالة الخلفية"], ready: true },
    { Icon: WandSparkles, name: ["Image upscaling", "رفع دقة الصورة"], ready: true },
    { Icon: Layers3, name: ["Image to image", "صورة إلى صورة"], ready: true },
    { Icon: Code2, name: ["Generative fill & inpainting", "الملء التوليدي والتعديل الموضعي"], ready: false },
    { Icon: Globe2, name: ["Arabic typography engine", "محرك الطباعة العربية"], ready: false },
    { Icon: Wallet, name: ["Brand kit & campaigns", "هوية العلامة والحملات"], ready: false },
  ] as const;

  return (
    <div className="landing">
      <header className="landing-nav">
        <Link className="wordmark" href={home(locale)} aria-label="filuma">
          <Image className="brand-symbol" src="/brand/icon-color.png" alt="" width={30} height={30} unoptimized />
          <span className="brand-wordmark">filuma</span>
        </Link>
        <nav aria-label={t("Main navigation", "التنقل الرئيسي")}>
          <a href="#studio-demo">{t("Studio", "الاستوديو")}</a>
          <a href="#how">{t("Workflow", "كيف يعمل")}</a>
          <Link href={href(locale, "models")}>{t("Models", "النماذج")}</Link>
          <Link href={href(locale, "pricing")}>{t("Pricing", "الأسعار")}</Link>
          <a href="#faq">{t("FAQ", "أسئلة")}</a>
        </nav>
        <div className="landing-actions">
          <Link
            className="language"
            href={home(otherLocale)}
            hrefLang={otherLocale}
            lang={otherLocale}
            aria-label={t("العربية — switch language", "English — switch language")}
          >
            <Globe2 size={15} />
            <span className="lang-full">{t("العربية", "English")}</span>
            <span className="lang-short" aria-hidden="true">{t("ع", "EN")}</span>
          </Link>
          <Link className="button primary" href={href(locale, "account")}>
            <span>{t("Open workspace", "ادخل مساحة العمل")}</span>
            <ArrowRight size={15} className="directional" />
          </Link>
        </div>
      </header>

      <main id="main">
        <section className="landing-hero">
          <div className="landing-copy">
            <p className="eyebrow">
              <Sparkles size={14} />
              <span>{t("Creative AI studio · Private beta", "استوديو إبداعي بالذكاء الاصطناعي · بيتا خاصة")}</span>
            </p>
            <h1>
              {t("Create beyond", "ابتكر أبعد")}
              <br />
              <em>{t("vision.", "مما تتخيل.")}</em>
            </h1>
            <p className="landing-lede">
              {t(
                "Image and video generation, private references and project history in one bilingual workspace — with the credit cost of every run shown before you spend it.",
                "توليد صور وفيديو ومراجع خاصة وسجل مشاريع في مساحة عمل واحدة بالعربية والإنجليزية — مع عرض تكلفة كل تشغيل بالرصيد قبل الصرف."
              )}
            </p>
            <div className="landing-cta">
              <Link className="button primary button-lg" href={href(locale, "tools", {section:"free"})}>
                {t("Explore free tools", "استكشف الأدوات المجانية")}
              </Link>
              <Link className="button secondary button-lg" href={href(locale, "models")}>
                {t("See what is available", "شوف المتاح")}
              </Link>
            </div>
            <p className="landing-note">
              <Check size={14} />
              <span>
                {t(
                  "Private beta. Checkout opens after merchant approval — nothing is charged today.",
                  "بيتا خاصة. الدفع يفتح بعد اعتماد التاجر — مفيش أي تحصيل دلوقتي."
                )}
              </span>
            </p>
          </div>
          <HeroStage locale={locale} />
        </section>

        <section className="landing-ribbon" aria-label={t("Product principles", "مبادئ المنتج")}>
          <div>
            <span className="ribbon-metric mono">$0.01</span>
            <div>
              <strong>{t("Price before run", "السعر قبل التشغيل")}</strong>
              <small>{t("Quoted credits, zero hidden metering.", "رصيد معلن قبل التأكيد بدون قياس خفي.")}</small>
            </div>
          </div>
          <div>
            <span className="ribbon-metric">USD · EGP</span>
            <div>
              <strong>{t("One USD price", "سعر موحّد بالدولار")}</strong>
              <small>{t("See the estimated equivalent in EGP.", "اعرف المقابل التقريبي بالجنيه.")}</small>
            </div>
          </div>
          <div>
            <span className="ribbon-metric">100%</span>
            <div>
              <strong>{t("Export your work", "نزّل أعمالك")}</strong>
              <small>{t("Private signed links & full JSON account export.", "روابط موقّعة خاصة وتصدير كامل لبياناتك.")}</small>
            </div>
          </div>
        </section>

        <section className="landing-section">
          <div className="landing-heading">
            <span className="section-kicker">{t("Editorial showcase", "معرض الاتجاهات")}</span>
            <h2>{t("Creative directions, not one template", "اتجاهات إبداعية، مش قالب واحد")}</h2>
            <p>
              {t(
                "Fashion, product, architecture, 3D — the workspace adapts to your brief instead of forcing one aesthetic.",
                "أزياء ومنتج وعمارة وتصميم ثلاثي الأبعاد — مساحة العمل تتكيف مع الفكرة بدل تكرار شكل واحد."
              )}
            </p>
          </div>
          <CreativeGallery locale={locale} />
        </section>

        <section className="landing-section" id="studio-demo">
          <div className="landing-heading">
            <span className="section-kicker">{t("Interactive workbench", "تجربة تفاعلية")}</span>
            <h2>{t("Preview the brief, frame and estimated cost", "جرّب الفكرة والمقاس والسعر قبل التشغيل")}</h2>
            <p>
              {t(
                "Switch visual directions, compare connected engines and inspect aspect framing with transparent pre-run credit math.",
                "بدّل الاتجاهات البصرية وقارن الموديلات المتصلة والمقاسات مع حساب الرصيد بشفافية كاملة."
              )}
            </p>
          </div>
          <LandingStudioDemo locale={locale} />
        </section>

        <section className="landing-section">
          <div className="landing-heading">
            <span className="section-kicker">{t("Precision editing", "تحرير دقيق")}</span>
            <h2>{t("See the edit, not a promise", "شوف التعديل، مش وعد")}</h2>
            <p>
              {t(
                "Drag the handle to compare a sharp rebuild against a degraded copy. Illustrates the AuraSR interaction without pretending it is live output.",
                "اسحب المقبض لمقارنة إعادة البناء بنسخة منخفضة الجودة. توضيح لتفاعل AuraSR بدون ادعاء مخرجات حية."
              )}
            </p>
          </div>
          <CompareSlider
            src="/art/concept-5.avif"
            before={t("Degraded", "منخفضة")}
            after={t("Rebuilt", "معاد بناؤه")}
            caption={t(
              "Illustration of the upscaling interaction using the project's concept artwork.",
              "توضيح لتفاعل رفع الدقة باستخدام أعمال المشروع الأصلية."
            )}
            locale={locale}
          />
        </section>

        <section className="landing-section" id="models">
          <div className="landing-heading-row">
            <div className="landing-heading">
              <span className="section-kicker">{t("Live adapters", "النماذج المتصلة")}</span>
              <h2>{t("Connected today", "المتصل اليوم")}</h2>
              <p>
                {t(
                  "Each engine below runs through one server quote, ledger reservation and private storage pipeline.",
                  "كل موديل هنا يمر بنفس مسار التسعير وحجز الرصيد والتخزين الخاص."
                )}
              </p>
            </div>
            <Link className="button secondary" href={href(locale, "models")}>
              <span>{t(`Browse ${available + planned} documented models`, `تصفّح ${available + planned} موديلًا موثّقًا`)}</span>
              <ArrowUpRight size={15} className="directional" />
            </Link>
          </div>

          <div className="engine-rail">
            {availableModels.map((model) => {
              const credits = modelCredits[model.key as ModelId];
              return (
                <article key={model.key} className="engine-row">
                  <div className="engine-id">
                    <strong>{model.name}</strong>
                    <small>{model.developer}</small>
                  </div>
                  <span className="engine-kind">
                    {model.kind === "Image" ? t("Image", "صور") : t("Video", "فيديو")} · {model.usage}
                  </span>
                  <span className="engine-credits mono">
                    {credits} {t("credits", "رصيد")}
                  </span>
                  <span className="model-status" data-status="available">
                    {t("Available now", "متاح الآن")}
                  </span>
                </article>
              );
            })}
          </div>

          <div className="tools-ledger">
            <div className="tools-ledger-head">
              <h3>{t("Tools, with an honest label", "أدوات بوسم صادق")}</h3>
              <p>
                {t(
                  "Available means tested end to end. Planned means not built yet — and labelled as such.",
                  "«متاح» يعني يعمل من البداية للنهاية، و«مخطط» يعني لم يُبنَ بعد — ونقولها صراحة."
                )}
              </p>
            </div>
            <ul className="landing-tools">
              {tools.map(({ Icon, name, ready }) => (
                <li key={name[0]} data-ready={ready}>
                  <span className="tool-icon"><Icon size={17} /></span>
                  <span>{t(name[0], name[1])}</span>
                  <small>{ready ? t("Available", "متاح") : t("Planned", "مخطط")}</small>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="landing-section" id="how">
          <div className="landing-heading">
            <span className="section-kicker">{t("Workflow & trust", "مسار العمل والثقة")}</span>
            <h2>{t("From brief to asset in three steps", "من الفكرة للأصل في ٣ خطوات")}</h2>
            <p>{t("Built for creatives and teams who bill for finished deliverables.", "مصمم للمبدعين والفرق التي تسلّم أعمالًا حقيقية.")}</p>
          </div>

          <div className="editorial-narrative">
            <div className="steps-timeline">
              {steps.map(([title, detail], index) => (
                <article key={title} className="step-item">
                  <span className="step-num mono">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{detail}</p>
                  </div>
                </article>
              ))}
            </div>

            <div className="values-matrix">
              {values.map(([Icon, title, detail]) => (
                <article key={title} className="value-item">
                  <span className="value-icon"><Icon size={18} /></span>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section landing-arabic">
          <div className="arabic-spotlight">
            <div className="arabic-copy">
              <p className="eyebrow"><Globe2 size={14} />{t("العربية", "Arabic parity")}</p>
              <h2>{t("An Arabic creative experience, not a translated menu", "تجربة إبداعية عربية، مش قائمة مترجمة")}</h2>
              <p>
                {t(
                  "Right-to-left layouts, Arabic numerals and date formatting, Egyptian-friendly microcopy and EGP price previews. Arabic typography inside generated images is the next milestone — we will not claim it before it works.",
                  "واجهات من اليمين لليسار، وتنسيق أرقام وتواريخ عربي، ونصوص قريبة من المستخدم المصري، وعرض تقديري للأسعار بالجنيه. الطباعة العربية داخل الصور المولّدة هي المرحلة القادمة — ومش هنتحقق منها قبل ما تعمل فعليًا."
                )}
              </p>
              <Link className="button secondary" href={`/${otherLocale}/pricing`}>
                <span>{t("Switch to العربية", "Switch to English")}</span>
                <ArrowRight size={15} className="directional" />
              </Link>
            </div>
            <div className="arabic-specimen" dir="rtl" lang="ar" aria-hidden="true">
              <small>استوديو فيلوما · RTL</small>
              <strong>ابتكر أبعد مما تتخيل</strong>
              <div>
                <span>لايت · ٣٩٩ جنيه</span>
                <span>٩٠٠ رصيد</span>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-section" id="pricing">
          <LandingPricing fx={fx} locale={locale} />
        </section>

        <section className="landing-section" id="faq">
          <div className="landing-heading">
            <span className="section-kicker">{t("Details", "التفاصيل")}</span>
            <h2>{t("Questions we would ask too", "أسئلة كنا هنطرحها")}</h2>
          </div>
          <div className="landing-faq">
            {[
              [
                t("What does one credit cost?", "بكام الرصيد الواحد؟"),
                t("One credit equals $0.01 of listed value. A model's credit price is its provider cost with a published markup, rounded up.", "الرصيد = ٠٫٠١ دولار من القيمة المعلنة، وسعر الموديل هو تكلفة المزود مع هامش معلن ومقرّب لأعلى."),
              ],
              [
                t("Is there an unlimited plan?", "فيه باقة غير محدودة؟"),
                t("No. Unlimited generation at these model costs is a loss, and it hides throttling in the terms. We publish limits instead.", "لا. التوليد غير المحدود بالتكاليف دي خسارة، وبيخفي تخفيض السرعة في الشروط. إحنا بنعلن الحدود بدلًا من ذلك."),
              ],
              [
                t("Can I use results commercially?", "أقدر أستخدم النتائج تجاريًا؟"),
                t("Paid plans include a commercial licence for outputs you generate, subject to the provider's terms for the selected model.", "الباقات المدفوعة تشمل ترخيصًا تجاريًا للمخرجات، وفق شروط المزود للموديل المختار."),
              ],
              [
                t("Why are most catalogued models disabled?", "ليه أغلب النماذج معلّلة؟"),
                t("Availability, resale rights, geography and cost must be verified per model. Until then they are labelled as a catalogue, not as products.", "التوافر وحقوق إعادة التقديم والنطاق الجغرافي والتكلفة لازم تتحقق لكل موديل. ولهذا تُعرض كدليل، لا كمنتجات."),
              ],
              [
                t("When does paid checkout open?", "الدفع يفتح إمتى؟"),
                t("After the Egyptian merchant account and the provider agreement are approved. Welcome credits require separate approval and are currently paused.", "بعد اعتماد حساب التاجر المصري واتفاق المزود. الرصيد الترحيبي يحتاج إلى موافقة منفصلة وهو متوقف حاليًا."),
              ],
            ].map(([question, answer]) => (
              <details key={String(question)}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="landing-final">
          <div className="final-glow" aria-hidden="true" />
          <h2>{t("Bring your next brief here.", "هات فكرتك الجديدة هنا.")}</h2>
          <p>{t("Edit locally for free and estimate cloud costs before you spend.", "حرّر محليًا مجانًا وقدّر تكلفة السحابة قبل الإنفاق.")}</p>
          <Link className="button primary button-lg" href={href(locale, "account")}>
            {t("Start free", "ابدأ مجانًا")}
            <ArrowRight size={16} className="directional" />
          </Link>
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
