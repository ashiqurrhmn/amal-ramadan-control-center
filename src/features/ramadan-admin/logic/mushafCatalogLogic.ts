import type {
  MushafCatalogEntry,
  MushafCategory,
  MushafPublicationStatus,
  MushafRenderEngine,
} from "../extensionContracts";

export const MUSHAF_CATEGORIES: readonly MushafCategory[] = [
  "madani",
  "indoPak",
  "riwayah",
  "regional",
];

export const MUSHAF_PUBLICATION_STATUSES: readonly MushafPublicationStatus[] = [
  "draft",
  "research_pending",
  "permission_pending",
  "assets_pending",
  "validation_pending",
  "published",
  "deprecated",
  "withdrawn",
];

export const MUSHAF_RENDER_ENGINES: readonly MushafRenderEngine[] = [
  "svg_vector",
  "calligraphic_canvas",
];

export const REQUIRES_IMPORTANT_NOTE_IDS: ReadonlySet<string> = new Set([
  "riwayah-warsh",
  "riwayah-qaloon",
]);

/**
 * The 9 canonical Mushaf editions expected by the mobile APK's
 * `MushafPackageManager.loadCatalog()`. All 9 must exist with
 * `status: "published"` and unified `["svgPage"]` reading mode for the app to
 * switch from its bundled catalog to Firestore.
 */
