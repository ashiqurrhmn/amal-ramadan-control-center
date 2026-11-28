import { describe, expect, it } from "vitest";
import { NetworkError } from "@/features/ramadan-admin";
import { validateRamadanContent } from "@/features/ramadan-admin/logic/contentLogic";
import {
  getInitialSeedContent,
  parseContentDraft,
  parseContentVersionSummary,
  parsePublishedContent,
  stripUndefinedDeep,
} from "@/integrations/firebase/contentRepository";

describe("FirebaseContentRepository helpers and seed data", () => {
  it("loads the initial app-aligned Ramadan content seed cleanly and passes strict schema validation", () => {
    const seed = getInitialSeedContent();
    const validation = validateRamadanContent(seed);

    expect(validation.valid).toBe(true);
    expect(validation.issues).toEqual([]);
    expect(seed.schemaVersion).toBe(1);
    expect(seed.parts.rahmah.items.length).toBeGreaterThanOrEqual(10);
    expect(seed.parts.maghfirah.items.length).toBeGreaterThanOrEqual(8);
    expect(seed.parts.nijat.items.length).toBeGreaterThanOrEqual(10);
    expect(seed.parts.nijat.oddNights).toEqual([21, 23, 25, 27, 29]);
    expect(seed.parts.rahmah.items[0]?.translations?.bn?.title).toBeTruthy();
  });

  it("strips undefined keys and empty translation maps before Firestore writes", () => {
    const cleaned = stripUndefinedDeep({
      id: "r99",
      type: "deed",
      title: "Give charity",
      body: undefined,
      source: undefined,
      translations: {
        bn: { title: "Give charity (bn)", body: undefined },
        ur: { title: undefined },
        ar: {},
      },
    });

    expect(cleaned).toEqual({
      id: "r99",
      type: "deed",
      title: "Give charity",
      translations: {
        bn: { title: "Give charity (bn)" },
      },
    });
    expect("body" in cleaned).toBe(false);
    expect("ur" in (cleaned.translations ?? {})).toBe(false);
    expect("ar" in (cleaned.translations ?? {})).toBe(false);
  });

  it("parses published content, open/closed drafts, and version summaries safely", () => {
    const seed = getInitialSeedContent();
    const pub = parsePublishedContent({
      version: 3,
      content: seed,
      publishedAt: "2026-11-28T10:00:00Z",
      publishedByName: "Admin Example",
      reviewerName: "Reviewer Example",
    });
    expect(pub.version).toBe(3);
    expect(pub.reviewerName).toBe("Reviewer Example");

    // Closed draft sentinel (because firestore.rules disallows delete on drafts)
    expect(
      parseContentDraft({
        isOpen: false,
        lastVersion: 4,
        updatedAt: "2026-11-28T10:05:00Z",
        updatedByName: "Admin Example",
      }),
    ).toBeNull();

    const openDraft = parseContentDraft({
      isOpen: true,
      version: 2,
      baseVersion: 3,
      status: "approved",
      content: seed,
      reviewerName: "Scholar A",
      reviewNote: "Verified references",
      reviewedAt: "2026-11-28T10:02:00Z",
      updatedAt: "2026-11-28T10:02:00Z",
      updatedByName: "Admin Example",
    });
    expect(openDraft).toMatchObject({
      version: 2,
      baseVersion: 3,
      status: "approved",
      reviewerName: "Scholar A",
      reviewNote: "Verified references",
    });

    const summary = parseContentVersionSummary({
      version: 3,
      publishedAt: "2026-11-28T10:00:00Z",
      publishedByName: "Admin Example",
      reviewerName: "Reviewer Example",
      note: "Added night dua",
    });
    expect(summary).toEqual({
      version: 3,
      publishedAt: "2026-11-28T10:00:00Z",
      publishedByName: "Admin Example",
      reviewerName: "Reviewer Example",
      note: "Added night dua",
    });
  });

  it("throws NetworkError when stored published content fails schema validation", () => {
    expect(() =>
      parsePublishedContent({
        version: 1,
        content: { schemaVersion: 1, parts: {} },
      }),
    ).toThrow(NetworkError);
  });
});
