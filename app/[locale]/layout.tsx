import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { locales, pick, type Locale } from "../../lib/routes";
import "../globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.FAYPIK_APP_ORIGIN ?? "http://localhost:3000"),
  title: { default: "faypik", template: "%s · faypik" },
  description: "A creative workspace for visual references, prompts and projects.",
  icons: { icon: "/brand/favicon.png" },
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function Layout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!locales.includes(locale as Locale)) notFound();

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <body>
        <a className="skip-link" href="#main">{pick(locale as Locale, "Skip to content", "انتقل إلى المحتوى")}</a>
        {children}
      </body>
    </html>
  );
}
