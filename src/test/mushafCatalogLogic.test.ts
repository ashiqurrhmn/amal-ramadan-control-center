import { describe, expect, it } from "vitest";
import {
  CANONICAL_MUSHAF_ENTRIES,
  evaluateMushafCatalogReadiness,
  normalizeRenderEngine,
  validateMushafEntry,
} from "@/features/ramadan-admin/logic/mushafCatalogLogic";
import {
  parseMushafCatalogEntry,
  serializeMushafCatalogEntry,
} from "@/integrations/firebase/mushafCatalogRepository";

describe("Mushaf catalog canonical logic and Firebase serialization", () => {
  it("defines all 9 canonical published editions with unified svgPage mode", () => {
    expect(CANONICAL_MUSHAF_ENTRIES).toHaveLength(9);

    const byId = new Map(CANONICAL_MUSHAF_ENTRIES.map((e) => [e.mushafId, e]));
    expect(byId.get("shemerly-egypt")?.pageCount).toBe(521);
    expect(byId.get("kolkata-print")?.status).toBe("published");
    expect(byId.get("riwayah-warsh")?.importantNote).toBeTruthy();
    expect(byId.get("riwayah-qaloon")?.importantNote).toBeTruthy();
    expect(byId.get("madani-1440")?.renderEngine).toBe("svg_vector");
    expect(byId.get("madani-1440")?.svgEditionSlug).toBe("hafs/kfqc");
    expect(byId.get("unicode-text")?.renderEngine).toBe("calligraphic_canvas");

    for (const entry of CANONICAL_MUSHAF_ENTRIES) {
      expect(entry.status).toBe("published");
      expect(entry.supportedReadingModes).toEqual(["svgPage"]);
      expect(validateMushafEntry(entry)).toEqual([]);
    }

    const readiness = evaluateMushafCatalogReadiness(CANONICAL_MUSHAF_ENTRIES);
    expect(readiness.isApkReady).toBe(true);
    expect(readiness.publishedCanonicalIds).toHaveLength(9);
    expect(readiness.warnings).toEqual([]);
  });

  it("flags incomplete catalogs, unpublished canonical docs, and legacy IDs", () => {
    const partial = CANONICAL_MUSHAF_ENTRIES.slice(0, 8).map((entry) =>
      entry.mushafId === "shemerly-egypt"
        ? { ...entry, status: "draft" as const, pageCount: 604 }
        : entry,
    );
    partial.push({
      ...CANONICAL_MUSHAF_ENTRIES[2],
      mushafId: "madani-v4-1441",
    });

    const readiness = evaluateMushafCatalogReadiness(partial);
    expect(readiness.isApkReady).toBe(false);
    expect(readiness.missingCanonicalIds).toEqual(["kolkata-print"]);
    expect(readiness.unpublishedCanonicalIds).toEqual(["shemerly-egypt"]);
    expect(readiness.nonCanonicalIds).toEqual(["madani-v4-1441"]);
    expect(readiness.warnings.some((w) => w.includes("521"))).toBe(true);
  });

  it("normalizes both camelCase and snake_case renderEngine values to APK wire values", () => {
    expect(normalizeRenderEngine("calligraphicCanvas")).toBe("calligraphic_canvas");
    expect(normalizeRenderEngine("calligraphic_canvas")).toBe("calligraphic_canvas");
    expect(normalizeRenderEngine("svgVector")).toBe("svg_vector");
    expect(normalizeRenderEngine("svg_vector")).toBe("svg_vector");

    const parsed = parseMushafCatalogEntry("shemerly-egypt", {
      mushafId: "shemerly-egypt",
      displayName: "Shemerly",
      publisher: "Cairo",
      edition: "521p",
      printingStyle: "15-line",
      scriptId: "shemerly",
      riwayahId: "hafs",
      pageCount: 521,
      lineCount: 15,
      renderEngine: "calligraphicCanvas",
      primaryFontFamily: "TraditionalArabicShamarly",
      status: "published",
      supportedReadingModes: ["svgPage"],
    });
    expect(parsed.renderEngine).toBe("calligraphic_canvas");

    const serialized = serializeMushafCatalogEntry(parsed);
    expect(serialized.renderEngine).toBe("calligraphic_canvas");
    expect(serialized.svgEditionSlug).toBeNull();
    expect(serialized.importantNote).toBeNull();
  });

  it("rejects missing importantNote on Warsh/Qaloon and missing svgEditionSlug on svg_vector", () => {
    const badWarsh = {
      ...CANONICAL_MUSHAF_ENTRIES.find((e) => e.mushafId === "riwayah-warsh")!,
      importantNote: null,
      svgEditionSlug: null,
    };
    const errors = validateMushafEntry(badWarsh);
    expect(errors.some((e) => e.includes("Important note"))).toBe(true);
    expect(errors.some((e) => e.includes("SVG edition slug"))).toBe(true);
  });
});
