import {
  Timestamp,
  collection,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import {
  NetworkError,
  type MushafCatalogEntry,
  type MushafCatalogRepository,
  type MushafCategory,
  type MushafPublicationStatus,
} from "@/features/ramadan-admin";
import {
  MUSHAF_CATEGORIES,
  MUSHAF_PUBLICATION_STATUSES,
  normalizeRenderEngine,
  sortMushafEntries,
  validateMushafEntry,
} from "@/features/ramadan-admin/logic/mushafCatalogLogic";
import {
  requireSuperAdmin,
  toRepositoryError,
  type FirebaseRepositoryContext,
} from "./repositorySupport";

const CATEGORY_SET = new Set<string>(MUSHAF_CATEGORIES);
const STATUS_SET = new Set<string>(MUSHAF_PUBLICATION_STATUSES);

function parseTimestampToIso(value: unknown): string | undefined {
  if (typeof value === "string" && value.length > 0) return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate: unknown }).toDate === "function"
  ) {
    const date = (value as { toDate(): Date }).toDate();
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
  }
  return undefined;
}

function asNonEmptyString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asPositiveInt(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return Math.round(value);
  }
  return fallback;
}

export function parseMushafCatalogEntry(
  docId: string,
  raw: Record<string, unknown>,
): MushafCatalogEntry {
  const categoryRaw = asNonEmptyString(raw.category, "madani");
  const statusRaw = asNonEmptyString(raw.status, "draft");
  const supportedReadingModes = Array.isArray(raw.supportedReadingModes)
    ? raw.supportedReadingModes.map((mode) => String(mode)).filter((mode) => mode.length > 0)
    : ["svgPage"];

  return {
    mushafId: asNonEmptyString(raw.mushafId, docId) || docId,
    displayName: asNonEmptyString(raw.displayName, docId),
    publisher: asNonEmptyString(raw.publisher),
    edition: asNonEmptyString(raw.edition),
    printingStyle: asNonEmptyString(raw.printingStyle),
    scriptId: asNonEmptyString(raw.scriptId, "uthmani"),
    riwayahId: asNonEmptyString(raw.riwayahId, "hafs"),
    pageCount: asPositiveInt(raw.pageCount, 604),
    lineCount: asPositiveInt(raw.lineCount, 15),
    renderEngine: normalizeRenderEngine(raw.renderEngine),
    primaryFontFamily: asNonEmptyString(raw.primaryFontFamily, "UthmanicHafs"),
    svgEditionSlug: asNullableString(raw.svgEditionSlug),
    importantNote: asNullableString(raw.importantNote),
    description: asNonEmptyString(raw.description),
    category: (CATEGORY_SET.has(categoryRaw) ? categoryRaw : "madani") as MushafCategory,
    status: (STATUS_SET.has(statusRaw) ? statusRaw : "draft") as MushafPublicationStatus,
    thumbnailUrl: asNonEmptyString(raw.thumbnailUrl),
    supportedReadingModes: supportedReadingModes.length > 0 ? supportedReadingModes : ["svgPage"],
    currentReleaseId: asNonEmptyString(raw.currentReleaseId),
    hasSeparateBasmala: typeof raw.hasSeparateBasmala === "boolean" ? raw.hasSeparateBasmala : true,
    updatedAt: parseTimestampToIso(raw.updatedAt),
  };
}

export function serializeMushafCatalogEntry(entry: MushafCatalogEntry): Record<string, unknown> {
  const trimmedSlug = entry.svgEditionSlug?.trim() ?? "";
  const trimmedNote = entry.importantNote?.trim() ?? "";

  return {
    mushafId: entry.mushafId.trim(),
    displayName: entry.displayName.trim(),
    publisher: entry.publisher.trim(),
    edition: entry.edition.trim(),
    printingStyle: entry.printingStyle.trim(),
    scriptId: entry.scriptId.trim(),
    riwayahId: entry.riwayahId.trim(),
    pageCount: entry.pageCount,
    lineCount: entry.lineCount,
    renderEngine: normalizeRenderEngine(entry.renderEngine),
    primaryFontFamily: entry.primaryFontFamily.trim(),
    svgEditionSlug: trimmedSlug.length > 0 ? trimmedSlug : null,
    importantNote: trimmedNote.length > 0 ? trimmedNote : null,
    description: entry.description.trim(),
    category: entry.category,
    status: entry.status,
    thumbnailUrl: entry.thumbnailUrl.trim(),
    supportedReadingModes: entry.supportedReadingModes.map((mode) => mode.trim()).filter(Boolean),
    currentReleaseId: entry.currentReleaseId.trim(),
    hasSeparateBasmala: entry.hasSeparateBasmala,
  };
}

export class FirebaseMushafCatalogRepository implements MushafCatalogRepository {
  constructor(private readonly context: FirebaseRepositoryContext) {}

  async list(): Promise<MushafCatalogEntry[]> {
    requireSuperAdmin(this.context.session);
    try {
      const snapshot = await getDocs(collection(this.context.db, "mushafCatalog"));
      const entries = snapshot.docs.map((entry) => parseMushafCatalogEntry(entry.id, entry.data()));
      return sortMushafEntries(entries);
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async save(entry: MushafCatalogEntry): Promise<MushafCatalogEntry> {
    requireSuperAdmin(this.context.session);
    const errors = validateMushafEntry(entry);
    if (errors.length > 0) {
      throw new NetworkError(errors[0]);
    }

    try {
      const ref = doc(this.context.db, "mushafCatalog", entry.mushafId.trim());
      const payload = serializeMushafCatalogEntry(entry);
      await setDoc(
        ref,
        {
          ...payload,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      return {
        ...entry,
        svgEditionSlug: (payload.svgEditionSlug as string | null) ?? null,
        importantNote: (payload.importantNote as string | null) ?? null,
        updatedAt: this.context.clock.now().toISOString(),
      };
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async syncCanonical(entries: readonly MushafCatalogEntry[]): Promise<MushafCatalogEntry[]> {
    requireSuperAdmin(this.context.session);
    try {
      const batch = writeBatch(this.context.db);
      for (const entry of entries) {
        const ref = doc(this.context.db, "mushafCatalog", entry.mushafId.trim());
        batch.set(
          ref,
          {
            ...serializeMushafCatalogEntry(entry),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      }
      await batch.commit();
      return await this.list();
    } catch (error) {
      throw toRepositoryError(error);
    }
  }
}
