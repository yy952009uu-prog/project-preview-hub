import { describe, expect, it } from "vitest";
import { advancePlan, currentStreak, dueSegments, khatmaPagesPerDay, khatmaPortion, memorizedAyahCount, memorizedRanges, memorizedToday, reviewPortion, newSegment, reviewSegment, todaysReview, todaysWird } from "@/quran/lib/hifz";

describe("hifz plan", () => {
  it("daily portion never passes the surah end", () => {
    expect(todaysWird({ surah: 1, nextAyah: 5, ayahsPerDay: 5, direction: "forward" }, 7)).toEqual({ surah: 1, from: 5, to: 7 });
  });
  it("continues with the next surah in the chosen direction", () => {
    expect(advancePlan({ surah: 114, nextAyah: 1, ayahsPerDay: 6, direction: "backward" }, 6, 6)).toMatchObject({ surah: 113, nextAyah: 1 });
    expect(advancePlan({ surah: 2, nextAyah: 1, ayahsPerDay: 5, direction: "forward" }, 5, 286)).toMatchObject({ surah: 2, nextAyah: 6 });
  });
  it("memorized portion is due for review the next day, then later after a good review", () => {
    const s = newSegment(1, 1, 7, "2026-01-01");
    expect(dueSegments([s], "2026-01-01")).toHaveLength(0);
    expect(dueSegments([s], "2026-01-02")).toHaveLength(1);
    expect(reviewSegment(s, "2026-01-02", true).nextReview).toBe("2026-01-05");
    expect(reviewSegment(s, "2026-01-02", false).nextReview).toBe("2026-01-03");
  });
  it("counts consecutive committed days", () => {
    expect(currentStreak(["2026-01-01", "2026-01-02", "2026-01-03"], "2026-01-03")).toBe(3);
    expect(currentStreak(["2026-01-01", "2026-01-03"], "2026-01-04")).toBe(1);
  });
  it("a hesitant review repeats the same interval", () => {
    const s = reviewSegment(newSegment(1, 1, 7, "2026-01-01"), "2026-01-02", true);
    expect(reviewSegment(s, "2026-01-05", "hesitant").nextReview).toBe("2026-01-08");
    expect(reviewSegment(s, "2026-01-05", "good").nextReview).toBe("2026-01-12");
  });
  it("daily review limit counts portions already reviewed today", () => {
    const segs = [1, 2, 3, 4].map((n) => newSegment(n, 1, 3, "2026-01-01"));
    expect(todaysReview(segs, "2026-01-02", 2)).toMatchObject({ waiting: 2, done: 0 });
    const after = segs.map((s, i) => (i === 0 ? reviewSegment(s, "2026-01-02", "good") : s));
    const r = todaysReview(after, "2026-01-02", 2);
    expect(r.due).toHaveLength(1);
    expect(r).toMatchObject({ waiting: 2, done: 1 });
  });
  it("counts an ayah memorized twice once", () => {
    expect(memorizedAyahCount([newSegment(1, 1, 5, "2026-01-01"), newSegment(1, 4, 7, "2026-01-02")])).toBe(7);
  });
  it("names the ayahs finished today, not the next portion", () => {
    const plan = { surah: 28, nextAyah: 1, ayahsPerDay: 10, direction: "forward" as const };
    const wird = todaysWird(plan, 88);
    const segments = [newSegment(28, wird.from, wird.to, "2026-01-05")];
    expect(memorizedToday(segments, "2026-01-05")).toEqual({ surah: 28, from: 1, to: 10 });
    expect(todaysWird(advancePlan(plan, wird.to, 88)!, 88)).toEqual({ surah: 28, from: 11, to: 20 });
    expect(memorizedToday(segments, "2026-01-06")).toBeNull();
    expect(memorizedToday([...segments, newSegment(28, 11, 15, "2026-01-05")], "2026-01-05")).toEqual({ surah: 28, from: 1, to: 15 });
  });
  it("reviews the chosen number of memorized ayahs a day and starts over after the last", () => {
    const ranges = memorizedRanges([newSegment(114, 1, 6, "2026-01-01"), newSegment(112, 1, 4, "2026-01-02"), newSegment(113, 1, 5, "2026-01-03")]);
    expect(ranges).toEqual([{ surah: 112, from: 1, to: 4 }, { surah: 113, from: 1, to: 5 }, { surah: 114, from: 1, to: 6 }]);
    const first = reviewPortion(ranges, undefined, 6);
    expect(first.ranges).toEqual([{ surah: 112, from: 1, to: 4 }, { surah: 113, from: 1, to: 2 }]);
    expect(first.next).toEqual({ surah: 113, ayah: 3 });
    const last = reviewPortion(ranges, { surah: 114, ayah: 4 }, 6);
    expect(last.ranges).toEqual([{ surah: 114, from: 4, to: 6 }, { surah: 112, from: 1, to: 3 }]);
    expect(reviewPortion(ranges, undefined, 100).ranges).toEqual(ranges);
    expect(reviewPortion([], undefined, 5)).toEqual({ ranges: [], next: null });
  });
  it("splits the mushaf so the khatma ends within the chosen days", async () => {
    const pages = (await import("@/quran/data/mushaf-pages.json")).default as number[][];
    const lengths: Record<number, number> = { 1: 7, 2: 286, 112: 4, 113: 5, 114: 6 };
    const lengthOf = (n: number) => lengths[n] ?? 0;
    expect(khatmaPagesPerDay(30)).toBe(21);
    expect(khatmaPagesPerDay(604)).toBe(1);
    expect(khatmaPagesPerDay(7) * 7).toBeGreaterThanOrEqual(604);
    expect(khatmaPortion(pages, lengthOf, 1, 2)).toEqual({ fromPage: 1, toPage: 2, ranges: [{ surah: 1, from: 1, to: 7 }, { surah: 2, from: 1, to: 5 }] });
    expect(khatmaPortion(pages, lengthOf, 604, 21)).toEqual({ fromPage: 604, toPage: 604, ranges: [{ surah: 112, from: 1, to: 4 }, { surah: 113, from: 1, to: 5 }, { surah: 114, from: 1, to: 6 }] });
  });
});
