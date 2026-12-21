import { describe, expect, it } from "vitest";
import { MIRROR_OWNER, mirrorsOf } from "@/quran/lib/mirror";

describe("owner's GitHub copy of online books", () => {
  it("adds the owner's copy after a jsDelivr address", () => {
    expect(mirrorsOf("https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/ar-tafsir-muyassar/2.json")).toEqual([
      "https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/ar-tafsir-muyassar/2.json",
      `https://cdn.jsdelivr.net/gh/${MIRROR_OWNER}/tafsir_api@main/tafsir/ar-tafsir-muyassar/2.json`,
      `https://raw.githubusercontent.com/${MIRROR_OWNER}/tafsir_api/main/tafsir/ar-tafsir-muyassar/2.json`,
    ]);
  });
  it("adds the owner's copy after a raw GitHub address, keeping the pinned commit", () => {
    expect(mirrorsOf("https://raw.githubusercontent.com/OpenITI/0325AH/515c/data/x.mARkdown")).toEqual([
      "https://raw.githubusercontent.com/OpenITI/0325AH/515c/data/x.mARkdown",
      `https://raw.githubusercontent.com/${MIRROR_OWNER}/0325AH/515c/data/x.mARkdown`,
    ]);
  });
  it("leaves other sites and the app's own files alone", () => {
    expect(mirrorsOf("/data/hadith/ara-bukhari.json")).toEqual(["/data/hadith/ara-bukhari.json"]);
    expect(mirrorsOf("https://api.aladhan.com/v1/timings")).toEqual(["https://api.aladhan.com/v1/timings"]);
  });
});
