import { describe, expect, it } from "vitest";
import {
  normalizeReadingContext,
  normalizeUserProgress,
  parseTasbihCounterKey,
  partitionProgressChecks,
} from "@/features/ramadan-admin/logic/userProgressLogic";

describe("User Inspector readingContext and progress logic", () => {
  it("excludes ctr: Tasbih counters and pref:khatmBook from Ashrah deed completions", () => {
    const partitioned = partitionProgressChecks({
      "d1:r1": true,
      "d1:r2": false,
      "n27:n1": true,
      "ctr:m1:d12:n33": true,
      "ctr:m1:d13:n99": true,
      "pref:khatmBook": true,
    });

    expect(partitioned.completedAshrahDeedCount).toBe(2);
    expect(partitioned.ashrahDeeds.map((d) => d.key)).toEqual(["d1:r1", "d1:r2", "n27:n1"]);
    expect(partitioned.tasbihCounters).toEqual([
      { itemId: "m1", day: 12, count: 33, rawKey: "ctr:m1:d12:n33" },
      { itemId: "m1", day: 13, count: 99, rawKey: "ctr:m1:d13:n99" },
    ]);
    expect(partitioned.khatmBookView).toBe(true);
    expect(partitioned.filteredNonDeedKeyCount).toBe(3);
  });

  it("parses ctr: keys strictly and ignores malformed counter strings cleanly", () => {
    expect(parseTasbihCounterKey("ctr:m1:d5:n33")).toEqual({
      itemId: "m1",
      day: 5,
      count: 33,
      rawKey: "ctr:m1:d5:n33",
    });
    expect(parseTasbihCounterKey("d5:r1")).toBeNull();
  });

  it("normalizes renamed and new readingContext fields with legacy fallbacks", () => {
    const modern = normalizeReadingContext({
      mushafId: "shemerly-egypt",
      releaseId: "shemerly-egypt-1.0.0",
      riwayahId: "hafs",
      scriptId: "shemerly",
      readingMode: "svgPage",
      unicodeFontFamily: "TraditionalArabicShamarly",
      selectedTranslationIds: ["trans-en-sahih"],
      selectedTransliterationId: null,
      selectedReciterId: "audio-alafasy",
      selectedTafsirId: null,
      tajweedEnabled: true,
      wordHighlightEnabled: false,
      showLineHighlight: false,
      showMargins: true,
      showTranslationBar: true,
      mushafPaperStyle: "night",
      arabicFontSize: 28,
      translationFontSize: 16,
    });

    expect(modern.mushafId).toBe("shemerly-egypt");
    expect(modern.unicodeFontFamily).toBe("TraditionalArabicShamarly");
    expect(modern.mushafPaperStyle).toBe("night");
    expect(modern.selectedTransliterationId).toBeNull();
    expect(modern.showTranslationBar).toBe(true);

    const legacy = normalizeReadingContext({
      selectedMushafId: "madani-1405",
      selectedReleaseId: "madani-1405-1.0.0",
      selectedReadingMode: "svgPage",
    });
    expect(legacy.mushafId).toBe("madani-1405");
    expect(legacy.releaseId).toBe("madani-1405-1.0.0");
    expect(legacy.readingMode).toBe("svgPage");
    expect(legacy.arabicFontSize).toBe(23);
    expect(legacy.translationFontSize).toBe(14);
  });

  it("normalizes user progress and clamps alertSettings.suhoorPrecautionMinutes to 0..15", () => {
    const progress = normalizeUserProgress({
      completedSittings: [5, 1, 5, 2],
      alertSettings: {
        suhoorEnabled: true,
        iftarEnabled: false,
        leadMinutes: 45,
        suhoorPrecautionMinutes: 12,
      },
      checks: { "d1:r1": true, "pref:khatmBook": false },
    });

    expect(progress.completedSittings).toEqual([1, 2, 5]);
    expect(progress.alertSettings.suhoorPrecautionMinutes).toBe(12);
    expect(progress.alertSettings.leadMinutes).toBe(45);
    expect(progress.alertSettings.iftarEnabled).toBe(false);

    const clamped = normalizeUserProgress({
      alertSettings: { suhoorPrecautionMinutes: 40 },
    });
    expect(clamped.alertSettings.suhoorPrecautionMinutes).toBe(15);
  });
});
