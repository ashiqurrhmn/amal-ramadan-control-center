import type {
  ContentItem,
  ContentPart,
  Locale,
  PartKey,
  RamadanContent,
  TranslatedLocale,
} from "../contracts";
import { ramadanContentSchema } from "./contentSchema";

export const PART_KEYS: readonly PartKey[] = ["rahmah", "maghfirah", "nijat"];

export const PART_PREFIX: Record<PartKey, "r" | "m" | "n"> = {
  rahmah: "r",
  maghfirah: "m",
  nijat: "n",
};

export interface LanguageCompleteness {
  locale: Locale;
  filled: number;
  total: number;
  label: string;
}

/**
 * Generates a new permanent item id for the given part.
 * Rule (RULES.md section 5):
 * "A new id is the part prefix (r, m, n) plus (the highest number used in the
 * draft and in the published content) + 1."
 */
export function generateNextItemId(
  partKey: PartKey,
  draftContent: RamadanContent | null,
  publishedContent: RamadanContent,
  previouslyUsedIds: Iterable<string> = [],
): string {
  const prefix = PART_PREFIX[partKey];
  const pattern = new RegExp(`^${prefix}(\\d+)$`);
  let maxNumber = 0;

  const inspectId = (id: string) => {
    const match = pattern.exec(id);
    if (match) {
      const num = Number(match[1]);
      if (Number.isInteger(num) && num > maxNumber) {
        maxNumber = num;
      }
    }
  };

  for (const item of publishedContent.parts[partKey].items) {
    inspectId(item.id);
  }
  if (draftContent) {
    for (const item of draftContent.parts[partKey].items) {
      inspectId(item.id);
    }
  }
  for (const id of previouslyUsedIds) {
    inspectId(id);
  }

  return `${prefix}${maxNumber + 1}`;
}

/**
 * Counts translatable text slots for a single ContentPart in the given locale.
 * Rule (RULES.md section 5):
 * - For a part: title, meaning, days, summary.
 * - For an item: title, plus body and translation when the English item has them.
 * - Completeness = filled slots / slots that exist in English (after trimming spaces).
 */
export function calculatePartCompleteness(part: ContentPart, locale: Locale): LanguageCompleteness {
  let filled = 0;
  let total = 0;

  const partFields = ["title", "meaning", "days", "summary"] as const;
  for (const field of partFields) {
    const englishValue = (part[field] ?? "").trim();
    if (englishValue.length > 0) {
      total += 1;
      if (locale === "en") {
        filled += 1;
      } else {
        const translated = (part.translations?.[locale]?.[field] ?? "").trim();
        if (translated.length > 0) {
          filled += 1;
        }
      }
    }
  }

  for (const item of part.items) {
    const itemSlots = getItemTranslatableSlots(item);
    for (const slot of itemSlots) {
      total += 1;
      if (locale === "en") {
        const val = (item[slot] ?? "").trim();
        if (val.length > 0) {
          filled += 1;
        }
      } else {
        const val = (item.translations?.[locale as TranslatedLocale]?.[slot] ?? "").trim();
        if (val.length > 0) {
          filled += 1;
        }
      }
    }
  }

  return {
    locale,
    filled,
    total,
    label: `${locale}: ${filled} of ${total} filled`,
  };
}

/**
 * Returns which translatable fields exist on an item based on its English fields
 * and item type.
 */
export function getItemTranslatableSlots(item: ContentItem): ("title" | "body" | "translation")[] {
  const slots: ("title" | "body" | "translation")[] = ["title"];
  if ((item.body ?? "").trim().length > 0 || item.type === "info") {
    slots.push("body");
  }
  if ((item.translation ?? "").trim().length > 0) {
    slots.push("translation");
  }
  return slots;
}

/**
 * Counts completeness across all three parts of RamadanContent for a given locale.
 */
export function calculateContentCompleteness(
  content: RamadanContent,
  locale: Locale,
): LanguageCompleteness {
  let filled = 0;
  let total = 0;

  for (const partKey of PART_KEYS) {
    const partComp = calculatePartCompleteness(content.parts[partKey], locale);
    filled += partComp.filled;
    total += partComp.total;
  }

  return {
    locale,
    filled,
    total,
    label: `${locale}: ${filled} of ${total} filled`,
  };
}

export interface ContentValidationIssue {
  path: string;
  message: string;
}

/**
 * Validates the entire RamadanContent using contentSchema plus the 1..30 items per part rule.
 */
export function validateRamadanContent(content: RamadanContent): {
  valid: boolean;
  issues: ContentValidationIssue[];
} {
  const issues: ContentValidationIssue[] = [];
  const parsed = ramadanContentSchema.safeParse(content);

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      issues.push({
        path: issue.path.join("."),
        message: issue.message,
      });
    }
  }

  for (const partKey of PART_KEYS) {
    const count = content.parts[partKey].items.length;
    if (count < 1 || count > 30) {
      issues.push({
        path: `parts.${partKey}.items`,
        message: "Each part must have between 1 and 30 items.",
      });
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}
