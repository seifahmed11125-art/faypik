# Filuma — تقرير المرحلة 4 (Visual Premium + تصحيحات المراجعة)
**التاريخ:** 13 ديسمبر 2026 · **الفرع:** `filuma-development` · **الإصدار:** 0.14.0 · **PR:** #7

---

## 1) الواجهة البصرية

- **Hero سينمائي جديد**: مسرح متعدد الطبقات — صورة كبيرة بتدرّج وعمق، كارت «برومبت عائم» بحركة بطيئة، شريط صور مصغّرة، وشريحة عدد الموديلات، وإضاءة خلفية متدرجة.
- **معرض «اتجاهات إبداعية»**: ستة تكوينات مختلفة (wide/tall/small) بدل شبكة متكررة، مع تكبير ناعم عند المرور.
- **حركة مدروسة**: `stage-float` للكارت العائم، `section-in` عند التمرير، وhover lift على البطاقات — كلها تتوقف مع `prefers-reduced-motion`.
- **الصور**: تحويل AVIF تلقائي + نسخة AVIF ثابتة للـ hero (27KB بدل 68KB) مع `preload` و`sizes` وlazy loading لبقية الأعمال.
- **إتاحة**: أُصلح تباين أدوات «المخطط» واتجاهل اللغة؛ Accessibility من 96 → **100**.
- **الصدق البصري**: كل الأعمال موسومة «أعمال تصوّر أصلية ضمن المشروع — ليست stock وليست مخرجات نماذج».

## 2) قياس Lighthouse الفعلي (بناء إنتاجي، indexing=true)

| | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Mobile** | **100** | **100** | **100** | **100** | **1.52s** | **0** | 24ms |
| **Desktop** | **100** | **100** | **100** | **100** | **0.33s** | **0** | 0ms |

قياس قبل التصحيح كان: Mobile 100/96/100/100 مع LCP 2.51s — بعد إزالة شفافية الأنيميشن واستخدام AVIF ثابت للـ hero تحسّن LCP إلى 1.52s والإتاحة إلى 100.

## 3) تصحيحات مراجعة GitHub

| # | الملاحظة | ما تم |
|---|---|---|
| 1 | صلاحيات `brand_kits` في runtime-role | أُضيف `select, insert, update` + سياسة `runtime_server`، **واختبار بدور تشغيل فعلي** (`runtime_login`): يستطيع قراءة/تحديث هويته، ممنوع من `auth.users` ومن حذف الهوية. |
| 2 | تسريب Brand Kit المحلي بين الحسابات | وضع السحابة لا يكتب/يقرأ من المتصفح، ويُحذف أي هوية «ضيف» عند الدخول لحساب. |
| 3 | Campaign Generator | **مسودة مستقلة لكل منصة** بمقاسها ونسبتها + إضافة **Instagram Portrait 1080×1350**. |
| 4 | تطابق الأسعار مع الخصم | عروض السعر من الخادم هي المرجع؛ أُبقيت أرصدة الساندبوكس منفصلة وموسومة كاختبار. `modelCredits` تُستخدم للعرض/التقدير فقط. |
| 5 | معاملات استوديو ممكنة | جرى تنفيذ **نسبة 4:5** من طرف النهاية: موديلات → مزود (880×1100) → ترحيل `20261217000000_portrait_ratio.sql`. |
| 6 | الترحيلات/Actions/الاختبارات | Preflight صار **8 ترحيلات** + fixtures + **15 اختبار Python** ناجح، وActions ما زال معطّلًا. |

## 4) نتائج الاختبارات

```
python -m unittest discover -s tests   ✅ 15 tests OK
npm run test:migrations                ✅ PASSED (fresh + upgrade + runtime role + grants + grant idempotency)
npm run lint / typecheck / build       ✅
npx playwright test                    ✅ 11 نجحت · 2 متخطاة (Supabase محلي)
```

اختبارات الترحيل الجديدة تثبت: 8 ترحيلات، 23 جدول RLS، منع تكرار المنحة، مطابقة حدود الباقات، صلاحيات `brand_kits` عبر دور تشغيل فعلي، ورفض قراءة `auth.users`.

## 5) الملفات

**جديد:** `components/creative-gallery.tsx` · `supabase/migrations/20261217000000_portrait_ratio.sql` · `public/art/concept-3.avif`
**معدّل:** `components/landing.tsx` · `components/campaign.tsx` · `components/campaign.ts` (`lib/campaign.ts`) · `components/brand-store.ts` · `components/shell.tsx` · `lib/generation.ts` · `lib/server/provider.ts` · `supabase/ops/runtime-role.sql` · `scripts/test-migrations.ts` · `scripts/staging-migration-preflight.py` · `next.config.ts` · `app/globals.css` · `tests/*` · fixtures · `CHANGELOG.md`

## 6) ما لم يُنفَّذ بعد

- إعادة تصميم بقية صفحات التطبيق (Model Hub/Studio/Projects) بنفس مستوى الـ landing.
- فيديوهات WebM وBefore/After تفاعلي حقيقي (يحتاج أزواج أصول مُنتجة).
- معاملات إضافية للاستوديو: batch/seed/negative (تحتاج تعديل عقد المزود والفوترة).
- تدقيق Lighthouse لصفحات داخلية محمية.

## 7) التكاليف والجاهزية

لا تكاليف جديدة: لا شراء، لا دفع، لا migration خارجي، لا نشر.
الجاهزية: **≈64%** إجماليًا · **≈80%** للمرحلة التالية (بيتا مدفوعة).