export const CANONICAL_MUSHAF_ENTRIES: readonly MushafCatalogEntry[] = [
  {
    mushafId: "unicode-text",
    displayName: "Mushaf Unicode Text",
    publisher: "Standard Unicode / KFGQPC Text",
    edition: "Unicode Adjustable 15-Line",
    printingStyle: "Adjustable Font Family & Scale",
    scriptId: "unicode",
    riwayahId: "hafs",
    pageCount: 604,
    lineCount: 15,
    renderEngine: "calligraphic_canvas",
    primaryFontFamily: "UthmanicHafs",
    svgEditionSlug: null,
    importantNote: null,
    description: "The basic Unicode mushaf with font adjustment options",
    category: "madani",
    status: "published",
    thumbnailUrl: "",
    supportedReadingModes: ["svgPage"],
    currentReleaseId: "unicode-text-1.0.0",
    hasSeparateBasmala: true,
  },
  {
    mushafId: "madani-1405",
    displayName: "Classic Madani Mushaf",
    publisher: "King Fahd Glorious Quran Printing Complex",
    edition: "1405H Classic Edition",
    printingStyle: "Madani 15-Line Classic Vector SVG",
    scriptId: "madani-v1",
    riwayahId: "hafs",
    pageCount: 604,
    lineCount: 15,
    renderEngine: "svg_vector",
    primaryFontFamily: "QCFUthmanic",
    svgEditionSlug: "batoulapps-1405",
    importantNote: null,
    description: "Hijri 1405 classic Madani script from the King Fahd Quran Complex.",
    category: "madani",
    status: "published",
    thumbnailUrl: "",
    supportedReadingModes: ["svgPage"],
    currentReleaseId: "madani-1405-1.0.0",
    hasSeparateBasmala: true,
  },
  {
    mushafId: "madani-1440",
    displayName: "Madani Mushaf (1440)",
    publisher: "King Fahd Glorious Quran Printing Complex",
    edition: "1440H Official Vector SVG",
    printingStyle: "Madani 15-Line Vector SVG",
    scriptId: "madani-v4",
    riwayahId: "hafs",
    pageCount: 604,
    lineCount: 15,
    renderEngine: "svg_vector",
    primaryFontFamily: "UthmanicHafs",
    svgEditionSlug: "hafs/kfqc",
    importantNote: null,
    description: "Hijri 1440 Madani script from the King Fahd Quran Complex.",
    category: "madani",
    status: "published",
    thumbnailUrl: "",
    supportedReadingModes: ["svgPage"],
    currentReleaseId: "madani-1440-1.0.0",
    hasSeparateBasmala: true,
  },
  {
    mushafId: "indopak-naskh",
    displayName: "Naskh (Indopak)",
    publisher: "Qudratullah / South Asian Standard",
    edition: "Subcontinent 15-Line Ruled Edition",
    printingStyle: "Indopak Naskh 15-Line",
    scriptId: "indopak",
    riwayahId: "hafs",
    pageCount: 604,
    lineCount: 15,
    renderEngine: "calligraphic_canvas",
    primaryFontFamily: "AlQuranIndoPak",
    svgEditionSlug: null,
    importantNote: null,
    description:
      "Mushaf, Naskh (Indopak) script, popular in Bangladesh, India, Indonesia, Pakistan.",
    category: "indoPak",
    status: "published",
    thumbnailUrl: "",
    supportedReadingModes: ["svgPage"],
    currentReleaseId: "indopak-naskh-1.0.0",
    hasSeparateBasmala: true,
  },
  {
    mushafId: "madani-tajweed",
    displayName: "Madani Mushaf with Tajweed",
    publisher: "King Fahd Complex & Tajweed Rule Engine",
    edition: "Tajweed Color-Coded 15-Line",
    printingStyle: "Madani Script with Tajweed Colouring",
    scriptId: "tajweed",
    riwayahId: "hafs",
    pageCount: 604,
    lineCount: 15,
    renderEngine: "calligraphic_canvas",
    primaryFontFamily: "UthmanicHafs",
    svgEditionSlug: null,
    importantNote: null,
    description: "Mushaf, Madani script, with Tajweed colouring.",
    category: "madani",
    status: "published",
    thumbnailUrl: "",
    supportedReadingModes: ["svgPage"],
    currentReleaseId: "madani-tajweed-1.0.0",
    hasSeparateBasmala: true,
  },
  {
    mushafId: "riwayah-warsh",
    displayName: "Warsh",
    publisher: "King Fahd Complex & Quran.ws Open SVG",
    edition: "1442H Warsh an Nafi Vector SVG",
    printingStyle: "Maghribi Warsh 15-Line Vector SVG",
    scriptId: "warsh",
    riwayahId: "warsh",
    pageCount: 604,
    lineCount: 15,
    renderEngine: "svg_vector",
    primaryFontFamily: "UthmanicWarsh",
    svgEditionSlug: "warsh/kfqc",
    importantNote:
      "Important Note: This version is for those who read the riwaya of Warsh. If you don't understand what it means, please select Madani/Naskh Indopak mushaf instead.",
    description: "Canonical narration of Warsh an Nafi (Maghribi script).",
    category: "riwayah",
    status: "published",
    thumbnailUrl: "",
    supportedReadingModes: ["svgPage"],
    currentReleaseId: "riwayah-warsh-1.0.0",
    hasSeparateBasmala: true,
  },
  {
    mushafId: "riwayah-qaloon",
    displayName: "Qaloon",
    publisher: "King Fahd Complex & Quran.ws Open SVG",
    edition: "1443H Qaloon an Nafi Vector SVG",
    printingStyle: "Qaloon 15-Line Vector SVG",
    scriptId: "qaloon",
    riwayahId: "qaloon",
    pageCount: 604,
    lineCount: 15,
    renderEngine: "svg_vector",
    primaryFontFamily: "UthmanicQaloon",
    svgEditionSlug: "qalon/kfqc",
    importantNote:
      "Important Note: This version is for those who read the riwaya of Qaloon. If you don't understand what it means, please select Madani/Naskh Indopak mushaf instead.",
    description: "Canonical narration of Qaloon an Nafi.",
    category: "riwayah",
    status: "published",
    thumbnailUrl: "",
    supportedReadingModes: ["svgPage"],
    currentReleaseId: "riwayah-qaloon-1.0.0",
    hasSeparateBasmala: true,
  },
  {
    mushafId: "shemerly-egypt",
    displayName: "Shemerly",
    publisher: "Maktabat Ash-Shamarly (Cairo)",
    edition: "Egyptian 521-Page Classic Print",
    printingStyle: "Egyptian 15-Line (521 Pages)",
    scriptId: "shemerly",
    riwayahId: "hafs",
    pageCount: 521,
    lineCount: 15,
    renderEngine: "calligraphic_canvas",
    primaryFontFamily: "TraditionalArabicShamarly",
    svgEditionSlug: null,
    importantNote: null,
    description: "Shemerly print, popular in Egypt and a few other countries.",
    category: "regional",
    status: "published",
    thumbnailUrl: "",
    supportedReadingModes: ["svgPage"],
    currentReleaseId: "shemerly-egypt-1.0.0",
    hasSeparateBasmala: true,
  },
  {
    mushafId: "kolkata-print",
    displayName: "Kolkata Print",
    publisher: "Kolkata / Bangladesh Noorani Tradition",
    edition: "Noorani Bold Hafezi 15-Line",
    printingStyle: "Kolkata Bold Ruled Naskh",
    scriptId: "kolkata",
    riwayahId: "hafs",
    pageCount: 604,
    lineCount: 15,
    renderEngine: "calligraphic_canvas",
    primaryFontFamily: "Noorehuda",
    svgEditionSlug: null,
    importantNote: null,
    description:
      "Traditional bold Kolkata & Bangladesh Noorani print with horizontal line dividers and prominent diacritics.",
    category: "indoPak",
    status: "published",
    thumbnailUrl: "",
    supportedReadingModes: ["svgPage"],
    currentReleaseId: "kolkata-print-1.0.0",
    hasSeparateBasmala: true,
  },
];

