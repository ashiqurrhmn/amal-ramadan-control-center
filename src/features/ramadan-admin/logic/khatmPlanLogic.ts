export const MIN_KHATM_DAYS = 1;
export const MAX_KHATM_DAYS = 30;
export const DEFAULT_KHATM_DAYS = 26;
export const SITTINGS_PER_DAY = 5;
export const TOTAL_MUSHAF_PAGES = 604;
export const TOTAL_QURAN_VERSES = 6236;

export type PrayerSlotKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";

/** Canonical 3 : 1 : 3 : 1 : 2 page weight ratio across the 5 daily prayer sittings. */
export const KHATM_SLOT_RATIO: Readonly<Record<PrayerSlotKey, number>> = {
  fajr: 3,
  dhuhr: 1,
  asr: 3,
  maghrib: 1,
  isha: 2,
};

export const KHATM_SLOT_ORDER: readonly PrayerSlotKey[] = [
  "fajr",
  "dhuhr",
  "asr",
  "maghrib",
  "isha",
];

export const KHATM_REFERENCE_PRESETS: readonly number[] = [7, 15, 26, 30];

export function clampKhatmTargetDays(targetDays: number): number {
  if (!Number.isFinite(targetDays)) return DEFAULT_KHATM_DAYS;
  return Math.min(MAX_KHATM_DAYS, Math.max(MIN_KHATM_DAYS, Math.round(targetDays)));
}

/**
 * Total sittings for a user-selected `targetDays`-day Khatm plan (`targetDays * 5`).
 * Avoids any hardcoded 150-sitting denominator.
 */
export function totalSittingsForPlan(targetDays: number): number {
  return clampKhatmTargetDays(targetDays) * SITTINGS_PER_DAY;
}

/**
 * Completion share (0..1) relative to the user's selected `targetDays`-day plan.
 */
export function khatmCompletionShare(
  completedSittings: number,
  targetDays: number = DEFAULT_KHATM_DAYS,
): number {
  const total = totalSittingsForPlan(targetDays);
  if (total <= 0 || completedSittings <= 0) return 0;
  return Math.min(1, completedSittings / total);
}

export function averagePagesPerDay(targetDays: number): number {
  const days = clampKhatmTargetDays(targetDays);
  return Number((TOTAL_MUSHAF_PAGES / days).toFixed(1));
}

export interface SlotDailyDistribution {
  slot: PrayerSlotKey;
  weight: number;
  sharePct: number;
  approxPages: number;
}

export function slotDailyPageDistribution(targetDays: number): SlotDailyDistribution[] {
  const days = clampKhatmTargetDays(targetDays);
  const dailyPages = TOTAL_MUSHAF_PAGES / days;
  const totalWeight = KHATM_SLOT_ORDER.reduce((sum, slot) => sum + KHATM_SLOT_RATIO[slot], 0);

  return KHATM_SLOT_ORDER.map((slot) => {
    const weight = KHATM_SLOT_RATIO[slot];
    const ratio = weight / totalWeight;
    return {
      slot,
      weight,
      sharePct: Math.round(ratio * 100),
      approxPages: Number((dailyPages * ratio).toFixed(1)),
    };
  });
}
