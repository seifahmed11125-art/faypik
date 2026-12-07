import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const project = fileURLToPath(new URL("..", import.meta.url));
const outputPath = process.argv[2];
if (!outputPath) {
  console.error("Usage: node scripts/build-review-preview.mjs <output-html>");
  process.exit(1);
}
const version = JSON.parse(fs.readFileSync(path.join(project, "package.json"), "utf8")).version.replace(/\.0$/, "");
const publicDir = path.join(project, "public");
const mimeTypes = { ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml" };
const assets = {};
for (const folder of ["art", "brand"]) {
  for (const name of fs.readdirSync(path.join(publicDir, folder))) {
    const type = mimeTypes[path.extname(name)];
    if (!type) continue;
    const data = fs.readFileSync(path.join(publicDir, folder, name));
    assets[`/${folder}/${name}`] = `data:${type};base64,${data.toString("base64")}`;
  }
}

const shims = {
  "next/image": `
    import React from "react";
    const assets = ${JSON.stringify(assets)};
    export default function Image({ src, alt, width, height, fill, preload, sizes, unoptimized, style, ...props }) {
      return <img src={assets[src] ?? src} alt={alt} width={fill ? undefined : width} height={fill ? undefined : height}
        style={fill ? { position: "absolute", inset: 0, width: "100%", height: "100%", ...style } : style}
        fetchPriority={preload ? "high" : undefined} {...props} />;
    }
  `,
  "next/link": `
    import React from "react";
    export default function Link({ href, children, ...props }) {
      return <a href={"#" + href} {...props}>{children}</a>;
    }
  `,
  "next/navigation": `
    import { useSyncExternalStore } from "react";
    export function currentRoute() {
      return window.location.hash.slice(1) || "/en";
    }
    function subscribe(update) {
      window.addEventListener("hashchange", update);
      return () => window.removeEventListener("hashchange", update);
    }
    export function useRoute() {
      return useSyncExternalStore(subscribe, currentRoute);
    }
    export function useSearchParams() {
      return new URL(useRoute(), "https://faypik.local").searchParams;
    }
  `,
};

async function build() {
  const result = await esbuild.build({
    stdin: {
      resolveDir: project,
      loader: "tsx",
      contents: `
        import React, { useLayoutEffect } from "react";
        import { createRoot } from "react-dom/client";
        import { useRoute } from "next/navigation";
        import { PageHeading, Shell } from "./components/shell";
        import { Explore } from "./components/explore";
        import { Library } from "./components/library";
        import { Models, Studio } from "./components/studio";
        import { Projects, Tools } from "./components/workspace";
        import { Account, Admin, Billing, Files, Pricing } from "./components/commerce";
        import { Legal } from "./components/legal";
        import { label, routes } from "./lib/routes";

        function Preview() {
          const location = useRoute();
          const pathname = new URL(location, "https://faypik.local").pathname;
          const [, language, slug] = pathname.split("/");
          const locale = language === "ar" ? "ar" : "en";
          const route = routes.includes(slug) ? slug : "explore";
          const t = (en, ar) => locale === "ar" ? ar : en;

          useLayoutEffect(() => {
            document.documentElement.lang = locale;
            document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
            document.title = label(locale, route) + " · faypik v${version}";
            window.scrollTo(0, 0);
          }, [locale, route]);

          const views = {
            explore: <Explore locale={locale} />,
            library: <Library locale={locale} />,
            saved: <Library locale={locale} saved />,
            image: <Studio locale={locale} kind="Image" />,
            video: <Studio locale={locale} kind="Video" />,
            models: <Models locale={locale} />,
            projects: <Projects locale={locale} />,
            generate: <>
              <PageHeading title={t("Generation history", "سجل التوليد")}
                description={t("Review a credit quote and follow image and video requests in your workspace.", "راجع عرض التكلفة وتابع طلبات الصور والفيديو في مساحة العمل.")} />
              <p className="notice">{t("Generation is disabled in this review preview. The studios and local projects are available.", "التوليد مغلق في معاينة المراجعة. الاستوديوهات والمشاريع المحلية متاحة للتجربة.")}</p>
              <div className="card-grid">
                <article className="panel"><h2>FLUX.1 Schnell</h2><p>{t("Text to image", "من نص إلى صورة")}</p></article>
                <article className="panel"><h2>Wan 2.2</h2><p>{t("Text to video · 480p", "من نص إلى فيديو · 480p")}</p></article>
              </div>
            </>,
            pricing: <Pricing locale={locale} />,
            account: <Account locale={locale} />,
            billing: <Billing locale={locale} />,
            files: <Files locale={locale} />,
            admin: <Admin locale={locale} />,
            privacy: <Legal page="privacy" locale={locale} />,
            terms: <Legal page="terms" locale={locale} />,
            refunds: <Legal page="refunds" locale={locale} />,
            tools: <Tools locale={locale} route="tools" />,
            assistant: <Tools locale={locale} route="assistant" />,
            connections: <Tools locale={locale} route="connections" />,
          };

          return <>
            <a className="skip-link" href="#main" onClick={(event) => {
              event.preventDefault();
              document.getElementById("main").focus();
            }}>{t("Skip to content", "انتقل إلى المحتوى")}</a>
            <div onSubmit={(event) => {
              const form = event.target;
              if (!(form instanceof HTMLFormElement) || form.getAttribute("role") !== "search") return;
              event.preventDefault();
              const query = new URLSearchParams(new FormData(form));
              const action = form.getAttribute("action");
              window.location.hash = action + "?" + query.toString();
            }}>
              <Shell locale={locale} route={route}><React.Fragment key={locale + "/" + route}>{views[route]}</React.Fragment></Shell>
            </div>
          </>;
        }

        createRoot(document.getElementById("root")).render(<Preview />);
      `,
    },
    write: false,
    bundle: true,
    minify: true,
    jsx: "automatic",
    platform: "browser",
    target: ["es2022"],
    define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_FAYPIK_REVIEW_ONLY": '"true"' },
    plugins: [{
      name: "offline-preview",
      setup(context) {
        context.onLoad({ filter: /components[\\/]shell\.tsx$/ }, ({ path: filename }) => ({
          contents: fs.readFileSync(filename, "utf8")
            .replace("Local preview", `Review preview · v${version}`)
            .replace("معاينة محلية", `معاينة · v${version}`),
          loader: "tsx",
          resolveDir: path.dirname(filename),
        }));
        context.onResolve({ filter: /^next\/(image|link|navigation)$/ }, ({ path }) => ({ path, namespace: "offline" }));
        context.onLoad({ filter: /.*/, namespace: "offline" }, ({ path }) => ({
          contents: shims[path],
          loader: "tsx",
          resolveDir: project,
        }));
      },
    }],
  });

  const css = fs.readFileSync(path.join(project, "app/globals.css"), "utf8");
  const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
  const output = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>faypik v${version} · Review Preview</title>
<meta name="description" content="Private review preview of the faypik creative workspace.">
<link rel="icon" href="${assets["/brand/favicon.png"]}">
<style>${css}</style>
</head><body><div id="root"></div><script>${js}</script></body></html>`;
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, output);
  // Keep the opt-in motion study separate so opening Explore never downloads video.
  const motionDir = path.join(path.dirname(outputPath), "art");
  fs.mkdirSync(motionDir, { recursive: true });
  fs.copyFileSync(path.join(publicDir, "art/vision-motion.mp4"), path.join(motionDir, "vision-motion.mp4"));
}

build().catch((error) => { console.error(error); process.exitCode = 1; });

