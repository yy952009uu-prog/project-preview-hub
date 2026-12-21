import { useLanguage } from "@/quran/components/language-provider";
import { useState } from "react";
import { Link } from "@/quran/wouter-shim";
import { ChevronRight, Heart } from "lucide-react";
import { useSurahList } from "@/quran/hooks/useSurahList";
import { useFavorites } from "@/quran/hooks/useFavorites";
import { Skeleton } from "@/quran/components/ui/skeleton";

export default function QuranAudio() {
  const { t: tr, dir: uiDir, language, locale } = useLanguage();
  const { surahs, loading, error } = useSurahList();
  const { isFavorite, toggle } = useFavorites();
  const [tab, setTab] = useState<"all" | "favorites">("all");
  const displayed = tab === "favorites"
    ? surahs.filter((s) => isFavorite(s.number))
    : surahs;

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-10" dir={uiDir}>
      {/* header */}
      <div className="flex items-center gap-3 pt-2">
        <Link href="/" className="text-muted-foreground hover:text-primary transition-colors" data-testid="link-back-home">
          <ChevronRight className="w-6 h-6" />
        </Link>
        <div>
          <h1 className="font-serif text-2xl text-primary font-bold">{tr("القرآن الكريم المرتل")}</h1>
          <p className="text-muted-foreground text-sm font-sans">{tr("بصوت الشيخ محمد صديق المنشاوي")}</p>
        </div>
      </div>

      {/* tabs */}
      <div className="flex gap-2 bg-muted rounded-2xl p-1">
        <button onClick={() => setTab("all")}
          className={`flex-1 py-2.5 rounded-xl font-serif text-sm font-bold transition-all ${
            tab === "all" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground"
          }`}>
          {tr("كل السور")}</button>
        <button onClick={() => setTab("favorites")}
          className={`flex-1 py-2.5 rounded-xl font-serif text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
            tab === "favorites" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground"
          }`}>
          <Heart className="w-3.5 h-3.5" />
          {tr("المفضلة")}</button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 text-red-700 rounded-xl text-center font-sans text-sm">
          {tr("تعذّر تحميل قائمة السور. يرجى المحاولة لاحقاً.")}</div>
      )}

      {tab === "favorites" && !loading && displayed.length === 0 && (
        <div className="text-center py-12 space-y-2">
          <Heart className="w-10 h-10 text-muted-foreground mx-auto opacity-40" />
          <p className="font-serif text-lg text-muted-foreground">{tr("لا توجد سور في المفضلة")}</p>
          <p className="font-sans text-sm text-muted-foreground">{tr("اضغط على القلب بجانب أي سورة لإضافتها")}</p>
        </div>
      )}

      <div className="space-y-2">
        {loading
          ? Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 p-4 rounded-xl border border-border">
                <Skeleton className="w-10 h-10 rounded-full" />
                <div className="flex-1 space-y-1">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))
          : displayed.map((surah) => (
              <div key={surah.number}
                className="flex items-center gap-3 rounded-xl border border-border hover:border-primary hover:bg-primary/5 transition-all group"
                data-testid={`link-surah-audio-${surah.number}`}>

                {/* favorite heart */}
                <button
                  onClick={(e) => { e.stopPropagation(); toggle(surah.number); }}
                  className={`p-3 pl-4 transition-colors flex-shrink-0 ${
                    isFavorite(surah.number) ? "text-rose-500" : "text-border hover:text-rose-400"
                  }`}
                  data-testid={`btn-fav-${surah.number}`}
                  title={isFavorite(surah.number) ? tr("إزالة من المفضلة") : tr("إضافة للمفضلة")}>
                  <Heart className="w-4 h-4" fill={isFavorite(surah.number) ? "currentColor" : "none"} />
                </button>

                {/* main clickable area */}
                <Link href={`/quran-audio/${surah.number}`}
                  className="flex-1 flex items-center gap-3 py-3 pr-0 pl-4 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <span className="font-sans text-primary font-semibold text-xs">{surah.number}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-serif text-xl text-foreground">{language !== "ar" ? surah.englishName : surah.name}</p>
                    <p className="font-sans text-xs text-muted-foreground">{surah.englishName} — {surah.englishNameTranslation}</p>
                  </div>
                  <div className="flex-shrink-0">
                    <span className="font-sans text-xs text-muted-foreground px-2 py-1 rounded-full bg-muted">
                      {surah.numberOfAyahs} {tr("آية")}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0 rotate-180" />
                </Link>
              </div>
            ))}
      </div>
    </div>
  );
}
