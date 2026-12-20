import { useEffect, useRef, useState } from "react";
import { RecitationTrainer } from "@/quran/components/recitation-trainer";
import { loadHifzReminders, saveHifzReminders, type HifzReminders } from "@/quran/lib/reminders";
import { toast } from "sonner";
import { Link as PlanLink, useNavigate, useSearch } from "@tanstack/react-router";
import { WirdReader } from "@/quran/components/wird-reader";
import pageStarts from "@/quran/data/mushaf-pages.json";
import { Link } from "@/quran/wouter-shim";
import { BookOpen, BookOpenCheck, ChevronLeft, ChevronRight, Eye, EyeOff, Flame, Headphones, RotateCcw, Play, Pause, Bell, Mic, Repeat } from "lucide-react";
import { BetaNotice } from "@/quran/components/beta-notice";
import { useLanguage } from "@/quran/components/language-provider";
import { useSurahList } from "@/quran/hooks/useSurahList";
import { MUSHAF_PAGES, advancePlan, currentStreak, dayKey, khatmaPagesPerDay, khatmaPortion, memorizedAyahCount, memorizedRanges, memorizedToday, newSegment, reviewPortion, todaysWird, type AyahRange, type HifzPlan } from "@/quran/lib/hifz";
import { bumpStats, getHifz, getStats, saveHifz, type HifzState, type PersonalStats } from "@/quran/lib/personal-store";

const ayahCache = new Map<number, Promise<{ numberInSurah: number; text: string }[]>>();
function loadAyahs(surah: number) {
  if (!ayahCache.has(surah)) {
    ayahCache.set(surah, fetch(`/data/quran/quran-uthmani/${surah}.json`).then((r) => r.json())
      .then((j: { data: { ayahs: { numberInSurah: number; text: string }[] } }) => j.data.ayahs)
      .catch(() => { ayahCache.delete(surah); return []; }));
  }
  return ayahCache.get(surah) ?? Promise.resolve([]);
}

function AyahBlock({ surah, from, to, hidden }: { surah: number; from: number; to: number; hidden: boolean }) {
  const [ayahs, setAyahs] = useState<{ numberInSurah: number; text: string }[]>([]);
  const [shown, setShown] = useState<Record<number, boolean>>({});
  useEffect(() => { setShown({}); void loadAyahs(surah).then((all) => setAyahs(all.filter((a) => a.numberInSurah >= from && a.numberInSurah <= to))); }, [surah, from, to]);
  useEffect(() => setShown({}), [hidden]);
  return (
    <div className="space-y-2">
      {ayahs.map((a) => {
        const covered = hidden && !shown[a.numberInSurah];
        return (
          <button key={a.numberInSurah} type="button" onClick={() => hidden && setShown((s) => ({ ...s, [a.numberInSurah]: !s[a.numberInSurah] }))}
            className={`block w-full rounded-xl border border-border p-3 text-right quran-text text-xl leading-loose transition ${covered ? "bg-muted text-transparent select-none [text-shadow:0_0_12px_hsl(var(--foreground)/0.35)]" : "bg-background text-foreground"}`}>
            {a.text} <span className="text-sm text-primary">﴿{a.numberInSurah}﴾</span>
          </button>
        );
      })}
    </div>
  );
}


const ayahUrl = (s: number, a: number) => `https://everyayah.com/data/Minshawy_Murattal_128kbps/${String(s).padStart(3, "0")}${String(a).padStart(3, "0")}.mp3`;

