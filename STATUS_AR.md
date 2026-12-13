# faypik — تقرير الحالة وخطة الوصول لمنافسة Higgsfield و Freepik
**تاريخ المراجعة:** 10 ديسمبر 2026 · **النسخة في المستودع:** v0.9 → v0.10 (هذا التحديث) · **المُراجع:** مراجعة كود + تشغيل فعلي محلي

---

## 1) الخلاصة في 10 سطور

1. المشروع اسمه **faypik**، وهو ليس صفحة تجريبية: فيه Next.js 16 + React 19 + Supabase (Auth/Postgres/Storage) + طابور توليد (queue + worker) + دفتر أرصدة (credit ledger) + تكامل Paymob + لوحة إدارة + واجهة إنجليزية/عربية RTL.
2. **الجودة الهندسية للـ backend أعلى من معظم MVPات** المنافسة: عروض أسعار (quotes) منتهية الصلاحية، حجز أرصدة ذرّي، idempotency، leases، تسوية نهائية واحدة، حدود يومية/شهرية للتكلفة، RLS على كل الجداول الحساسة، تصدير/طلب حذف بيانات.
3. **لكن المنتج مقفول بالكامل تجاريًا:** التوليد الحقيقي مغلق (`FAYPIK_GENERATION_MODE=off`)، الدفع مغلق (`FAYPIK_BILLING_ENABLED=false`)، التسجيل العام مغلق، ومفيش أي مفاتيح fal أو Paymob أو Supabase إنتاجي.
4. **عدد الموديلات المتصلة فعليًا = 5** (FLUX.1 Schnell، Wan 2.2، BiRefNet، AuraSR، FLUX.1 Dev img2img) بينما دليل النماذج يعرض **37** موديل كلها `enabled: false` / "not connected".
5. **مفيش مكتبة stock مرخّصة** — الموجود 10 أعمال فنية أصلية توضيحية داخل `lib/collection.json`. وده أهم فرق منتجي عن Freepik.
6. **مفيش معاون ذكي ولا MCP** — الصفحتان تعرضان كروت "Planned" فقط.
7. **أدوات الإبداع ناقصة**: مفيش batch/variations (كل طلب = مخرج واحد)، مفيش inpaint/outpaint/canvas، الفيديو 5 ثواني 480p فقط، مفيش consistency للأسلوب/الشخصية.
8. **الواجهة داخل قشرة تطبيق واحدة** (sidebar + topbar) ومفيش موقع تسويقي عام/صفحات SEO/OG — أي زائر جديد يقع مباشرة في "workspace".
9. **التحقق العملي اليوم نجح:** `lint` ✅، `typecheck` ✅، `build` ✅ (52 صفحة)، Playwright **6/6** ✅ (اختباران Supabase متخطيان لعدم وجود قاعدة بيانات محلية).
10. **الخلاصة:** إحنا مش "واقفين في الأول"، إحنا واقفين عند **بوابة "بيتا مدفوعة"**: البنية جاهزة، الناقص هو تشغيل المزودين + عدد الموديلات + طبقة المنتج/التسويق + مكتبة الأصول. التقدير الواقعي للوصول لمنتج منافس: **8–12 أسبوع عمل مركّز**.

---

## 2) إيه اللي اتحقق منه فعليًا في المراجعة دي

| فحص | النتيجة | ملاحظة |
| --- | --- | --- |
| `npm ci` | ✅ على قرص محلي (379 حزمة، 15 ثانية) · ❌ على مشاركة الشبكة `\\nas\...` | سكربت `esbuild` بعد التثبيت يفشل لأن `cmd.exe` لا يدعم مسار UNC. **لازم نسخة عمل على قرص محلي**، ثم مزامنة الملفات. |
| `npm run lint` | ✅ بدون أخطاء | تحذير واحد خارجي: إصدار ESLint 9.39.5 صار غير مدعوم. |
| `npm run typecheck` | ✅ | `next typegen` + `tsc --noEmit`. |
| `npm run build` | ✅ 52 صفحة ثابتة | البناء الافتراضي (Turbopack) نجح؛ لا حاجة لخيار webpack المذكور في تقرير v0.9. |
| `npx playwright test` | ✅ 6 نجحت · ⏭️ 2 متخطاة | المتخطاة: `supabase.smoke` و`supabase-security` — تحتاج Supabase محلي + Mailpit. |
| لقطات شاشة | ✅ 10 صور | `docs/review-2026-12-10/` (سطح مكتب 1440، عربي، موبايل 390، استوديو، أسعار، نماذج، ملفات). |
| اختبار المزود الحقيقي | ❌ لم يُنفَّذ | يحتاج حساب fal ممول + موافقة على الاستخدام التجاري (تكلفة تجربة صغيرة ≈ $0.30). |
| اختبار الدفع | ❌ لم يُنفَّذ | يحتاج تاجر Paymob + مفاتيح test + HTTPS. |

