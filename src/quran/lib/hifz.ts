/** Memorization plan rules: daily portion, spaced review and commitment streak. Pure functions, stored locally. */
export interface HifzPlan { surah: number; nextAyah: number; ayahsPerDay: number; direction: "forward" | "backward"; reviewPerDay?: number }
export interface HifzSegment { id: string; surah: number; from: number; to: number; memorizedOn: string; stage: number; nextReview: string; lastReviewed?: string }

/** Days after memorizing (then after each review) when a portion comes back for review. */
export const REVIEW_INTERVALS = [1, 3, 7, 14, 30, 60];

export function dayKey(date: Date): string {
  const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, "0"), d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
export function addDays(day: string, days: number): string {
  const [y = 1970, m = 1, d = 1] = day.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + days));
}

/** Today's portion: from the plan's next ayah, never past the end of its surah. */
export function todaysWird(plan: HifzPlan, surahLength: number): { surah: number; from: number; to: number } {
  const from = Math.min(Math.max(1, plan.nextAyah), surahLength);
  return { surah: plan.surah, from, to: Math.min(surahLength, from + Math.max(1, plan.ayahsPerDay) - 1) };
}

/** Moves the plan past a finished portion; at a surah's end it continues with the next surah in the chosen direction. */
export function advancePlan(plan: HifzPlan, finishedTo: number, surahLength: number): HifzPlan | null {
  if (finishedTo < surahLength) return { ...plan, nextAyah: finishedTo + 1 };
  const surah = plan.direction === "forward" ? plan.surah + 1 : plan.surah - 1;
  if (surah < 1 || surah > 114) return null;
  return { ...plan, surah, nextAyah: 1 };
}

export function newSegment(surah: number, from: number, to: number, today: string): HifzSegment {
  return { id: `${surah}:${from}-${to}:${today}`, surah, from, to, memorizedOn: today, stage: 0, nextReview: addDays(today, REVIEW_INTERVALS[0] ?? 1) };
}

export function dueSegments(segments: HifzSegment[], today: string): HifzSegment[] {
  return segments.filter((s) => s.nextReview <= today).sort((a, b) => a.nextReview.localeCompare(b.nextReview));
}

export type ReviewGrade = "good" | "hesitant" | "weak";

/** A good review moves the portion to a longer interval, a hesitant one repeats the same interval, a weak one brings it back tomorrow. */
export function reviewSegment(segment: HifzSegment, today: string, remembered: boolean | ReviewGrade): HifzSegment {
  const grade: ReviewGrade = remembered === true ? "good" : remembered === false ? "weak" : remembered;
  const stage = grade === "good" ? Math.min(segment.stage + 1, REVIEW_INTERVALS.length - 1) : grade === "hesitant" ? segment.stage : 0;
  return { ...segment, stage, lastReviewed: today, nextReview: addDays(today, grade === "weak" ? 1 : (REVIEW_INTERVALS[stage] ?? 60)) };
}

/** Today's review list: the daily limit counts portions already reviewed today, so finishing some does not pull in more. */
export function todaysReview(segments: HifzSegment[], today: string, limit: number): { due: HifzSegment[]; waiting: number; done: number } {
  const done = segments.filter((s) => s.lastReviewed === today).length;
  const all = dueSegments(segments, today);
  const due = all.slice(0, Math.max(0, limit - done));
  return { due, waiting: all.length - due.length, done };
}

/** What was memorized today in the surah worked on last, as one range: "done" names the finished ayahs, not the next portion. */
export function memorizedToday(segments: HifzSegment[], today: string): { surah: number; from: number; to: number } | null {
  const mine = segments.filter((s) => s.memorizedOn === today);
  const last = mine[mine.length - 1];
  if (!last) return null;
  const same = mine.filter((s) => s.surah === last.surah);
  return { surah: last.surah, from: Math.min(...same.map((s) => s.from)), to: Math.max(...same.map((s) => s.to)) };
}

/** Distinct memorized ayahs, so a portion memorized twice is counted once. */
export function memorizedAyahCount(segments: HifzSegment[]): number {
  const seen = new Set<string>();
  for (const s of segments) for (let a = s.from; a <= s.to; a++) seen.add(`${s.surah}:${a}`);
  return seen.size;
}

/** Consecutive committed days ending today (or yesterday, so the streak is not lost before today's work). */
export function currentStreak(days: string[], today: string): number {
  const set = new Set(days);
  let day = set.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (set.has(day)) { count++; day = addDays(day, -1); }
  return count;
}
