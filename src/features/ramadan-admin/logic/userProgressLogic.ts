import type {
  MushafPaperStyle,
  UserAlertSettings,
  UserRamadanProgress,
  UserReadingContext,
} from "../extensionContracts";

const PAPER_STYLES: ReadonlySet<string> = new Set(["ambient", "parchment", "night"]);
const TASBIH_COUNTER_REGEX = /^ctr:([^:]+):d(\d+):n(\d+)$/;
const DAILY_DEED_REGEX = /^d(\d+):(.+)$/;
const NIGHT_DEED_REGEX = /^n(\d+):(.+)$/;

export interface TasbihCounterEntry {
  itemId: string;
  day: number;
  count: number;
  rawKey: string;
}

export interface AshrahDeedEntry {
  key: string;
  scope: "daily" | "night" | "other";
  dayOrNight: number | null;
  itemId: string;
  completed: boolean;
}

export interface PartitionedProgressChecks {
  ashrahDeeds: AshrahDeedEntry[];
  completedAshrahDeedCount: number;
  tasbihCounters: TasbihCounterEntry[];
  unparsedCounterKeys: string[];
  khatmBookView: boolean | null;
  otherPreferences: Record<string, boolean>;
  filteredNonDeedKeyCount: number;
}

export function parseTasbihCounterKey(key: string): TasbihCounterEntry | null {
  const match = TASBIH_COUNTER_REGEX.exec(key);
  if (!match) return null;
  return {
    itemId: match[1],
    day: Number.parseInt(match[2], 10),
    count: Number.parseInt(match[3], 10),
    rawKey: key,
  };
}

/**
 * Separates `progress.checks` into genuine Ashrah deed completions, saved
 * Tasbih counter values (`ctr:{itemId}:d{day}:n{count}`), and app view
 * preferences (`pref:khatmBook` and any other `pref:*` keys).
 *
 * Guarantees `ctr:` and `pref:` keys are never counted as completed Ashrah deeds.
 */
export function partitionProgressChecks(
  checks: Record<string, boolean>,
): PartitionedProgressChecks {
  const ashrahDeeds: AshrahDeedEntry[] = [];
  const tasbihCounters: TasbihCounterEntry[] = [];
  const unparsedCounterKeys: string[] = [];
  let khatmBookView: boolean | null = null;
  const otherPreferences: Record<string, boolean> = {};
  let filteredNonDeedKeyCount = 0;

  for (const [key, value] of Object.entries(checks)) {
    if (key.startsWith("ctr:")) {
      filteredNonDeedKeyCount += 1;
      if (value) {
        const parsed = parseTasbihCounterKey(key);
        if (parsed) {
          tasbihCounters.push(parsed);
        } else {
          unparsedCounterKeys.push(key);
        }
      }
      continue;
    }

    if (key.startsWith("pref:")) {
      filteredNonDeedKeyCount += 1;
      if (key === "pref:khatmBook") {
        khatmBookView = Boolean(value);
      } else {
        otherPreferences[key] = Boolean(value);
      }
      continue;
    }

    const dailyMatch = DAILY_DEED_REGEX.exec(key);
    if (dailyMatch) {
      ashrahDeeds.push({
        key,
        scope: "daily",
        dayOrNight: Number.parseInt(dailyMatch[1], 10),
        itemId: dailyMatch[2],
        completed: Boolean(value),
      });
      continue;
    }

    const nightMatch = NIGHT_DEED_REGEX.exec(key);
    if (nightMatch) {
      ashrahDeeds.push({
        key,
        scope: "night",
        dayOrNight: Number.parseInt(nightMatch[1], 10),
        itemId: nightMatch[2],
        completed: Boolean(value),
      });
      continue;
    }

    ashrahDeeds.push({
      key,
      scope: "other",
      dayOrNight: null,
      itemId: key,
      completed: Boolean(value),
    });
  }

  tasbihCounters.sort((a, b) => a.day - b.day || a.itemId.localeCompare(b.itemId));
  ashrahDeeds.sort((a, b) => a.key.localeCompare(b.key));

  const completedAshrahDeedCount = ashrahDeeds.filter((deed) => deed.completed).length;

  return {
    ashrahDeeds,
    completedAshrahDeedCount,
    tasbihCounters,
    unparsedCounterKeys,
    khatmBookView,
    otherPreferences,
    filteredNonDeedKeyCount,
  };
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}

