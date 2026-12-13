"use client";

import Image from "next/image";
import { type CSSProperties } from "react";
import { emptyBrandKit, type BrandKit } from "../lib/brand-kit";
import { pick, type Locale } from "../lib/routes";
import type { BrandMedia } from "./brand-store";
import "./identity.css";

export const samples = ["/art/hero-monolith.avif", "/art/concept-1.avif", "/art/hero-pavilion.avif", "/art/concept-4.avif", "/art/concept-2.avif", "/art/concept-5.avif"];

export function artwork(media: BrandMedia, offset = 0) {
  const images = [...samples, ...media.references];
  return images[(media.cover + offset) % images.length];
}

export function brandStyle(kit: BrandKit) {
  const font = (name: string) => `"${name.replace(/[^\p{L}\p{N} -]/gu, "")}", "Segoe UI", sans-serif`;
  const color = (key: keyof BrandKit["colors"]) =>
    /^#[\da-f]{6}$/i.test(kit.colors[key]) ? kit.colors[key] : emptyBrandKit.colors[key];
  const rgb = color("primary").slice(1).match(/../g)!.map(v => parseInt(v,16));
  return {
    "--ink": color("accent"), "--lead": color("primary"), "--detail": color("secondary"),
    "--contrast": rgb[0]*.299 + rgb[1]*.587 + rgb[2]*.114 > 145 ? "#090a10" : "white",
    "--display": font(kit.fonts.heading), "--copy": font(kit.fonts.body),
  } as CSSProperties;
}

export function Signature({ kit, media, locale }: { kit: BrandKit; media: BrandMedia; locale: Locale }) {
  const name = kit.name.trim() || pick(locale,"Your brand","علامتك");
  return <span className="identity-sign">
    {media.logo ? <Image src={media.logo} unoptimized width={64} height={64} alt={pick(locale,"Brand logo","شعار العلامة")} />
      : <i aria-hidden="true">{Array.from(name)[0]?.toUpperCase()}</i>}
    <bdi>{name}</bdi>
  </span>;
}

export function Composition({ kit, media, locale, ratio, headline, layout = 0, offset = 0 }: {
  kit: BrandKit; media: BrandMedia; locale: Locale; ratio: string; headline: string; layout?: number; offset?: number;
}) {
  const [w,h] = ratio.split(":").map(Number);
  const src = artwork(media, offset);
  return <div className="proof" data-layout={layout} data-wide={w > h} style={{aspectRatio: w/h, "--proof-width": (100*w/h)+"cqh", ...brandStyle(kit)} as CSSProperties}>
    <Image src={src} fill alt="" loading={offset === 0 ? "eager" : "lazy"} unoptimized={src.startsWith("data:")} sizes="(max-width: 760px) 92vw, 40vw" />
    <Signature kit={kit} media={media} locale={locale} />
    <div className="proof-type">
      <strong dir="auto">{headline || kit.tagline || pick(locale,"Make it yours.","اصنع هويتك.")}</strong>
      <span dir="auto">{kit.cta || pick(locale, "Learn more", "اعرف المزيد")}</span>
    </div>
  </div>;
}

// Store small raster previews only. Never send the source file to a server.
export async function localImage(file: File, logo: boolean) {
  if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size > 5 * 1024 ** 2) throw new Error("invalid_image");
  const source = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, (logo ? 320 : 960) / Math.max(source.width, source.height));
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas_unavailable");
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", .83);
  } finally { source.close(); }
}