export const CANONICAL_MUSHAF_IDS: readonly string[] = CANONICAL_MUSHAF_ENTRIES.map(
  (entry) => entry.mushafId,
);

const CANONICAL_INDEX = new Map<string, number>(
  CANONICAL_MUSHAF_IDS.map((id, index) => [id, index]),
);

/**
 * Accepts both the canonical snake_case wire values (`svg_vector`,
 * `calligraphic_canvas`) and camelCase aliases (`svgVector`,
 * `calligraphicCanvas`) so older or manual Firestore edits normalize safely.
 */
export function normalizeRenderEngine(raw: unknown): MushafRenderEngine {
  if (raw === "calligraphic_canvas" || raw === "calligraphicCanvas") {
    return "calligraphic_canvas";
  }
  return "svg_vector";
}

export function sortMushafEntries(entries: readonly MushafCatalogEntry[]): MushafCatalogEntry[] {
  return [...entries].sort((a, b) => {
    const idxA = CANONICAL_INDEX.get(a.mushafId);
    const idxB = CANONICAL_INDEX.get(b.mushafId);
    if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
    if (idxA !== undefined) return -1;
    if (idxB !== undefined) return 1;
    return a.mushafId.localeCompare(b.mushafId);
  });
}

export interface MushafCatalogReadiness {
  totalCanonical: number;
  publishedCanonicalIds: string[];
  missingCanonicalIds: string[];
  unpublishedCanonicalIds: string[];
  nonCanonicalIds: string[];
  warnings: string[];
  isApkReady: boolean;
}

