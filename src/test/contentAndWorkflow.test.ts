import { describe, expect, it } from "vitest";
import sample from "@/demo/data/ramadan_content_sample.json";
import type { RamadanContent } from "@/features/ramadan-admin/contracts";
import { contentItemSchema } from "@/features/ramadan-admin/logic/contentSchema";
import {
  calculateContentCompleteness,
  calculatePartCompleteness,
  generateNextItemId,
} from "@/features/ramadan-admin/logic/contentLogic";
import {
  allowedActions,
  validateReviewDecision,
} from "@/features/ramadan-admin/logic/workflowLogic";

const sampleContent = sample as unknown as RamadanContent;

describe("workflow logic", () => {
  it("returns exact allowedActions for every draft status and older version state", () => {
    expect(allowedActions(null, { hasOlderVersion: false })).toEqual(["start_draft"]);
    expect(allowedActions(null, { hasOlderVersion: true })).toEqual(["start_draft", "rollback"]);

    expect(allowedActions("draft", { hasValidationErrors: false })).toEqual([
      "save_draft",
      "submit_for_review",
      "discard_draft",
    ]);

    expect(allowedActions("in_review")).toEqual(["approve", "reject", "discard_draft"]);

    expect(allowedActions("approved")).toEqual(["save_draft", "publish", "discard_draft"]);
  });

  it("prevents submitting a draft for review when validation errors exist", () => {
    const actionsWithErrors = allowedActions("draft", { hasValidationErrors: true });
    expect(actionsWithErrors).toContain("save_draft");
    expect(actionsWithErrors).not.toContain("submit_for_review");
  });

  it("requires a reviewer name for approval and a note of at least 5 chars for rejection", () => {
    expect(
      validateReviewDecision({ decision: "approve", reviewerName: "Dr", note: "" }).valid,
    ).toBe(false);
    expect(
      validateReviewDecision({
        decision: "approve",
        reviewerName: "Reviewer Example",
        note: "",
      }).valid,
    ).toBe(true);

    expect(
      validateReviewDecision({ decision: "reject", reviewerName: "", note: "bad" }).valid,
    ).toBe(false);
    expect(
      validateReviewDecision({
        decision: "reject",
        reviewerName: "",
        note: "Please check item r2 source text.",
      }).valid,
    ).toBe(true);
  });

  it("voids an approval and returns the status to draft when an approved draft is edited and saved", async () => {
    const { DemoClock, DEMO_SESSIONS, MockContentRepository } =
      await import("@/demo/mockRepositories");
    const repo = new MockContentRepository({
      getNetworkMode: () => "normal",
      getSession: () => DEMO_SESSIONS.super_admin,
      getClock: () => new DemoClock("2027-02-01T09:00:00Z"),
    });

    const d1 = await repo.saveDraft(structuredClone(sampleContent), null);
    expect(d1.status).toBe("draft");

    const d2 = await repo.submitForReview(d1.version);
    expect(d2.status).toBe("in_review");

    const d3 = await repo.recordReview(
      { decision: "approve", reviewerName: "Reviewer Example", note: "Approved" },
      d2.version,
    );
    expect(d3.status).toBe("approved");

    // Any subsequent edit/save voids the approval and returns status to "draft"
    const edited = structuredClone(d3.content);
    edited.parts.rahmah.items[0].title = "Sample item 1 edited";
    const d4 = await repo.saveDraft(edited, d3.version);
    expect(d4.status).toBe("draft");
    expect(d4.reviewerName).toBeUndefined();
  });
});

describe("content logic and schema", () => {
  it("generates a new item id from the highest number in draft and published and never reuses deleted ids", () => {
    // Sample rahmah has r1..r4
    const nextId = generateNextItemId("rahmah", null, sampleContent);
    expect(nextId).toBe("r5");

    // Simulate a draft where r4 was deleted and r6 was added earlier
    const modifiedDraft: RamadanContent = structuredClone(sampleContent);
    modifiedDraft.parts.rahmah.items = [
      modifiedDraft.parts.rahmah.items[0],
      {
        id: "r6",
        type: "deed",
        title: "Sample item 6",
        reviewStatus: "needs_review",
      },
    ];
    expect(generateNextItemId("rahmah", modifiedDraft, sampleContent)).toBe("r7");
    expect(generateNextItemId("rahmah", modifiedDraft, sampleContent, ["r9"])).toBe("r10");
  });

  it("counts language completeness accurately for a part and across the whole content", () => {
    // In sample rahmah: 4 part fields (en only) + 4 items (only r1 and r3 have bn/ur/ar title)
    const rahmahEn = calculatePartCompleteness(sampleContent.parts.rahmah, "en");
    expect(rahmahEn).toEqual({
      locale: "en",
      filled: 8,
      total: 8,
      label: "en: 8 of 8 filled",
    });

    const rahmahBn = calculatePartCompleteness(sampleContent.parts.rahmah, "bn");
    expect(rahmahBn).toEqual({
      locale: "bn",
      filled: 2,
      total: 8,
      label: "bn: 2 of 8 filled",
    });

    const totalBn = calculateContentCompleteness(sampleContent, "bn");
    expect(totalBn.filled).toBe(2);
    expect(totalBn.total).toBeGreaterThan(20);
  });

  it("refuses a counter without a target or a non-counter with a target in contentItemSchema", () => {
    const counterWithoutTarget = contentItemSchema.safeParse({
      id: "m9",
      type: "counter",
      title: "Sample counter item",
      reviewStatus: "needs_review",
    });
    expect(counterWithoutTarget.success).toBe(false);

    const deedWithTarget = contentItemSchema.safeParse({
      id: "r9",
      type: "deed",
      title: "Sample deed item",
      target: 33,
      reviewStatus: "needs_review",
    });
    expect(deedWithTarget.success).toBe(false);

    const validCounter = contentItemSchema.safeParse({
      id: "m9",
      type: "counter",
      title: "Sample counter item",
      target: 33,
      reviewStatus: "needs_review",
    });
    expect(validCounter.success).toBe(true);
  });
});
