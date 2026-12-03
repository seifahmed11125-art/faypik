import type { localRoutes } from "../lib/commerce";
import { label, pick, type Locale } from "../lib/routes";
import { PageHeading } from "./shell";

type LegalPage = typeof localRoutes[number];
const content = {
  privacy: [
    ["Data and purposes", "We process account and security information, files you upload, prompts and output history, billing records and service logs to operate the workspace and protect it.",
      "البيانات والأغراض", "نستخدم بيانات الحساب والأمان والملفات والأوصاف وسجل المخرجات والفوترة لتشغيل الخدمة وحمايتها."],
    ["Service providers", "Authentication and private storage use Supabase. Paymob processes payment details through hosted checkout. Enabled generation requests and inputs are sent to the selected model provider.",
      "مزودو الخدمة", "نستخدم Supabase للحسابات والتخزين، وPaymob للدفع. تُرسل أوصاف التوليد إلى مزود النموذج عند تشغيله."],
    ["Rights and retention", "Legal review must provide retention durations, controller contact details, lawful bases, data transfer disclosures and the account export/deletion procedure.",
      "الحقوق والاحتفاظ", "تحدد المراجعة القانونية مدد الاحتفاظ وجهة الاتصال وأساس المعالجة وإجراءات تصدير البيانات وحذفها."],
  ],
  terms: [
    ["Service and eligibility", "Faypik provides creative workspace tools, licensed or original reference assets as identified in the library, and model access where activated. Users must have rights to prompts and uploads and comply with applicable law.",
      "الخدمة والأهلية", "توفر faypik أدوات عمل وأصولًا موضحة الترخيص ونماذج عند تفعيلها. المستخدم مسؤول عن حقوق المواد المرفوعة والالتزام بالقانون."],
    ["Subscriptions and credits", "The checkout shows the amount, currency, credit allocation and renewal interval. Canceling stops future renewals once confirmed. Paid plan access continues until the paid-through date unless the payment is reversed.",
      "الاشتراكات والأرصدة", "يعرض الدفع المبلغ والعملة والأرصدة وفترة التجديد. تأكيد الإلغاء يوقف التجديد، ويستمر الوصول حتى نهاية الفترة المدفوعة ما لم يُعكس الدفع."],
    ["Launch terms", "Legal review must finalize the business identity, jurisdiction, contact channels, age eligibility, acceptable-use rules, output licenses and liability terms.",
      "شروط الإطلاق", "تحدد المراجعة القانونية هوية الشركة والاختصاص ووسائل التواصل والأهلية وسياسة الاستخدام والترخيص والمسؤولية."],
  ],
  refunds: [
    ["Requests", "Contact the merchant support channel with the order reference. Do not send payment card details. Refund eligibility, response times and statutory rights will be confirmed before commercial launch.",
      "الطلبات", "تواصل مع الدعم بمرجع الطلب. لا ترسل بيانات البطاقة. تُعتمد شروط الاسترداد والمدة والحقوق القانونية قبل الإطلاق."],
    ["Processing", "Approved refunds are processed through the original payment gateway. Reversed or disputed orders can place the workspace on review while purchased benefits and credits are reconciled.",
      "المعالجة", "تُنفذ عمليات الاسترداد المعتمدة عبر بوابة الدفع الأصلية. قد يُعلّق الحساب لحين تسوية مزايا الدفع الذي عُكس أو المتنازع عليه."],
  ],
} as const;

export function Legal({ locale, page }: { locale: Locale; page: LegalPage }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  return <>
    <PageHeading title={label(locale, page)} description={t("Draft for legal review before commercial launch.", "مسودة للمراجعة القانونية قبل الإطلاق التجاري.")} />
    <div className="form-stack">{content[page].map(([heading, body, arHeading, arBody]) =>
      <section className="panel" key={heading}><h2>{t(heading, arHeading)}</h2><p>{t(body, arBody)}</p></section>)}</div>
  </>;
}
