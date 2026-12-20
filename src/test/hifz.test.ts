import { describe, expect, it } from "vitest";
import { advancePlan, currentStreak, dueSegments, memorizedAyahCount, newSegment, reviewSegment, todaysReview, todaysWird } from "@/quran/lib/hifz";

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
});
