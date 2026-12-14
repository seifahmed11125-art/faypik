import { historicalPreview } from "../../../lib/server/fx";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Shell } from "../../../components/shell";
import { Landing } from "../../../components/landing";
import { Explore } from "../../../components/explore";
import { Generation } from "../../../components/generation";
import { Library } from "../../../components/library";
import { Models, Studio } from "../../../components/studio";
import { Projects, Tools } from "../../../components/workspace";
import { Brand } from "../../../components/brand";
import { CanvasEditor } from "../../../components/canvas-editor";
import { ImageTools } from "../../../components/image-tools";
import { CampaignPage } from "../../../components/campaign";
import { PromptLibrary } from "../../../components/prompts";
import { Account, Admin, Billing, Files, Pricing } from "../../../components/commerce";
import { Legal } from "../../../components/legal";
import { home, href, label, routes, type Locale, type Route } from "../../../lib/routes";

export function generateStaticParams() {
  return [{ slug: [] }, ...routes.map((route) => ({ slug: [route] }))];
}

function routeFrom(slug: string[] = []): Route {
  const route = slug[0] ?? "explore";
  if (slug.length > 1 || !routes.includes(route as Route)) notFound();
  return route as Route;
}

export async function generateMetadata({ params }: PageProps<"/[locale]/[[...slug]]">) {
  const { locale, slug } = await params;
  const language = locale as Locale;
  if (!slug || slug.length === 0) {
    const title = language === "ar" ? "فيلوما — مساحة عمل إبداعية بالذكاء الاصطناعي" : "Filuma — Creative AI workspace";
    const description = language === "ar"
      ? "توليد صور وفيديو ومراجع خاصة في مساحة عمل واحدة بالعربية والإنجليزية، مع عرض تكلفة كل تشغيل قبل الصرف."
      : "Image and video generation, private references and project history in one bilingual workspace. Every run shows its credit price before you spend.";
    return {
      title, description,
      openGraph: { title, description, type: "website", images: ["/art/concept-3.webp"] },
      twitter: { card: "summary_large_image", title, description, images: ["/art/concept-3.webp"] },
      alternates: { canonical: home(language), languages: { en: home("en"), ar: home("ar") } },
    };
  }
  const route = routeFrom(slug);
  const index = ["explore", "library", "models", "pricing", "privacy", "terms", "refunds"].includes(route);
  return { title: label(language, route), robots: { index, follow: index },
    alternates: { canonical: href(language, route), languages: { en: href("en", route), ar: href("ar", route) } } };
}

export default async function Page({ params }: PageProps<"/[locale]/[[...slug]]">) {
  const { locale: language, slug } = await params;
  const locale = language as Locale;

  if (!slug || slug.length === 0) return <Landing fx={historicalPreview()} locale={locale} />;

  const route = routeFrom(slug);
  const views = {
    explore: <Explore locale={locale} />,
    library: <Library locale={locale} />,
    saved: <Library locale={locale} saved />,
    image: <Studio locale={locale} kind="Image" />,
    video: <Studio locale={locale} kind="Video" />,
    canvas: <CanvasEditor locale={locale} />,
    "image-tools": <ImageTools locale={locale} />,
    campaign: <CampaignPage locale={locale} />,
    prompts: <PromptLibrary locale={locale} />,
    brand: <Brand locale={locale} />,
    generate: <Generation locale={locale} />,
    models: <Models locale={locale} />,
    projects: <Projects locale={locale} />,
    pricing: <Pricing fx={historicalPreview()} locale={locale} />,
    billing: <Billing locale={locale} />,
    account: <Account locale={locale} />,
    admin: <Admin locale={locale} />,
    files: <Files locale={locale} />,
    privacy: <Legal locale={locale} page="privacy" />,
    terms: <Legal locale={locale} page="terms" />,
    refunds: <Legal locale={locale} page="refunds" />,
    tools: <Tools locale={locale} route="tools" />,
    assistant: <Tools locale={locale} route="assistant" />,
    connections: <Tools locale={locale} route="connections" />,
  };

  return <Shell locale={locale} route={route}><Suspense>{views[route]}</Suspense></Shell>;
}