> **مهم:** المراجعة دي لم تُجرِ أي توليد مدفوع أو دفع حقيقي، ولم تنشئ أي موارد إنتاجية. كل شيء محلي.

---

## 3) خريطة المنتج الحالية: شغال / مقفول / هيكل فقط

### 3.1 شغال فعليًا (مُختبَر)
| القدرة | المكان |
| --- | --- |
| استكشاف + مكتبة أصول توضيحية + مفضلة (زائر: localStorage / مسجّل: Postgres) | `components/explore.tsx`, `library.tsx`, `lib/collection.json` |
| مشاريع سحابية + مسودات استوديو + أرشفة/استرجاع/حذف | `components/workspace.tsx`, `lib/server/creative.ts` |
| تسجيل/دخول/تأكيد بريد/استرجاع كلمة مرور/TOTP | `app/api/account/route.ts`, `app/auth/confirm/route.ts` |
| عروض تكلفة → حجز أرصدة → إرسال للطابور → متابعة الحالة → تنزيل نتيجة | `app/api/generation/route.ts`, `lib/server/jobs.ts`, `scripts/generation-worker.ts` |
| 5 موديلات عبر fal (صور/فيديو/إزالة خلفية/رفع دقة/تحويل صورة) | `lib/generation.ts`, `lib/server/provider.ts` |
| ملفات خاصة + روابط موقّعة 90 ثانية + حصص تخزين | `lib/server/files.ts`, `lib/server/storage.ts` |
| فواتير/اشتراكات/استرداد/سجل مدفوعات (محاكاة السجل + تكامل Paymob) | `lib/server/billing.ts`, `lib/server/paymob.ts` |
| لوحة إدارة: أسعار، إيقاف توليد، إخفاء ملفات، مطابقة تكلفة المزود | `components/commerce.tsx`, `lib/server/admin.ts` |
| تصدير بيانات + طلب حذف حساب (بانتظار تنفيذ يدوي من المشغّل) | `lib/server/privacy.ts` |
| EN/AR + RTL + إتاحة لوحة مفاتيح + بلا تجاوز أفقي من 360px | `app/[locale]/layout.tsx`, `tests/workspace.spec.ts` |

### 3.2 موجود بهيكل فقط / معلَّق صراحةً
| العنصر | الحالة |
| --- | --- |
| دليل 37 موديل (`model-catalog.json`) | عرض فقط؛ لا موديل منها قابل للاختيار في شاشة "توليد" الفعلية. كلها "not connected". |
| المعاون الذكي (GPT/Claude/Gemini) | كروت "Planned" — `components/workspace.tsx:131` |
| MCP للعملاء الخارجيين | كروت "Planned" — `components/workspace.tsx:132` |
| Generative fill / Outpaint | مخطّط — `AUDIT.md:9`, `AI_PROVIDERS.md:12` |
| مكتبة stock مرخّصة | غير موجودة؛ الموجود أعمال أصلية — `library.tsx:89` |
| خطط الأسعار | 3 باقات فقط (free/pro/premium) بينما المخطط الأصلي 6 باقات — `lib/commerce.ts:1` |
| تسجيل عام | مقفول افتراضيًا — `FAYPIK_SIGNUPS_CLOSED=true` |

### 3.3 مقفول بمتغيّرات بيئة (وهذا مقصود)
`FAYPIK_LIVE_APPROVED`, `FAYPIK_COMMERCIAL_APPROVED`, `FAYPIK_PROVIDER_DISPATCH_PAUSED`, `FAYPIK_BILLING_ENABLED`, `FAYPIK_LIVE_DAILY_MAX_MICROUSD` … إلخ. راجع `.env.example` و`DEPLOYMENT.md:132`.

---

## 4) الفجوة التنافسية الحقيقية

