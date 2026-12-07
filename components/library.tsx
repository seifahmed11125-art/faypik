"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Heart, Search } from "lucide-react";
import { useState } from "react";
import { useLocalList } from "../lib/local-store";
import { href, pick, type Locale } from "../lib/routes";
import assets from "../lib/collection.json";
import { changeWorkspace, useCloudWorkspace } from "./cloud-workspace";
import { PageHeading } from "./shell";

const types = [
  ["All assets", "الكل"], ["Photos", "صور"], ["3D", "ثلاثي الأبعاد"], ["Vectors", "فيكتور"], ["Mockups", "نماذج عرض"],
] as const;

const arabic: Record<number, string> = {
  1: "أطياف لونية", 2: "عمارة الصحراء", 3: "هوية سائلة", 4: "دراسة نباتية", 5: "طقوس المنتج",
  6: "خطوط المستقبل", 7: "مجموعة المدارات", 8: "أفق هادئ", 9: "أزياء تحريرية", 10: "دراسة تغليف",
};

const isId = (id: unknown): id is number => typeof id === "number" && assets.some((asset) => asset.id === id);

export function Gallery({ locale, saved = false, limit, query = "", photographic = false }: {
  locale: Locale;
  saved?: boolean;
  limit?: number;
  query?: string;
  photographic?: boolean;
}) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const [filter, setFilter] = useState<string>("All assets");
  const [localFavorites, setFavorites] = useLocalList("faypik-saved", isId, "formora-saved");
  const cloud = useCloudWorkspace();
  const favorites = cloud.data?.favorites ?? localFavorites;
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const [storageError, setStorageError] = useState(false);
  async function toggle(id: number, selected: boolean) {
    if (!cloud.data) {
      setStorageError(!setFavorites((current) => selected ? current.filter((item) => item !== id) : [...current, id]));
      return;
    }
    setFavoriteBusy(true);
    setStorageError(false);
    try { await changeWorkspace({ action: "favorite", assetId: id, saved: !selected }); await cloud.reload(); }
    catch { setStorageError(true); }
    finally { setFavoriteBusy(false); }
  }
  const normalized = query.trim().toLocaleLowerCase();
  const visible = assets.filter((asset) =>
    (!saved || favorites.includes(asset.id))
    && (!photographic || !asset.image.endsWith(".svg"))
    && (filter === "All assets" || asset.type === filter)
    && `${asset.title} ${asset.desc} ${asset.type} ${arabic[asset.id]}`.toLocaleLowerCase().includes(normalized)
  ).slice(0, limit);

  return (
    <>
      {limit === undefined && <div className="filters" aria-label={t("Filter by asset type", "التصفية حسب نوع الأصل")}>
        {types.map(([name, translation]) => <button type="button" key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>{t(name, translation)}</button>)}
      </div>}
      {(storageError || cloud.error) && <p role="alert" className="notice">{t("Favorites could not be updated.", "تعذّر تحديث المفضلة.")}</p>}
      {visible.length > 0 ? <div className="asset-grid">
        {visible.map((asset, index) => {
          const title = t(asset.title, arabic[asset.id]);
          const selected = favorites.includes(asset.id);
          return (
            <article className="asset" key={asset.id}>
              <div className="asset-image">
                <Image src={asset.image} alt={title} fill loading={index === 0 ? "eager" : undefined} sizes="(max-width: 580px) 47vw, (max-width: 1100px) 33vw, 22vw" />
                <span className="asset-kind">{t(asset.type, types.find(([name]) => name === asset.type)?.[1] ?? asset.type)}</span>
                <button type="button" className="favorite" aria-label={`${selected ? t("Remove from favorites", "إزالة من المفضلة") : t("Save to favorites", "حفظ في المفضلة")} · ${title}`}
                  aria-pressed={selected} disabled={favoriteBusy || cloud.loading || cloud.error} onClick={() => void toggle(asset.id, selected)}>
                  <Heart size={17} />
                </button>
              </div>
              <div className="asset-meta"><strong>{title}</strong><small>{t(asset.desc, "عمل تصوّري")}</small></div>
            </article>
          );
        })}
      </div> : <div className="empty" role="status">{saved && !favorites.length ? t("Save an asset from the library to find it here.", "احفظ أصلًا من المكتبة لتجده هنا.") : t("No matching assets.", "لا توجد أصول مطابقة.")}</div>}
    </>
  );
}

export function Library({ locale, saved = false }: { locale: Locale; saved?: boolean }) {
  const search = useSearchParams().get("q")?.slice(0, 120) ?? "";
  const t = (en: string, ar: string) => pick(locale, en, ar);
  return (
    <>
      <PageHeading title={saved ? t("My Assets", "المحفوظات") : t("Asset Library", "مكتبة الأصول")}
        description={saved ? t("Your saved concept artwork.", "أعمال التصوّر اللي حفظتها.") : t("Browse original concept artwork for visual reference. Licensed stock is pending.", "تصفّح أعمال التصوّر الأصلية للإلهام البصري. مكتبة الأصول المرخّصة قيد الإعداد.")} />
      <form className="searchbar library-search" action={href(locale, saved ? "saved" : "library")} role="search" key={"search:" + search}>
        <Search size={18} /><input defaultValue={search} name="q" type="search" maxLength={120} aria-label={t("Search assets", "البحث عن أصول")} placeholder={t("Search the collection", "ابحث في المجموعة")} />
        <button type="submit" className="button secondary">{t("Search", "بحث")}</button>
      </form>
      <Gallery locale={locale} saved={saved} query={search} key={"gallery:" + search} />
    </>
  );
}

