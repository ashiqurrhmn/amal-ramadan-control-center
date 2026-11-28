/**
 * Extension contracts for operational toggles, Mushaf catalog management, and
 * user reading-context / progress inspection.
 *
 * Kept separate from `contracts.ts` so the immutable base contract checksum
 * verified by `tool/check-module-rules.mjs` remains unchanged.
 */

import type { IsoInstant } from "./contracts";

// ---------------------------------------------------------------------------
// Operational flags extension (demoClockEnabled on ramadan_config/flags)
// ---------------------------------------------------------------------------

export interface DemoClockFlagState {
  /**
   * When true, the mobile app runs in Testing / Demo Mode (Time Machine visible,
   * mock location presets, manual weather previews, and "Mark as read" enabled).
   * When false, the mobile app locks into Real Live User Mode.
   */
  demoClockEnabled: boolean;
  version: number;
  updatedAt: IsoInstant;
  updatedByName: string;
}

export interface DemoClockRepository {
  get(): Promise<DemoClockFlagState>;
  /** Throws ConflictError when `expectedVersion` is not the current version. */
  update(demoClockEnabled: boolean, expectedVersion: number): Promise<DemoClockFlagState>;
}

// ---------------------------------------------------------------------------
// Mushaf catalog (mushafCatalog/{mushafId})
// ---------------------------------------------------------------------------

/** Wire values serialized by the mobile app's MushafRenderEngine enum. */
export type MushafRenderEngine = "svg_vector" | "calligraphic_canvas";

export type MushafCategory = "madani" | "indoPak" | "riwayah" | "regional";

export type MushafPublicationStatus =
  | "draft"
  | "research_pending"
  | "permission_pending"
  | "assets_pending"
  | "validation_pending"
  | "published"
  | "deprecated"
  | "withdrawn";

export interface MushafCatalogEntry {
  mushafId: string;
  displayName: string;
  publisher: string;
  edition: string;
  printingStyle: string;
  scriptId: string;
  riwayahId: string;
  pageCount: number;
  lineCount: number;
  renderEngine: MushafRenderEngine;
  primaryFontFamily: string;
  svgEditionSlug: string | null;
  importantNote: string | null;
  description: string;
  category: MushafCategory;
  status: MushafPublicationStatus;
  thumbnailUrl: string;
  supportedReadingModes: string[];
  currentReleaseId: string;
  hasSeparateBasmala: boolean;
  updatedAt?: IsoInstant;
}

export interface MushafCatalogRepository {
  list(): Promise<MushafCatalogEntry[]>;
  save(entry: MushafCatalogEntry): Promise<MushafCatalogEntry>;
  syncCanonical(entries: readonly MushafCatalogEntry[]): Promise<MushafCatalogEntry[]>;
}

// ---------------------------------------------------------------------------
// User inspector (users/{uid}/ramadan/readingContext & progress)
// ---------------------------------------------------------------------------

export type MushafPaperStyle = "ambient" | "parchment" | "night";

export interface UserReadingContext {
  mushafId: string;
  releaseId: string;
  riwayahId: string;
  scriptId: string;
  readingMode: string;
  unicodeFontFamily: string;
  selectedTranslationIds: string[];
  selectedTransliterationId: string | null;
  selectedReciterId: string | null;
  selectedTafsirId: string | null;
  tajweedEnabled: boolean;
  wordHighlightEnabled: boolean;
  showLineHighlight: boolean;
  showMargins: boolean;
  showTranslationBar: boolean;
  mushafPaperStyle: MushafPaperStyle;
  arabicFontSize: number;
  translationFontSize: number;
  updatedAt?: IsoInstant;
}

export interface UserAlertSettings {
  suhoorEnabled: boolean;
  iftarEnabled: boolean;
  leadMinutes: number;
  /** Safety buffer in minutes before Fajr (0..15). */
  suhoorPrecautionMinutes: number;
}

export interface UserRamadanProgress {
  completedSittings: number[];
  alertSettings: UserAlertSettings;
  checks: Record<string, boolean>;
  updatedAt?: IsoInstant;
}

export interface RecentUserSummary {
  uid: string;
  lastEventType?: string;
  lastSeenAt?: IsoInstant;
}

export interface UserInspectorSnapshot {
  uid: string;
  readingContext: UserReadingContext | null;
  progress: UserRamadanProgress | null;
}

export interface UserInspectorRepository {
  listRecentUsers(): Promise<RecentUserSummary[]>;
  getUser(uid: string): Promise<UserInspectorSnapshot>;
}