export function evaluateMushafCatalogReadiness(
  entries: readonly MushafCatalogEntry[],
): MushafCatalogReadiness {
  const byId = new Map<string, MushafCatalogEntry>();
  const nonCanonicalIds: string[] = [];

  for (const entry of entries) {
    byId.set(entry.mushafId, entry);
    if (!CANONICAL_INDEX.has(entry.mushafId)) {
      nonCanonicalIds.push(entry.mushafId);
    }
  }

  const publishedCanonicalIds: string[] = [];
  const missingCanonicalIds: string[] = [];
  const unpublishedCanonicalIds: string[] = [];
  const warnings: string[] = [];

  for (const canonical of CANONICAL_MUSHAF_ENTRIES) {
    const current = byId.get(canonical.mushafId);
    if (!current) {
      missingCanonicalIds.push(canonical.mushafId);
      continue;
    }

    if (current.status === "published") {
      publishedCanonicalIds.push(canonical.mushafId);
    } else {
      unpublishedCanonicalIds.push(canonical.mushafId);
    }

    if (!current.supportedReadingModes.includes("svgPage")) {
      warnings.push(`${canonical.mushafId}: supportedReadingModes should include "svgPage".`);
    }
    if (canonical.mushafId === "shemerly-egypt" && current.pageCount !== 521) {
      warnings.push(`shemerly-egypt: pageCount should be 521 (currently ${current.pageCount}).`);
    }
    if (
      REQUIRES_IMPORTANT_NOTE_IDS.has(canonical.mushafId) &&
      (!current.importantNote || current.importantNote.trim().length === 0)
    ) {
      warnings.push(`${canonical.mushafId}: importantNote is required for this riwayah.`);
    }
    if (
      current.renderEngine === "svg_vector" &&
      (!current.svgEditionSlug || current.svgEditionSlug.trim().length === 0)
    ) {
      warnings.push(`${canonical.mushafId}: svgEditionSlug is required for svg_vector rendering.`);
    }
  }

  return {
    totalCanonical: CANONICAL_MUSHAF_ENTRIES.length,
    publishedCanonicalIds,
    missingCanonicalIds,
    unpublishedCanonicalIds,
    nonCanonicalIds: nonCanonicalIds.sort(),
    warnings,
    isApkReady: publishedCanonicalIds.length === CANONICAL_MUSHAF_ENTRIES.length,
  };
}

export function validateMushafEntry(entry: MushafCatalogEntry): string[] {
  const errors: string[] = [];

  if (!entry.mushafId.trim() || entry.mushafId.length > 100) {
    errors.push("mushafId is required (1 to 100 characters).");
  }
  if (!entry.displayName.trim() || entry.displayName.length > 200) {
    errors.push("Display name is required (1 to 200 characters).");
  }
  if (!entry.publisher.trim() || entry.publisher.length > 200) {
    errors.push("Publisher is required (1 to 200 characters).");
  }
  if (!entry.edition.trim() || entry.edition.length > 100) {
    errors.push("Edition is required (1 to 100 characters).");
  }
  if (!entry.printingStyle.trim() || entry.printingStyle.length > 100) {
    errors.push("Printing style is required (1 to 100 characters).");
  }
  if (!entry.scriptId.trim() || entry.scriptId.length > 50) {
    errors.push("Script ID is required (1 to 50 characters).");
  }
  if (!entry.riwayahId.trim() || entry.riwayahId.length > 50) {
    errors.push("Riwayah ID is required (1 to 50 characters).");
  }
  if (!Number.isInteger(entry.pageCount) || entry.pageCount < 1 || entry.pageCount > 2000) {
    errors.push("Page count must be an integer between 1 and 2000.");
  }
  if (!Number.isInteger(entry.lineCount) || entry.lineCount < 1 || entry.lineCount > 50) {
    errors.push("Line count must be an integer between 1 and 50.");
  }
  if (!entry.primaryFontFamily.trim()) {
    errors.push("Primary font family is required.");
  }
  if (
    entry.renderEngine === "svg_vector" &&
    (!entry.svgEditionSlug || !entry.svgEditionSlug.trim())
  ) {
    errors.push("SVG edition slug is required when render engine is svg_vector.");
  }
  if (
    REQUIRES_IMPORTANT_NOTE_IDS.has(entry.mushafId) &&
    (!entry.importantNote || !entry.importantNote.trim())
  ) {
    errors.push("Important note is required for Warsh and Qaloon riwayah editions.");
  }
  if (
    entry.supportedReadingModes.length === 0 ||
    !entry.supportedReadingModes.includes("svgPage")
  ) {
    errors.push('Supported reading modes must include "svgPage".');
  }

  return errors;
}
