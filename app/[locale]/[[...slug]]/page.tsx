import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Shell } from "../../../components/shell";
import { Explore } from "../../../components/explore";
import { Generation } from "../../../components/generation";
import { Library } from "../../../components/library";
import { Models, Studio } from "../../../components/studio";
import { Projects, Tools } from "../../../components/workspace";
import { Account, Admin, Billing, Files, Pricing } from "../../../components/commerce";
import { Legal } from "../../../components/legal";
import { href, label, routes, type Locale, type Route } from "../../../lib/routes";

export function generateStaticParams() {
  return routes.map((route) => ({ slug: route === "explore" ? [] : [route] }));
}

function routeFrom(slug: string[] = []): Route {
  const route = slug[0] ?? "explore";
  if (slug.length > 1 || !routes.includes(route as Route)) notFound();
  return route as Route;
}

export async function generateMetadata({ params }: PageProps<"/[locale]/[[...slug]]">) {
  const { locale, slug } = await params;
  const route = routeFrom(slug);
  const language = locale as Locale;
  const index = ["explore", "library", "models", "pricing", "privacy", "terms", "refunds"].includes(route);
  return { title: label(language, route), robots: { index, follow: index },
    alternates: { canonical: href(language, route), languages: { en: href("en", route), ar: href("ar", route) } } };
}

export default async function Page({ params }: PageProps<"/[locale]/[[...slug]]">) {
  const { locale: language, slug } = await params;
  const locale = language as Locale;
  const route = routeFrom(slug);

  const views = {
    explore: <Explore locale={locale} />,
    library: <Library locale={locale} />,
    saved: <Library locale={locale} saved />,
    image: <Studio locale={locale} kind="Image" />,
    video: <Studio locale={locale} kind="Video" />,
    generate: <Generation locale={locale} />,
    models: <Models locale={locale} />,
    projects: <Projects locale={locale} />,
    pricing: <Pricing locale={locale} />,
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