/** Plays the portion ayah by ayah; with auto-continue on, the next ayah starts when one ends. */
function AyahPlayer({ surah, from, to }: { surah: number; from: number; to: number }) {
  const { t: tr } = useLanguage();
  const audio = useRef<HTMLAudioElement | null>(null);
  const [ayah, setAyah] = useState(from);
  const [playing, setPlaying] = useState(false);
  const [auto, setAuto] = useState(true);
  const [repeat, setRepeat] = useState(1);
  const plays = useRef(0);
  useEffect(() => { setAyah(from); setPlaying(false); audio.current?.pause(); }, [surah, from, to]);
  const play = (a: number) => {
    const el = audio.current; if (!el) return;
    setAyah(a); el.src = ayahUrl(surah, a); void el.play().then(() => setPlaying(true)).catch(() => { setPlaying(false); toast.error(tr("تعذّر تشغيل التلاوة، تحقق من الاتصال بالإنترنت.")); });
  };
  const onEnded = () => {
    plays.current++;
    if (plays.current < repeat) { play(ayah); return; }
    plays.current = 0;
    if (auto && ayah < to) play(ayah + 1); else setPlaying(false);
  };
  return (
    <div className="space-y-2 rounded-xl border border-border p-3 font-sans text-sm">
      <audio ref={audio} onEnded={onEnded} onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)} preload="none" />
      <div className="flex items-center gap-2">
        <button onClick={() => (playing ? audio.current?.pause() : play(ayah))} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground" aria-label={tr("استماع")}>
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}</button>
        <select value={ayah} onChange={(e) => play(Number(e.target.value))} className="min-w-0 flex-1 rounded-xl border border-border bg-background px-2 py-2">
          {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((n) => <option key={n} value={n}>{tr("الآية")} {n}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-1"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />{tr("تشغيل الآية التالية تلقائياً")}</label>
        <label className="flex items-center gap-1"><Repeat className="h-3 w-3" />{tr("تكرار كل آية")}
          <select value={repeat} onChange={(e) => setRepeat(Number(e.target.value))} className="rounded border border-border bg-background px-1">{[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
      </div>
    </div>
  );
}

function Stepper({ value, onChange, min = 1, max = 50, step = 1 }: { value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => onChange(Math.max(min, value - step))} className="h-9 w-9 rounded-full border border-border text-lg">−</button>
      <span className="min-w-8 text-center text-lg font-bold text-primary">{value}</span>
      <button type="button" onClick={() => onChange(Math.min(max, value + step))} className="h-9 w-9 rounded-full border border-border text-lg">+</button>
    </div>
  );
}

function TrainerLoader({ surah, from, to, startHidden }: { surah: number; from: number; to: number; startHidden: boolean }) {
  const { t: tr } = useLanguage();
  const [ayahs, setAyahs] = useState<{ numberInSurah: number; text: string }[] | null>(null);
  useEffect(() => {
    let live = true;
    void loadAyahs(surah).then((all) => { if (live) setAyahs(all.filter((a) => a.numberInSurah >= from && a.numberInSurah <= to)); });
    return () => { live = false; };
  }, [surah, from, to]);
  if (!ayahs) return null;
  return ayahs.length ? <RecitationTrainer ayahs={ayahs} startHidden={startHidden} /> : <p role="alert" className="font-sans text-sm text-foreground">{tr("تعذّر تحميل الآيات. حاول مرة أخرى.")}</p>;
}

export default function Hifz() {
  const { t: tr, dir } = useLanguage();
  const { surahs } = useSurahList();
  const [state, setState] = useState<HifzState>({ plan: null, segments: [], committedDays: [] });
  const [stats, setStats] = useState<PersonalStats>({ listenSeconds: 0, readSessions: 0, reviews: 0, activeDays: [] });
  const search = useSearch({ from: "/hifz" });
  const view = search.view;
  const [extra, setExtra] = useState(false);
  const [hidden, setHidden] = useState(false);
  const navigate = useNavigate();
  const [khDays, setKhDays] = useState(30);
  const [draft, setDraft] = useState<HifzPlan>({ surah: 114, nextAyah: 1, ayahsPerDay: 5, direction: "backward" });
  const [stopAt, setStopAt] = useState<number | null>(null);
  const [rem, setRem] = useState<HifzReminders>({ memorizeEnabled: false, memorizeTime: "06:00", reviewEnabled: false, reviewTime: "20:00" });
  const [practice, setPractice] = useState<{ surah: number; from: number; to: number } | null>(null);
  const today = dayKey(new Date());
  useEffect(() => { setState(getHifz()); setStats(getStats()); setRem(loadHifzReminders()); }, []);
  const update = (next: HifzState) => { setState(next); saveHifz(next); setStats(getStats()); };
  const commit = (s: HifzState) => (s.committedDays.includes(today) ? s.committedDays : [...s.committedDays, today]);
  const lengthOf = (n: number) => surahs.find((s) => s.number === n)?.numberOfAyahs ?? 0;
  const nameOf = (n: number) => surahs.find((s) => s.number === n)?.name ?? String(n);

  const plan = state.plan;
  const wird = plan && lengthOf(plan.surah) ? todaysWird(plan, lengthOf(plan.surah)) : null;
  const done = memorizedToday(state.segments, today);
  const doneToday = done !== null;
  // Review of what is memorized: a chosen number of ayahs a day, cycling through everything memorized.
  const reviewPlan = state.review ?? { ayahsPerDay: 20 };
  const memorized = memorizedRanges(state.segments);
  const revPortion = memorized.length ? reviewPortion(memorized, reviewPlan.cursor, reviewPlan.ayahsPerDay) : null;
  const revDone = reviewPlan.doneOn === today;
  // Khatma: the whole mushaf in the chosen number of days, a fixed number of pages a day.
  const khatma = state.khatma ?? null;
  const khPortion = khatma && surahs.length === 114 ? khatmaPortion(pageStarts, lengthOf, khatma.page, khatmaPagesPerDay(khatma.days)) : null;
  const khDone = khatma?.doneOn === today;
  const pendingReviews = (revPortion && !revDone ? 1 : 0) + (khatma && !khDone ? 1 : 0);
  const rangesLabel = (ranges: AyahRange[]) => ranges.map((r) => `${nameOf(r.surah)} (${r.from}–${r.to})`).join("، ");
  const memorizedAyahs = memorizedAyahCount(state.segments);
  const streak = currentStreak(state.committedDays, today);
  const setPlan = (p: Partial<HifzPlan>) => plan && update({ ...state, plan: { ...plan, ...p } });
  useEffect(() => setStopAt(null), [wird?.surah, wird?.from, wird?.to]);

  function finishWird() {
    if (!plan || !wird) return;
    const to = stopAt ?? wird.to;
    const next = advancePlan(plan, to, lengthOf(plan.surah));
    update({ plan: next, segments: [...state.segments, newSegment(wird.surah, wird.from, to, today)], committedDays: commit(state) });
    setHidden(false);
    setExtra(false);
    toast.success(tr("أحسنت! تم حفظ تقدمك وستكمل من حيث توقفت."));
  }
  function finishReview() {
    if (!revPortion?.next) return;
    bumpStats({ reviews: 1 });
    update({ ...state, review: { ayahsPerDay: reviewPlan.ayahsPerDay, cursor: revPortion.next, doneOn: today, done: revPortion.ranges }, committedDays: commit(state) });
    toast.success(tr("أحسنت! سُجّلت مراجعة اليوم."));
    void navigate({ to: "/hifz", search: { view: "review" } });
  }
  function finishKhatma() {
    if (!khatma || !khPortion) return;
    bumpStats({ reviews: 1 });
    const finished = khPortion.toPage >= MUSHAF_PAGES;
    update({
      ...state, committedDays: commit(state),
      khatma: finished ? null : { ...khatma, page: khPortion.toPage + 1, doneOn: today, done: [khPortion.fromPage, khPortion.toPage] },
      ...(finished ? { khatmaCount: (state.khatmaCount ?? 0) + 1 } : {}),
    });
    toast.success(finished ? tr("مبارك! أتممت ختمة القرآن الكريم.") : tr("أحسنت! سُجّل ورد الختمة اليوم."));
    void navigate({ to: "/hifz", search: { view: "review" } });
  }
  async function saveRem(next: HifzReminders) {
    setRem(next);
    const ok = await saveHifzReminders(next);
    if (!ok && (next.memorizeEnabled || next.reviewEnabled)) toast(tr("التذكيرات تعمل في تطبيق الهاتف بعد السماح بالإشعارات."));
  }
  // Reading practice opens as its own screen with the portion blurred, so each spoken word appears in order.
  const practiceOf = (r: { surah: number; from: number; to: number }) => ({ view: "practice" as const, s: r.surah, f: r.from, t: r.to, hide: 1 });
  useEffect(() => { setPractice(null); setExtra(false); }, [view, search.s, search.f, search.t]);
  const changePlan = () => { if (plan) { setDraft(plan); update({ ...state, plan: null }); } };

  const card = "rounded-2xl border border-border bg-card p-4 space-y-3";
  const field = "w-full rounded-xl border border-border bg-background px-3 py-2";
  const taskRow = "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-muted/50 px-3 py-2.5 text-start text-sm";
  const pct = Math.min(100, (memorizedAyahs / 6236) * 100);
  const titles = { memorize: "الحفظ", review: "المراجعة", practice: "تجربة القراءة", read: search.k === "k" ? "ورد الختمة" : "ورد المراجعة" } as const;
  const openBtn = "flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 font-sans font-semibold text-primary-foreground";
  const Arrow = dir === "rtl" ? ChevronLeft : ChevronRight;
  const tile = "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-4 font-sans transition hover:border-primary";
  const tileIcon = "flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary";
  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-10 pt-2" dir={dir}>
      <div className="flex items-center gap-3">
        {view
          ? <PlanLink to="/hifz" search={view === "read" ? { view: "review" } : {}} aria-label={tr("العودة لخطة الحفظ")} className="text-muted-foreground hover:text-primary" data-testid="link-back-plan"><ChevronRight className="h-6 w-6 ltr:rotate-180" /></PlanLink>
          : <Link href="/" className="text-muted-foreground hover:text-primary"><ChevronRight className="h-6 w-6 ltr:rotate-180" /></Link>}
        <div className="min-w-0 flex-1">
          <h1 className="font-serif text-3xl font-bold text-primary">{tr(view ? titles[view] : "خطة الحفظ والمراجعة")}</h1>
          <p className="font-sans text-sm text-muted-foreground">{tr(view ? "خطة الحفظ والمراجعة" : "ورد يومي وخطة حفظ")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 font-sans text-sm font-bold" title={tr("أيام متتالية")}>
          <Flame className="h-4 w-4 text-accent" />{streak}<span className="sr-only">{tr("أيام متتالية")}</span>
        </div>
      </div>

      {/* the plan's home: each row opens its own screen */}
      {!view && (
        <nav className="space-y-3" aria-label={tr("مهام اليوم")}>
          <h2 className="font-serif text-lg text-primary">{tr("مهام اليوم")}</h2>
          <PlanLink to="/hifz" search={{ view: "memorize" }} className={tile} data-testid="task-memorize">
            <span className={tileIcon}><BookOpen className="h-5 w-5" /></span>
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">{tr("الحفظ")}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {done ? `${tr("ورد الحفظ")}: ${nameOf(done.surah)} (${done.from}–${done.to})` : wird ? `${tr("ورد الحفظ")}: ${nameOf(wird.surah)} (${wird.from}–${wird.to})` : tr("ابدأ خطة الحفظ")}</span>
              {(done || wird) && <span className={`block text-xs font-semibold ${done ? "text-emerald-700" : "text-accent"}`}>{done ? tr("تم ✓") : tr("لم يُنجز بعد")}</span>}
            </span>
            <Arrow className="h-5 w-5 text-muted-foreground" />
          </PlanLink>
          <PlanLink to="/hifz" search={{ view: "review" }} className={tile} data-testid="task-review">
            <span className={tileIcon}><RotateCcw className="h-5 w-5" /></span>
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">{tr("المراجعة")}</span>
              <span className="block truncate text-xs text-muted-foreground">{tr("مراجعة المحفوظ وختمة القرآن")}</span>
              <span className={`block text-xs font-semibold ${pendingReviews ? "text-accent" : "text-emerald-700"}`}>
                {pendingReviews ? tr("لم يُنجز بعد") : revPortion || khatma ? tr("تم ✓") : tr("لا مراجعة اليوم")}</span>
            </span>
            <Arrow className="h-5 w-5 text-muted-foreground" />
          </PlanLink>
          <PlanLink to="/hifz" search={{ view: "practice" }} className={tile} data-testid="task-practice">
            <span className={tileIcon}><Mic className="h-5 w-5" /></span>
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">{tr("تجربة القراءة")}</span>
              <span className="block truncate text-xs text-muted-foreground">{tr("اقرأ بصوتك وتحقق من حفظك")}</span>
            </span>
            <Arrow className="h-5 w-5 text-muted-foreground" />
          </PlanLink>
        </nav>
      )}

      {view === "memorize" && (!plan ? (
        <section className={card}>
          <h2 className="font-serif text-xl text-primary">{state.segments.length ? tr("أكملت الخطة، ابدأ خطة جديدة") : tr("ابدأ خطة الحفظ")}</h2>
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3 font-sans text-sm">
            <label className="block space-y-1"><span className="text-muted-foreground">{tr("ابدأ من سورة")}</span>
              <select value={draft.surah} onChange={(e) => setDraft({ ...draft, surah: Number(e.target.value), nextAyah: 1 })} className={field} data-testid="select-hifz-surah">
                {surahs.map((s) => <option key={s.number} value={s.number}>{s.number}. {s.name}</option>)}
              </select></label>
            <label className="block space-y-1"><span className="text-muted-foreground">{tr("ابدأ من الآية")}</span>
              <input type="number" inputMode="numeric" min={1} max={lengthOf(draft.surah) || 286} value={draft.nextAyah}
                onChange={(e) => setDraft({ ...draft, nextAyah: Math.min(lengthOf(draft.surah) || 286, Math.max(1, Number(e.target.value) || 1)) })} className={field} /></label>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-3 py-2 font-sans text-sm">
            <span className="text-muted-foreground">{tr("آيات الحفظ يومياً")}</span><Stepper value={draft.ayahsPerDay} onChange={(n) => setDraft({ ...draft, ayahsPerDay: n })} />
          </div>
          <label className="block space-y-1 font-sans text-sm"><span className="text-muted-foreground">{tr("الاتجاه بعد السورة")}</span>
            <select value={draft.direction} onChange={(e) => setDraft({ ...draft, direction: e.target.value as HifzPlan["direction"] })} className={field}>
              <option value="backward">{tr("السورة السابقة (من جزء عم)")}</option>
              <option value="forward">{tr("السورة التالية")}</option>
            </select></label>
          <button onClick={() => update({ ...state, plan: draft })} className="w-full rounded-xl bg-primary py-3 font-sans font-semibold text-primary-foreground" data-testid="button-start-plan">{tr("ابدأ الخطة")}</button>
        </section>
      ) : wird && (<>
        {done && (
          <section className={`${card} font-sans`} data-testid="wird-done">
            <p className="rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-700">{tr("أتممت ورد اليوم")}: {nameOf(done.surah)} ({done.from}–{done.to}) ✓</p>
            {!extra && <button onClick={() => setExtra(true)} className="w-full rounded-xl border border-primary py-2.5 text-sm font-semibold text-primary" data-testid="button-next-wird">
              {tr("ابدأ الورد التالي")}: {nameOf(wird.surah)} ({wird.from}–{wird.to})</button>}
          </section>
        )}
        {(!done || extra) && (
        <section className={card}>
          <h2 className="font-serif text-xl text-primary">{tr(done ? "الورد التالي" : "ورد الحفظ")}: {nameOf(wird.surah)} ({wird.from}–{wird.to})</h2>
          <p className="font-sans text-xs leading-6 text-muted-foreground">{tr("استمع للآيات وكررها، ثم أخفِها وسمّع من حفظك، ثم سجّل ما حفظته.")}</p>
          <AyahPlayer surah={wird.surah} from={wird.from} to={wird.to} />
          <div className="grid grid-cols-2 gap-2 font-sans text-sm">
            <button onClick={() => setHidden((h) => !h)} className="flex items-center justify-center gap-1.5 rounded-xl border border-border px-2 py-2.5" data-testid="button-hide-ayahs">
              {hidden ? <Eye className="h-4 w-4 shrink-0" /> : <EyeOff className="h-4 w-4 shrink-0" />}{hidden ? tr("إظهار الآيات") : tr("إخفاء الآيات للاختبار")}
            </button>
            <PlanLink to="/hifz" search={practiceOf(wird)} className="flex items-center justify-center gap-1.5 rounded-xl border border-primary px-2 py-2.5 text-primary" data-testid="link-recite-wird"><Mic className="h-4 w-4 shrink-0" />{tr("سمّع الورد بصوتك")}</PlanLink>
          </div>
          {hidden && <p className="font-sans text-xs text-muted-foreground">{tr("سمّع الآية ثم اضغط عليها لتتأكد.")}</p>}
          <AyahBlock surah={wird.surah} from={wird.from} to={wird.to} hidden={hidden} />
          <div className="space-y-3 border-t border-border pt-3">
            <label className="flex items-center justify-between gap-2 font-sans text-sm">
              <span className="text-muted-foreground">{tr("حفظت حتى الآية")}</span>
              <select value={stopAt ?? wird.to} onChange={(e) => setStopAt(Number(e.target.value))} className="rounded-xl border border-border bg-background px-2 py-1.5">
                {Array.from({ length: wird.to - wird.from + 1 }, (_, i) => wird.from + i).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <button onClick={finishWird} className="w-full rounded-xl bg-primary py-3 font-sans font-semibold text-primary-foreground" data-testid="button-finish-wird">
              {doneToday ? tr("حفظت مقداراً إضافياً") : tr("حفظت ورد اليوم")}</button>
          </div>
          <details className="rounded-xl border border-border px-3 py-2 font-sans text-sm">
            <summary className="cursor-pointer text-muted-foreground">{tr("إعدادات الخطة")}</summary>
            <div className="mt-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{tr("عدد آيات الورد")}</span>
                <Stepper value={plan.ayahsPerDay} onChange={(n) => setPlan({ ayahsPerDay: n })} />
              </div>
              <button onClick={changePlan} className="text-xs text-muted-foreground underline">{tr("تغيير الخطة")}</button>
            </div>
          </details>
        </section>
        )}
      </>))}

      {view === "review" && (<>
        <section className={`${card} font-sans`} data-testid="review-memorized">
          <h2 className="flex items-center gap-2 font-serif text-xl text-primary"><RotateCcw className="h-5 w-5" />{tr("مراجعة ما حفظته")}</h2>
          {!revPortion ? <p className="text-sm leading-6 text-muted-foreground">{tr("لم تحفظ شيئاً بعد. ما تسجّله في صفحة الحفظ يظهر هنا لمراجعته.")}</p> : (<>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-3 py-2 text-sm">
              <span className="text-muted-foreground">{tr("آيات المراجعة يومياً")}</span>
              <Stepper value={reviewPlan.ayahsPerDay} min={5} max={300} step={5} onChange={(n) => update({ ...state, review: { ...reviewPlan, ayahsPerDay: n } })} />
            </div>
            {revDone && reviewPlan.done && <p className="rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-semibold leading-6 text-emerald-700" data-testid="review-done">{tr("أتممت مراجعة اليوم")}: {rangesLabel(reviewPlan.done)} ✓</p>}
            <p className="text-sm leading-6 text-foreground"><span className="text-muted-foreground">{tr(revDone ? "الورد التالي" : "ورد اليوم")}: </span><span data-testid="review-portion">{rangesLabel(revPortion.ranges)}</span></p>
            <PlanLink to="/hifz" search={{ view: "read", k: "m" }} className={revDone ? "flex w-full items-center justify-center gap-2 rounded-xl border border-primary py-2.5 text-sm font-semibold text-primary" : openBtn} data-testid="link-open-review">
              <BookOpen className="h-4 w-4" />{tr(revDone ? "راجع الورد التالي" : "افتح ورد المراجعة")}</PlanLink>
            <p className="text-xs leading-5 text-muted-foreground">{tr("محفوظك {0} آية؛ تمرّ عليه كله كل {1} يوماً تقريباً.", memorizedAyahs, Math.max(1, Math.ceil(memorizedAyahs / reviewPlan.ayahsPerDay)))}</p>
          </>)}
        </section>

        <section className={`${card} font-sans`} data-testid="khatma">
          <h2 className="flex items-center gap-2 font-serif text-xl text-primary"><BookOpenCheck className="h-5 w-5" />{tr("ختمة القرآن")}</h2>
          {!khatma ? (<>
            <p className="text-sm leading-6 text-muted-foreground">{tr("حدّد المدة التي تريد أن تختم فيها القرآن، ويقسّم التطبيق المصحف على أيامها.")}</p>
            <label className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-3 py-2 text-sm">
              <span className="text-muted-foreground">{tr("مدة الختمة بالأيام")}</span>
              <input type="number" inputMode="numeric" min={1} max={MUSHAF_PAGES} value={khDays} onChange={(e) => setKhDays(Math.min(MUSHAF_PAGES, Math.max(1, Number(e.target.value) || 1)))} className="w-20 rounded-xl border border-border bg-background px-2 py-1.5 text-center text-lg font-bold text-primary" data-testid="input-khatma-days" />
            </label>
            <div className="flex flex-wrap gap-2 text-xs">
              {[7, 15, 30, 60, 90].map((d) => <button key={d} type="button" onClick={() => setKhDays(d)} aria-pressed={khDays === d} className={`rounded-full border px-3 py-1.5 ${khDays === d ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{tr("{0} يوماً", d)}</button>)}
            </div>
            <p className="text-sm text-foreground">{tr("وردك اليومي: {0} صفحة", khatmaPagesPerDay(khDays))}</p>
            <button onClick={() => update({ ...state, khatma: { days: khDays, page: 1, startedOn: today } })} className={openBtn} data-testid="button-start-khatma">{tr("ابدأ الختمة")}</button>
            {(state.khatmaCount ?? 0) > 0 && <p className="text-xs text-emerald-700">{tr("ختمات أتممتها: {0}", state.khatmaCount ?? 0)}</p>}
          </>) : (<>
            <div className="flex items-end justify-between text-sm">
              <span className="text-muted-foreground">{tr("قرأت {0} من {1} صفحة", khatma.page - 1, MUSHAF_PAGES)}</span>
              <span className="font-semibold text-accent">{Math.round(((khatma.page - 1) / MUSHAF_PAGES) * 100)}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(1, ((khatma.page - 1) / MUSHAF_PAGES) * 100)}%` }} /></div>
            {khDone && khatma.done && <p className="rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-700" data-testid="khatma-done">{tr("أتممت ورد الختمة اليوم")}: {tr("الصفحات {0}–{1}", khatma.done[0], khatma.done[1])} ✓</p>}
            {khPortion && (<>
              <p className="text-sm leading-6 text-foreground"><span className="text-muted-foreground">{tr(khDone ? "الورد التالي" : "ورد اليوم")}: </span>
                <span data-testid="khatma-portion">{tr("الصفحات {0}–{1}", khPortion.fromPage, khPortion.toPage)}</span>
                <span className="block text-xs text-muted-foreground">{nameOf(khPortion.ranges[0]?.surah ?? 1)} {khPortion.ranges[0]?.from} ← {nameOf(khPortion.ranges[khPortion.ranges.length - 1]?.surah ?? 1)} {khPortion.ranges[khPortion.ranges.length - 1]?.to}</span></p>
              <PlanLink to="/hifz" search={{ view: "read", k: "k" }} className={khDone ? "flex w-full items-center justify-center gap-2 rounded-xl border border-primary py-2.5 text-sm font-semibold text-primary" : openBtn} data-testid="link-open-khatma">
                <BookOpen className="h-4 w-4" />{tr(khDone ? "اقرأ الورد التالي" : "افتح ورد الختمة")}</PlanLink>
            </>)}
            <p className="text-xs leading-5 text-muted-foreground">{tr("ختمة في {0} يوماً، {1} صفحة يومياً، بدأت في {2}.", khatma.days, khatmaPagesPerDay(khatma.days), khatma.startedOn)}</p>
            <button onClick={() => { if (window.confirm(tr("هل تريد إلغاء هذه الختمة والبدء من جديد؟"))) { setKhDays(khatma.days); update({ ...state, khatma: null }); } }} className="text-xs text-muted-foreground underline" data-testid="button-cancel-khatma">{tr("إلغاء الختمة أو تغيير المدة")}</button>
          </>)}
        </section>
      </>)}

      {view === "read" && (() => {
        const isKhatma = search.k === "k";
        const ranges = isKhatma ? khPortion?.ranges : revPortion?.ranges;
        if (!ranges?.length) return <p className="rounded-2xl border border-border bg-card p-4 font-sans text-sm text-muted-foreground">{tr("لا يوجد ورد مفتوح الآن. ارجع إلى صفحة المراجعة.")}</p>;
        return (
          <section className="space-y-3" data-testid="read-wird">
            <p className="font-sans text-sm leading-6 text-muted-foreground">{isKhatma && khPortion ? tr("الصفحات {0}–{1}", khPortion.fromPage, khPortion.toPage) : rangesLabel(ranges)}</p>
            <WirdReader ranges={ranges} />
            <button onClick={isKhatma ? finishKhatma : finishReview} className={openBtn} data-testid="button-finish-read">{tr(isKhatma ? "أتممت ورد الختمة" : "أتممت المراجعة")}</button>
          </section>
        );
      })()}

      {view === "practice" && (
        <section className={card}>
          <BetaNotice />
          {(() => {
            const given = search.s ? { surah: search.s, from: search.f ?? 1, to: Math.max(search.t ?? search.f ?? 1, search.f ?? 1) } : null;
            const r = practice ?? given ?? wird ?? { surah: 1, from: 1, to: 7 };
            const len = lengthOf(r.surah) || r.to;
            return (
              <>
                <h2 className="font-serif text-xl text-primary" data-testid="practice-range">{nameOf(r.surah)} ({r.from}–{r.to})</h2>
                <details className="rounded-xl border border-border px-3 py-2 font-sans text-sm" open={!given}>
                <summary className="cursor-pointer text-muted-foreground">{tr("تغيير المقطع")}</summary>
                <div className="mt-2 grid grid-cols-2 gap-2 font-sans text-sm">
                  <select value={r.surah} onChange={(e) => { const n = Number(e.target.value); setPractice({ surah: n, from: 1, to: Math.min(lengthOf(n) || 5, 5) }); }} className="col-span-2 rounded-xl border border-border bg-background px-2 py-2">
                    {surahs.map((s) => <option key={s.number} value={s.number}>{s.number}. {s.name}</option>)}
                  </select>
                  <label className="text-xs text-muted-foreground">{tr("من آية")}
                    <input type="number" inputMode="numeric" min={1} max={len} value={r.from} onChange={(e) => { const f = Math.min(len, Math.max(1, Number(e.target.value) || 1)); setPractice({ surah: r.surah, from: f, to: Math.min(len, Math.max(f, r.to)) }); }} className="w-full rounded-xl border border-border bg-background px-2 py-1.5 text-sm text-foreground" /></label>
                  <label className="text-xs text-muted-foreground">{tr("إلى آية")}
                    <input type="number" inputMode="numeric" min={r.from} max={len} value={r.to} onChange={(e) => setPractice({ surah: r.surah, from: r.from, to: Math.min(len, Math.max(r.from, Number(e.target.value) || r.from)) })} className="w-full rounded-xl border border-border bg-background px-2 py-1.5 text-sm text-foreground" /></label>
                </div>
                </details>
                <TrainerLoader key={`${r.surah}:${r.from}-${r.to}`} surah={r.surah} from={r.from} to={r.to} startHidden={!!search.hide} />
              </>
            );
          })()}
        </section>
      )}

      {!view && (<>
      <section className={`${card} font-sans`} aria-label={tr("إحصاءاتي")}>
        <div className="flex items-end justify-between">
          <div><p className="text-xs text-muted-foreground">{tr("المحفوظ من القرآن")}</p><p className="text-2xl font-bold text-primary">{memorizedAyahs} <span className="text-sm font-normal">{tr("آية")}</span></p></div>
          <p className="text-sm font-semibold text-accent">{pct.toFixed(1)}%</p>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(pct, 1)}%` }} /></div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-muted/50 p-2"><Flame className="mx-auto h-4 w-4 text-accent" /><p className="font-bold">{streak}</p><p className="text-[11px] text-muted-foreground">{tr("أيام متتالية")}</p></div>
          <div className="rounded-xl bg-muted/50 p-2"><RotateCcw className="mx-auto h-4 w-4 text-accent" /><p className="font-bold">{stats.reviews}</p><p className="text-[11px] text-muted-foreground">{tr("مراجعة")}</p></div>
          <div className="rounded-xl bg-muted/50 p-2"><Headphones className="mx-auto h-4 w-4 text-accent" /><p className="font-bold">{Math.round(stats.listenSeconds / 60)}</p><p className="text-[11px] text-muted-foreground">{tr("دقيقة استماع")}</p></div>
        </div>
      </section>

      <section className={`${card} font-sans text-sm`}>
        <h2 className="flex items-center gap-2 font-serif text-lg text-primary"><Bell className="h-5 w-5" />{tr("تذكير بالورد اليومي")}</h2>
        {([["memorizeEnabled", "memorizeTime", "تذكير بورد الحفظ"], ["reviewEnabled", "reviewTime", "تذكير بورد المراجعة"]] as const).map(([en, time, label]) => (
          <div key={en} className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2"><input type="checkbox" checked={rem[en]} onChange={(e) => void saveRem({ ...rem, [en]: e.target.checked })} />{tr(label)}</label>
            <input type="time" value={rem[time]} onChange={(e) => void saveRem({ ...rem, [time]: e.target.value })} className="rounded-lg border border-border bg-background px-2 py-1" />
          </div>
        ))}
      </section>
      <p className="text-center font-sans text-[11px] text-muted-foreground">{tr("الإحصاءات محفوظة على هاتفك فقط ولا تُرسل لأي جهة.")}</p>
      </>)}
    </div>
  );
}