function asNullableField(
  raw: Record<string, unknown>,
  key: string,
  defaultValue: string | null,
): string | null {
  if (!(key in raw)) return defaultValue;
  const value = raw[key];
  if (value === null) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return defaultValue;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * Normalizes `users/{uid}/ramadan/readingContext`, preferring the updated key
 * names (`mushafId`, `releaseId`, `readingMode`) while falling back cleanly to
 * legacy keys (`selectedMushafId`, `selectedReleaseId`, `selectedReadingMode`).
 */
export function normalizeReadingContext(
  raw: Record<string, unknown>,
  updatedAt?: string,
): UserReadingContext {
  const paperRaw = asString(raw.mushafPaperStyle, "ambient");
  const mushafPaperStyle = (PAPER_STYLES.has(paperRaw) ? paperRaw : "ambient") as MushafPaperStyle;

  const translations = Array.isArray(raw.selectedTranslationIds)
    ? raw.selectedTranslationIds.map((item) => String(item)).filter((item) => item.length > 0)
    : ["trans-en-sahih", "trans-bn-muhiuddin"];

  return {
    mushafId: asString(raw.mushafId ?? raw.selectedMushafId, "madani-1440"),
    releaseId: asString(raw.releaseId ?? raw.selectedReleaseId, "madani-1440-1.0.0"),
    riwayahId: asString(raw.riwayahId, "hafs"),
    scriptId: asString(raw.scriptId, "uthmani"),
    readingMode: asString(raw.readingMode ?? raw.selectedReadingMode, "svgPage"),
    unicodeFontFamily: asString(raw.unicodeFontFamily, "UthmanicHafs"),
    selectedTranslationIds: translations,
    selectedTransliterationId: asNullableField(
      raw,
      "selectedTransliterationId",
      "translit-en-standard",
    ),
    selectedReciterId: asNullableField(raw, "selectedReciterId", "audio-alafasy"),
    selectedTafsirId: asNullableField(raw, "selectedTafsirId", null),
    tajweedEnabled: asBoolean(raw.tajweedEnabled, false),
    wordHighlightEnabled: asBoolean(raw.wordHighlightEnabled, true),
    showLineHighlight: asBoolean(raw.showLineHighlight, true),
    showMargins: asBoolean(raw.showMargins, true),
    showTranslationBar: asBoolean(raw.showTranslationBar, false),
    mushafPaperStyle,
    arabicFontSize: asNumber(raw.arabicFontSize, 23.0),
    translationFontSize: asNumber(raw.translationFontSize, 14.0),
    updatedAt,
  };
}

export function normalizeUserProgress(
  raw: Record<string, unknown>,
  updatedAt?: string,
): UserRamadanProgress {
  const completedSittings = Array.isArray(raw.completedSittings)
    ? Array.from(
        new Set(
          raw.completedSittings
            .map((value) => (typeof value === "number" ? Math.round(value) : Number.NaN))
            .filter((value) => Number.isInteger(value) && value >= 1),
        ),
      ).sort((a, b) => a - b)
    : [];

  const rawAlerts =
    raw.alertSettings && typeof raw.alertSettings === "object"
      ? (raw.alertSettings as Record<string, unknown>)
      : {};

  const rawPrecaution = asNumber(rawAlerts.suhoorPrecautionMinutes, 0);
  const clampedPrecaution = Math.min(15, Math.max(0, Math.round(rawPrecaution)));

  const alertSettings: UserAlertSettings = {
    suhoorEnabled: asBoolean(rawAlerts.suhoorEnabled, true),
    iftarEnabled: asBoolean(rawAlerts.iftarEnabled, true),
    leadMinutes: Math.max(0, Math.round(asNumber(rawAlerts.leadMinutes, 30))),
    suhoorPrecautionMinutes: clampedPrecaution,
  };

  const checks: Record<string, boolean> = {};
  if (raw.checks && typeof raw.checks === "object") {
    for (const [key, value] of Object.entries(raw.checks as Record<string, unknown>)) {
      checks[key] = Boolean(value);
    }
  }

  return {
    completedSittings,
    alertSettings,
    checks,
    updatedAt,
  };
}