| المحور | faypik الآن | Higgsfield | Freepik | الأولوية |
| --- | --- | --- | --- | --- |
| عدد الموديلات المتاحة للمستخدم | 5 (من 37 معروضة) | 20+ موجهة للتوليد مع "unlimited models" في خطط Ultra ([pricing](https://higgsfield.ai/pricing.md)) | 20+ موزّع عبر Nano Banana / Seedream / Flux / GPT / Veo / Kling / Runway ([pricing](https://www.freepik.com/pricing/156209909)) | **P0** |
| مكتبة أصول مرخّصة | 10 أعمال توضيحية | لا تعتمد على stock؛ تركيز على التوليد | 100M+ أصل + ترخيص تجاري = الخندق الأساسي | **P0** (طويل) |
| عمق المعاملات | prompt + ratio (+ مدة للفيديو) | حركة كاميرا، presets، motion control، مولّدات UGC | LoRA لأسلوب/شخصية/كائن، Magnific upscaler، استبدال خلفية | **P0/P1** |
| دفعات وتنويعات | مخرج واحد لكل طلب (`num_images=1` مثبت) | تنويعات متعددة | تنويعات متعددة | **P1** |
| فيديو | 5 ثواني · 480p · بلا صوت | مدة/دقة/audio | Veo/Sora/Kling/Runway + audio | **P1** |
| أدوات ما بعد التوليد | إزالة خلفية، upscale 4×، img2img | — | Retouch / expand / variations / mockups | **P1** |
| التوزيع (MCP/CLI/API) | مخطّط | MCP + CLI + Canvas + Supercomputer | API/Suite | **P2** |
| التسعير | 3 خطط، لا سنوي، لا فرق عمل | Starter $19/270 credits · Ultra 6k/9k | Essential ~$5.75/شهر سنوي (84k credits) | **P1** |
| الواجهة التسويقية/SEO | قشرة تطبيق فقط، `robots` معطّل | موقع منتج كامل | موقع + stock + blog | **P1** |

**الاستنتاج:** لا تحاكي Freepik في الـ stock (يحتاج عقود ترخيص ورأس مال ومحتوى)، ولا تحاكي Higgsfield في عدد الموديلات في نفس الوقت. **تميّز faypik الواقعي:** "استوديو عربي/إنجليزي، أسعار شفافة بالجنيه والدولار، وسير عمل من الفكرة للـ asset مع ترخيص واضح" — أي **سعر ومحاسبة وتوطين أفضل**، لا قوة نماذج أكبر.

---

## 5) عوائق الإطلاق (خارج الكود)

| البوابة | المطلوب | الخطورة |
| --- | --- | --- |
| **الاسم والعلامة** | "faypik" قريب صوتيًا/بصريًا من "Freepik". `BRAND_SYSTEM.md` نفسه يطلب تقييم تشابه "including Freepik". لازم فحص علامة تجارية قبل أي دفع/تسويق، والأفضل تغيير الاسم قبل الإطلاق. | 🔴 عالية |
| **fal** | حساب ممول + تأكيد حق إعادة تقديم الخدمة للعملاء (شروط fal تقيّد تقديم الخدمة لحساب طرف ثالث) + سقف صرف على حساب fal | 🔴 عالية |
| **Paymob** | تاجر معتمد + integration IDs + خطة اشتراك متكرر + مفاتيح test/live | 🔴 عالية |
| **Supabase إنتاجي** | مشروع منفصل + ترحيلات + `runtime-role.sql` + نسخ احتياطي + SMTP موثّق | 🟠 متوسطة |
| **الاستضافة/DNS** | Render + دومين + HTTPS | 🟠 متوسطة |
| **Sentry/مراقبة** | DSN + تنبيهات + توقيت مراجعة الأسعار | 🟡 منخفضة |

**كذلك:** مفيش `billing_offers` مبذورة (seed) — يعني حتى لو فتحت الدفع، صفحة الأسعار هتعرض "Unavailable" لحد ما تُدخل العروض يدويًا بـ SQL (`DEPLOYMENT.md:91`).

---

## 6) ملاحظات كود دقيقة (فرزها بالمكان)

| # | الملاحظة | المكان | الخطورة |
| --- | --- | --- | --- |
| 1 | مصدران للحقيقة للنماذج: `lib/generation.ts` (5 موديلات فعلية) و`model-catalog.json` (37 للعرض). المستخدم يضغط "Open in studio" لموديل لا يمكن توليده. | `lib/generation.ts:1`, `model-catalog.json` | P1 |
| 2 | مفيش seed لخطط الدفع → لا يمكن الشراء من نسخة جديدة. | `supabase/migrations/20261203000000_commercial.sql:20` | P1 |
| 3 | لا webhooks من fal؛ الاعتماد على polling كل 10 ثوانٍ (كمون + استهلاك). | `scripts/generation-worker.ts:68` | P2 |
| 4 | كل الموديلات مقيّدة بمخرج واحد (`num_images: 1`). | `lib/server/provider.ts:33` | P1 |
| 5 | سياسة كلمة المرور غير متسقة: 8 أحرف للتسجيل، 12 للتغيير. | `app/api/account/route.ts:12,79` | P2 |
| 6 | جدول `private.request_limits` بلا تنظيف دوري → يتراكم. | `lib/server/limits.ts:7` | P2 |
| 7 | `generation_prices.model_id` نص حر بلا FK/enum؛ يمكن تسجيل سعر لموديل غير معروف. | `20261203010000_creative_workspace.sql:39` | P3 |
| 8 | سجل الطلبات محدود بـ 30 بلا ترقيم صفحات. | `lib/server/jobs.ts:45-51` | P3 |
| 9 | شل التطبيق ثابت "Personal workspace" بلا رصيد/باقة/مستخدم (أصلحنا نص "Local preview" فقط). | `components/shell.tsx:31` | P2 |
| 10 | خريطة أخطاء الواجهة كانت ناقصة → أخطاء حقيقية تظهر كـ"unavailable" عام (أُصلحت اليوم). | `components/generation.tsx:10` | ✅ |
| 11 | مفيش معاينة مرئية للمخرجات في السجل؛ كانت روابط نصية فقط (بدأنا المعرض اليوم). | `components/generation.tsx` | ✅ جزئيًا |
| 12 | التوثيق متضارب: README يقول "No backend" في قسم Phase 0 التاريخي، و`VISUAL_UPGRADE_V04` يخالف `BRAND_SYSTEM` v0.5. | `README.md:40`, `AGENTS.md` | P3 |
| 13 | i18n يدوي (tuples داخل المكوّنات) بلا جمع/تعدد/قاموس مركزي. | كل `components/*` | P2 (قابل للتأجيل) |
| 14 | لا OG/Twitter metadata ولا صور مشاركة ولا `manifest`. | `app/[locale]/layout.tsx` | P2 |

---

## 7) اللي اتعمل في المراجعة دي (v0.10)

1. **معرض نتائج التوليد:** السجل بقى يعرض معاينة مصغّرة للصور والفيديو لكل طلب ناجح + نفس أزرار الفتح/التنزيل. (`components/generation.tsx`, `lib/generation.ts` = `hasOutput`, `lib/server/jobs.ts`, `app/globals.css`)
2. **سياسة CSP صحيحة للمخرجات:** `img-src`/`media-src` تضم أصل تخزين Supabase المقروء من `NEXT_PUBLIC_SUPABASE_URL`، عشان الروابط الموقّعة تُعرض بدل ما يحجبها المتصفح. (`next.config.ts`)
3. **رسائل أخطاء كاملة:** 11 كود خطأ جديد (rate_limited، project_archived، idempotency_conflict، output_unavailable …) بدل الرسالة العامة.
4. **إزالة نص "Local preview"** من الشل واستبداله بحالة صادقة (Preview build / Creative workspace).
5. **تحقق كامل + 10 لقطات** محفوظة في `docs/review-2026-12-10/`.
6. **هذا التقرير** كمصدر حالة واحد بدل 10 ملفات متضاربة.

> لم ألمس منطق الأموال أو الطابور أو المزود؛ التعديلات واجهة/عرض فقط عدا حقل `hasOutput` في استعلام قراءة.

---

## 8) الطريق للأمام — 5 مراحل، كل مرحلة لها بوابة

### المرحلة A — «بيتا خاصة مدفوعة» (1–2 أسبوع)
**الهدف:** 10–25 مستخدم حقيقي يولّدون فعليًا ويدفعون (أو رصيد مدفوع مسبقًا)، وفاتورة fal مطابقة للمحاسبة.
- مفاتيح fal + سقف صرف على حساب fal + `FAYPIK_LIVE_USER_IDS`.
- تفعيل موديلين فقط (FLUX.1 Schnell + Wan 2.2) بسعر متحقق وحد يومي.
- Supabase staging + Sentry + SMTP.
- **كود:** seed لـ `billing_offers` (pro/premium + حزمة أرصدة)، شاشة "سجل الأرصدة/الاستخدام"، webhook fal اختياري، شاشة مراجعة الطلبات المعلّقة (`review`) للمشغّل.
- **بوابة الخروج:** 50 طلب ناجح، صفر فرق بين الأرصدة والحساب، فاتورة fal مطابقة ±5%، صفر تسريب بين مساحتين، اختبار Paymob test كامل.

### المرحلة B — «منتج قابل للمقارنة» (3–5 أسابيع)
**الهدف:** لا يبدو أقل من منافس عند أول 10 دقائق استخدام.
- **سجل نماذج واحد** schema-driven (بدل المصدرين) + إدخال 8–12 موديل حقيقي (Nano Banana / Seedream / GPT Image / Kling / Veo) بـ per-model schema.
- معاملات: عدد المخرجات (1–4)، seed، negative prompt، duration/resolution/audio للفيديو، قوة التحويل.
- معرض مخرجات حقيقي (شبكة + تفاصيل + إعادة استخدام كمرجع + حذف).
- Presets وأوصاف جاهزة + مكتبة برومبتات.
- عرض الرصيد/الباقة في الشل + صفحة "الاستخدام".
- صفحة تسويق عامة + pricing عام + OG/SEO + help center.

### المرحلة C — «التميّز» (4–6 أسابيع)
- Consistency: مرجع أسلوب/شخصية (LoRA أو reference conditioning) وهو أهم ما يميّز Higgsfield/Freepik.
- Canvas: inpaint/outpaint مع mask + تسعير لكل عملية.
- Upscale 2×/4×/8× + retouch، وفيديو أطول + صوت.
- batch، ثم **MCP server** (أولوية أعلى من المعاون لدينا لأنه يفتح التوزيع).
- فرق/تعاون (memberships موجودة في DB من غير واجهة).

### المرحلة D — «التوزيع والتسعير» (2–3 أسابيع)
- خطط سنوية + حزم أرصدة + فرق/مقاعد + حدود واضحة.
- برنامج إحالة/أفلييت، معرض عام، API للمطوّرين.
- تحليلات (PostHog/Amplitude) + تجارب تسعير + قياس تكلفة/هامش لكل موديل.

### المرحلة E — «الخندق» (طويل)
- stock مرخّص (عقود API صريحة تسمح بإعادة التوزيع) أو محتوى أصلي مكلّف.
- تدريب LoRA للعملاء، marketplace، 3D/audio، موبايل.

**نقطة قرار مهمة:** لا تبدأ مكتبة stock قبل تثبيت هامش التوليد. Freepik خندقه ترخيص محتوى، وليس ذكاء اصطناعي.

---

## 9) القرارات المحسومة (10 ديسمبر 2026)

| القرار | النتيجة | التفاصيل |
| --- | --- | --- |
| الاسم | تغيير `faypik` | مرشح أول **filuma** (film + luma)، بديل **faynu** — [NAMING.md](NAMING.md) |
| العملة | الدولار أساسي، الجنيه سعر إقليمي مستقل | الواجهة تفتح على USD، والـ EGP متاح بضغطة — [PRICING_PLAN.md](PRICING_PLAN.md) |
| الموديلات | جودة عالية فقط + حدود | رصيد مربوط بالتكلفة (هامش ~58%)، بلا "غير محدود" |
| ميزانية fal | **$40** إيداع مسبق، سقف $12/يوم | تكلفة تجربة فعلية ≈ $12–25 — [PRICING_PLAN.md](PRICING_PLAN.md) |

ما زال مطلوبًا: بحث علامة تجارية رسمي، وحجز النطاق، وتأكيد أرقام الباقات، وتوقيع عقد استخدام تجاري مع fal.

---

## 10) تشغيل المشروع بعد المراجعة

```sh
# على قرص محلي (مش على مشاركة شبكة) — مهم
cp -r /path/to/faypik-main ~/dev/faypik && cd ~/dev/faypik
npm ci
cp .env.example .env.local

# تحقق سريع بدون أي مزود
npm run lint && npm run typecheck && npm run build
PLAYWRIGHT_CHROMIUM_EXECUTABLE="C:\Program Files\Google\Chrome\Application\chrome.exe" npx playwright test

# ساندبوكس التوليد (يحتاج Supabase محلي + worker)
npx supabase start
# FAYPIK_GENERATION_MODE=sandbox في .env.local
npm run dev     # طرفية أولى
npm run worker  # طرفية ثانية
```

**حالة التحقق الأخيرة (10 ديسمبر 2026):** lint ✅ · typecheck ✅ · build ✅ (52 صفحة) · Playwright 6 ✅ / 2 ⏭️.

---

## 11) ملفات يجب قراءتها بالترتيب

`README.md` → `AUDIT.md` → `GENERATION.md` → `DEPLOYMENT.md` → `AI_PROVIDERS.md` → `COST_MODEL.md` → `PRICING.md` → `MASTER_BLUEPRINT.md` (خلفية النيّة الأصلية).

> `MASTER_BLUEPRINT.md` وثيقة **نيّة** (نوفمبر 2026) وليست حالة؛ الحالة الحقيقية هي هذا الملف + `AUDIT.md`.
