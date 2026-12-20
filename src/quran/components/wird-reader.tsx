import { useEffect, useState } from "react";
import { useLanguage } from "@/quran/components/language-provider";
import type { AyahRange } from "@/quran/lib/hifz";

type Ayah = { numberInSurah: number; text: string };
type Loaded = { range: AyahRange; name: string; ayahs: Ayah[] };
const cache = new Map<number, Promise<{ name: string; ayahs: Ayah[] }>>();
function loadSurah(surah: number) {
  if (!cache.has(surah)) {
    cache.set(surah, fetch(`/data/quran/quran-uthmani/${surah}.json`).then((r) => r.json())
      .then((j: { data: { name: string; ayahs: Ayah[] } }) => ({ name: j.data.name, ayahs: j.data.ayahs }))
      .catch((e: unknown) => { cache.delete(surah); throw e; }));
  }
  return cache.get(surah) ?? Promise.reject(new Error("missing"));
}

const BASMALA = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
const EASTERN = "٠١٢٣٤٥٦٧٨٩";
const toEastern = (n: number) => String(n).replace(/\d/g, (d) => EASTERN[Number(d)] ?? d);

function AyahMarker({ n }: { n: number }) {
  return (
    <span className="mx-[3px] inline-flex items-center justify-center align-middle text-primary" style={{ width: "1.6em", height: "1.6em" }}>
      <svg viewBox="0 0 32 32" width="1.5em" height="1.5em" aria-hidden>
        <circle cx="16" cy="16" r="15" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.5" />
        <text x="16" y="21" textAnchor="middle" fontFamily="Amiri,serif" fontSize="13" fill="currentColor" opacity="0.75">{toEastern(n)}</text>
      </svg>
    </span>
  );
}

/** Shows only the given portion as written Quran: continuous mushaf-style text with surah headings. */
export function WirdReader({ ranges }: { ranges: AyahRange[] }) {
  const { t: tr } = useLanguage();
  const [parts, setParts] = useState<Loaded[] | null>(null);
  const [failed, setFailed] = useState(false);
  const key = ranges.map((r) => `${r.surah}:${r.from}-${r.to}`).join(",");
  useEffect(() => {
    let live = true;
    setParts(null); setFailed(false);
    Promise.all(ranges.map(async (range) => {
      const surah = await loadSurah(range.surah);
      return { range, name: surah.name, ayahs: surah.ayahs.filter((a) => a.numberInSurah >= range.from && a.numberInSurah <= range.to) };
    })).then((loaded) => { if (live) setParts(loaded); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (failed) return <p role="alert" className="font-sans text-sm text-foreground">{tr("تعذّر تحميل الآيات. حاول مرة أخرى.")}</p>;
  if (!parts) return <div className="h-40 animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" aria-hidden />;
  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-xs" data-testid="wird-reader">
      {parts.map(({ range, name, ayahs }) => {
        const opens = range.from === 1;
        // The basmala heads the surah on its own line (al-Fatiha's first ayah is the basmala; at-Tawba has none).
        const split = opens && range.surah !== 1 && range.surah !== 9;
        return (
          <section key={`${range.surah}:${range.from}`} className="border-b border-border/60 last:border-b-0">
            <h3 className="bg-primary/5 px-4 py-2 text-center font-serif text-xl font-bold text-primary">
              {name}{!opens && <span className="ms-2 font-sans text-xs font-normal text-muted-foreground">{tr("من الآية")} {range.from}</span>}
            </h3>
            {split && <p dir="rtl" lang="ar" className="quran-text px-4 pt-3 text-center! text-xl text-primary">{BASMALA}</p>}
            <p dir="rtl" lang="ar" className="quran-text px-5 py-4 text-justify text-[28px] leading-[2.8] text-foreground">
              {ayahs.map((a) => {
                // The stored first ayah opens with the four words of the basmala, shown above on its own line.
                const text = split && a.numberInSurah === 1 ? a.text.replace(/\uFEFF/g, "").trim().split(/\s+/).slice(4).join(" ") : a.text;
                return <span key={a.numberInSurah} data-ayah={a.numberInSurah}>{text}<AyahMarker n={a.numberInSurah} /> </span>;
              })}
            </p>
          </section>
        );
      })}
    </div>
  );
}
