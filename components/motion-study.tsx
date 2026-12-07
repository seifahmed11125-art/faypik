"use client";

import Image from "next/image";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { pick, type Locale } from "../lib/routes";

export function MotionStudy({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [error, setError] = useState(false);
  async function toggle() {
    const element = video.current;
    if (!element) return;
    if (playing) { element.pause(); return; }
    try {
      setError(false);
      if (ended) element.currentTime = 0;
      await element.play();
      setStarted(true);
    } catch { setError(true); }
  }
  return <div className="motion-study">
    <Image src="/art/vision-ribbon.webp" alt="" fill sizes="(max-width: 800px) 100vw, 45vw" className={started ? "motion-poster poster-hidden" : "motion-poster"} />
    <video ref={video} src="/art/vision-motion.mp4" preload="none" muted playsInline aria-label={t("Animated artwork study", "دراسة حركة للعمل الفني")} onPlay={() => { setPlaying(true); setEnded(false); }} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setEnded(true); }} onError={() => setError(true)} />
    <span className="motion-badge">{t("MOTION STUDY", "دراسة حركة")}</span>
    <button className="motion-play" type="button" aria-label={playing ? t("Pause motion study", "أوقف دراسة الحركة مؤقتًا") : ended ? t("Replay motion study", "أعد تشغيل دراسة الحركة") : t("Play motion study", "شغّل دراسة الحركة")} onClick={() => void toggle()}>{playing ? <Pause size={23} /> : ended ? <RotateCcw size={23} /> : <Play size={23} />}</button>
    <div className="motion-caption"><div><strong>{t("Vision in motion", "خيال يتحرك")}</strong><span>{t("Animated original artwork · 8 sec", "تحريك لعمل أصلي · ٨ ثوانٍ")}</span></div><span className="motion-time">00:08</span></div>
    {error && <p role="status" className="motion-error">{t("Playback is unavailable. You can still explore the studio.", "تعذّر تشغيل الفيديو. يمكنك استكشاف الاستوديو.")}</p>}
  </div>;
}
