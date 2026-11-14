import type { FlagValues } from "../contracts";

export type SubFeatureFlagKey = "khatmEnabled" | "timesEnabled" | "partsEnabled";

export const SUB_FEATURE_FLAG_KEYS: readonly SubFeatureFlagKey[] = [
  "khatmEnabled",
  "timesEnabled",
  "partsEnabled",
];

/**
 * A feature is effective only when moduleEnabled is true AND its own flag is true.
 */
export function isFeatureEffective(flags: FlagValues, key: SubFeatureFlagKey): boolean {
  return Boolean(flags.moduleEnabled && flags[key]);
}

/**
 * Counts how many of the 3 sub-features are currently effective (0..3).
 */
export function countEffectiveFeatures(flags: FlagValues): number {
  if (!flags.moduleEnabled) {
    return 0;
  }
  return SUB_FEATURE_FLAG_KEYS.filter((key) => flags[key]).length;
}
