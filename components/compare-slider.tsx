"use client";

import Image from "next/image";
import { useState } from "react";
import { ChevronsLeftRight } from "lucide-react";

/**
 * Interactive visual comparison used to illustrate an editing capability.
 *
 * The "before" side is the same artwork with a controlled blur/desaturation filter: it demonstrates
 * the interaction honestly without pretending a model produced a paired result.
 */
export function CompareSlider({ src, before, after, caption, locale }: {
  src: string;
  before: string;
  after: string;
  caption: string;
  locale: "en" | "ar";
}) {
  const [value, setValue] = useState(54);
  return (
    <figure className="compare" style={{ ["--cut" as string]: `${value}%` }}>
      <div className="compare-layer compare-after">
        <Image src={src} alt="" fill sizes="(max-width: 900px) 94vw, 82vw" />
      </div>
      <div className="compare-layer compare-before">
        <Image src={src} alt="" fill sizes="(max-width: 900px) 94vw, 82vw" className="compare-filter" />
      </div>
      <span className="compare-divider" aria-hidden="true">
        <span className="compare-handle"><ChevronsLeftRight size={16} /></span>
      </span>
      <span className="compare-label before" aria-hidden="true">{before}</span>
      <span className="compare-label after" aria-hidden="true">{after}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        aria-label={locale === "ar" ? "مقارنة قبل وبعد" : "Compare before and after"}
        onChange={(event) => setValue(Number(event.target.value))}
      />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
