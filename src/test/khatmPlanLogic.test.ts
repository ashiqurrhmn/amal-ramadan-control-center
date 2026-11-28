import { describe, expect, it } from "vitest";
import {
  DEFAULT_KHATM_DAYS,
  averagePagesPerDay,
  clampKhatmTargetDays,
  khatmCompletionShare,
  slotDailyPageDistribution,
  totalSittingsForPlan,
} from "@/features/ramadan-admin/logic/khatmPlanLogic";

describe("dynamic Khatm plan logic (1–30 days)", () => {
  it("computes targetDays * 5 sittings without hardcoding 150", () => {
    expect(DEFAULT_KHATM_DAYS).toBe(26);
    expect(totalSittingsForPlan(30)).toBe(150);
    expect(totalSittingsForPlan(26)).toBe(130);
    expect(totalSittingsForPlan(15)).toBe(75);
    expect(totalSittingsForPlan(7)).toBe(35);
    expect(totalSittingsForPlan(1)).toBe(5);
  });

  it("clamps targetDays to 1..30 and computes completion share against dynamic totals", () => {
    expect(clampKhatmTargetDays(0)).toBe(1);
    expect(clampKhatmTargetDays(45)).toBe(30);
    expect(khatmCompletionShare(130, 26)).toBe(1);
    expect(khatmCompletionShare(65, 26)).toBe(0.5);
    expect(khatmCompletionShare(35, 7)).toBe(1);
    expect(khatmCompletionShare(0, 26)).toBe(0);
  });

  it("preserves the 3:1:3:1:2 prayer slot ratio across daily pages", () => {
    const dist = slotDailyPageDistribution(30);
    expect(dist.map((item) => item.weight)).toEqual([3, 1, 3, 1, 2]);
    expect(dist.map((item) => item.sharePct)).toEqual([30, 10, 30, 10, 20]);
    expect(averagePagesPerDay(26)).toBe(23.2);
  });
});
