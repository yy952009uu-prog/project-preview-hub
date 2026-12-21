import { createFileRoute } from "@tanstack/react-router";
import Hifz from "@/quran/pages/hifz";

/** Which screen of the plan is open. */
export type HifzSearch = { view?: "memorize" | "review" | "read"; k?: "m" | "k" };

export const Route = createFileRoute("/hifz")({
  validateSearch: (search: Record<string, unknown>): HifzSearch => {
    const out: HifzSearch = {};
    const view = search["view"];
    if (view === "memorize" || view === "review" || view === "read") out.view = view;
    const k = search["k"];
    if (k === "m" || k === "k") out.k = k;
    return out;
  },
  head: () => ({
    meta: [
      { title: "خطة الحفظ والمراجعة | تقوى القلوب" },
      { name: "description", content: "ورد يومي لحفظ القرآن ومراجعة تلقائية وإحصاءات شخصية" },
      { property: "og:title", content: "خطة الحفظ والمراجعة | تقوى القلوب" },
      { property: "og:description", content: "ورد يومي لحفظ القرآن ومراجعة تلقائية وإحصاءات شخصية" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Hifz,
});
