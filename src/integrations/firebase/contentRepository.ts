import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
} from "firebase/firestore";
import {
  ConflictError,
  NetworkError,
  type ContentDraft,
  type ContentRepository,
  type ContentVersionSummary,
  type PublishedContent,
  type RamadanContent,
  type ReviewDecision,
} from "@/features/ramadan-admin/contracts";
import { PART_KEYS, validateRamadanContent } from "@/features/ramadan-admin/logic/contentLogic";
import { ramadanContentSchema } from "@/features/ramadan-admin/logic/contentSchema";
import { validateReviewDecision } from "@/features/ramadan-admin/logic/workflowLogic";
import seedJson from "./ramadan_content_seed.json";
import {
  requireSuperAdmin,
  toRepositoryError,
  type FirebaseRepositoryContext,
} from "./repositorySupport";

const CONTENT_COLLECTION = "ramadan_content";
const PUBLISHED_DOC_ID = "published";
const DRAFTS_COLLECTION = "ramadan_content_drafts";
const CURRENT_DRAFT_DOC_ID = "current";
const VERSIONS_COLLECTION = "ramadan_content_versions";

function versionDocId(version: number): string {
  return `v${version}`;
}

/**
 * Recursively removes `undefined` properties (and empty translation sub-objects)
 * because Cloud Firestore rejects `undefined` field values on write.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val === undefined) continue;
      const cleaned = stripUndefinedDeep(val);
      if (
        (key === "bn" || key === "ur" || key === "ar" || key === "translations") &&
        cleaned !== null &&
        typeof cleaned === "object" &&
        !Array.isArray(cleaned) &&
        Object.keys(cleaned as Record<string, unknown>).length === 0
      ) {
        continue;
      }
      out[key] = cleaned;
    }
    return out as T;
  }
  return value;
}

export function getInitialSeedContent(): RamadanContent {
  const parsed = ramadanContentSchema.safeParse(seedJson);
  if (!parsed.success) {
    throw new NetworkError("The bundled Ramadan content seed is invalid.");
  }
  return structuredClone(parsed.data as RamadanContent);
}

function asNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function asPositiveInt(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : fallback;
}

function parseContentBody(raw: unknown): RamadanContent {
  const cleaned = stripUndefinedDeep(raw);
  const parsed = ramadanContentSchema.safeParse(cleaned);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new NetworkError(
      first
        ? `The saved Ramadan content is invalid (${first.path.join(".")}: ${first.message}).`
        : "The saved Ramadan content is invalid.",
    );
  }
  return parsed.data as RamadanContent;
}

export function parsePublishedContent(data: unknown): PublishedContent {
  if (!data || typeof data !== "object") {
    throw new NetworkError("The saved published Ramadan content is invalid.");
  }
  const raw = data as Record<string, unknown>;
  const content = parseContentBody(raw.content);
  return {
    version: asPositiveInt(raw.version, 1),
    content,
    publishedAt: asNonEmptyString(raw.publishedAt, new Date(0).toISOString()),
    publishedByName: asNonEmptyString(raw.publishedByName, "Amal Admin"),
    reviewerName: asNonEmptyString(raw.reviewerName, "Amal Content Team"),
  };
}

export function parseContentDraft(data: unknown): ContentDraft | null {
  if (!data || typeof data !== "object") {
    return null;
  }
  const raw = data as Record<string, unknown>;
  if (raw.isOpen === false) {
    return null;
  }
  const status = raw.status;
  if (status !== "draft" && status !== "in_review" && status !== "approved") {
    throw new NetworkError("The saved Ramadan content draft has an invalid status.");
  }
  const content = parseContentBody(raw.content);
  const draft: ContentDraft = {
    version: asPositiveInt(raw.version, 1),
    baseVersion: asPositiveInt(raw.baseVersion, 1),
    status,
    content,
    updatedAt: asNonEmptyString(raw.updatedAt, new Date(0).toISOString()),
    updatedByName: asNonEmptyString(raw.updatedByName, "Amal Admin"),
  };
  const submittedAt = asOptionalString(raw.submittedAt);
  const reviewerName = asOptionalString(raw.reviewerName);
  const reviewNote = asOptionalString(raw.reviewNote);
  const reviewedAt = asOptionalString(raw.reviewedAt);
  const rejectionReason = asOptionalString(raw.rejectionReason);
  if (submittedAt) draft.submittedAt = submittedAt;
  if (reviewerName) draft.reviewerName = reviewerName;
  if (reviewNote) draft.reviewNote = reviewNote;
  if (reviewedAt) draft.reviewedAt = reviewedAt;
  if (rejectionReason) draft.rejectionReason = rejectionReason;
  return draft;
}

export function parseContentVersionSummary(data: unknown): ContentVersionSummary {
  if (!data || typeof data !== "object") {
    throw new NetworkError("A saved Ramadan content version entry is invalid.");
  }
  const raw = data as Record<string, unknown>;
  const summary: ContentVersionSummary = {
    version: asPositiveInt(raw.version, 1),
    publishedAt: asNonEmptyString(raw.publishedAt, new Date(0).toISOString()),
    publishedByName: asNonEmptyString(raw.publishedByName, "Amal Admin"),
    reviewerName: asNonEmptyString(raw.reviewerName, "Amal Content Team"),
  };
  const note = asOptionalString(raw.note);
  if (note) summary.note = note;
  return summary;
}

/**
 * Firestore-backed [ContentRepository] connected to:
 * - `ramadan_content/published` (live published content read in real time by the mobile app)
 * - `ramadan_content_drafts/current` (admin-only open/closed editorial draft)
 * - `ramadan_content_versions/v{N}` (immutable published version archive)
 */
export class FirebaseContentRepository implements ContentRepository {
  constructor(private readonly context: FirebaseRepositoryContext) {}

  private publishedRef() {
    return doc(this.context.db, CONTENT_COLLECTION, PUBLISHED_DOC_ID);
  }

  private draftRef() {
    return doc(this.context.db, DRAFTS_COLLECTION, CURRENT_DRAFT_DOC_ID);
  }

  private versionRef(version: number) {
    return doc(this.context.db, VERSIONS_COLLECTION, versionDocId(version));
  }

  async getPublished(): Promise<PublishedContent> {
    const actor = requireSuperAdmin(this.context.session);
    try {
      const existing = await getDoc(this.publishedRef());
      if (existing.exists()) {
        return parsePublishedContent(existing.data());
      }

      // First-time bootstrap: seed v1 from the app's canonical Ramadan content so
      // publishing edits starts from the live app catalog instead of sample placeholders.
      return await runTransaction(this.context.db, async (transaction) => {
        const pubSnap = await transaction.get(this.publishedRef());
        const v1Snap = await transaction.get(this.versionRef(1));
        if (pubSnap.exists()) {
          return parsePublishedContent(pubSnap.data());
        }

        const nowIso = this.context.clock.now().toISOString();
        const initial: PublishedContent = {
          version: 1,
          content: getInitialSeedContent(),
          publishedAt: nowIso,
          publishedByName: actor.displayName,
          reviewerName: "Amal Content Team",
        };
        const cleanInitial = stripUndefinedDeep(initial);
        transaction.set(this.publishedRef(), cleanInitial);
        if (!v1Snap.exists()) {
          transaction.set(this.versionRef(1), {
            ...cleanInitial,
            note: "Initial Ramadan content seeded from app catalog",
          });
        }
        return initial;
      });
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async getDraft(): Promise<ContentDraft | null> {
    requireSuperAdmin(this.context.session);
    try {
      const snapshot = await getDoc(this.draftRef());
      if (!snapshot.exists()) {
        return null;
      }
      return parseContentDraft(snapshot.data());
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async saveDraft(content: RamadanContent, expectedVersion: number | null): Promise<ContentDraft> {
    const actor = requireSuperAdmin(this.context.session);
    try {
      return await runTransaction(this.context.db, async (transaction) => {
        const pubSnap = await transaction.get(this.publishedRef());
        const draftSnap = await transaction.get(this.draftRef());

        const existing = draftSnap.exists() ? parseContentDraft(draftSnap.data()) : null;
        const publishedVersion = pubSnap.exists()
          ? parsePublishedContent(pubSnap.data()).version
          : 1;
        const nowIso = this.context.clock.now().toISOString();
        const cleanContent = stripUndefinedDeep(content);

        if (expectedVersion === null) {
          if (existing !== null) {
            throw new ConflictError(existing.version);
          }
          const created: ContentDraft = {
            version: 1,
            baseVersion: publishedVersion,
            status: "draft",
            content: cleanContent,
            updatedAt: nowIso,
            updatedByName: actor.displayName,
          };
          transaction.set(this.draftRef(), stripUndefinedDeep({ isOpen: true, ...created }));
          return created;
        }

        if (!existing) {
          throw new ConflictError(0);
        }
        if (existing.version !== expectedVersion) {
          throw new ConflictError(existing.version);
        }

        // Any edit/save returns status to "draft", voiding prior approval and clearing rejectionReason.
        const next: ContentDraft = {
          version: existing.version + 1,
          baseVersion: existing.baseVersion,
          status: "draft",
          content: cleanContent,
          updatedAt: nowIso,
          updatedByName: actor.displayName,
        };
        transaction.set(this.draftRef(), stripUndefinedDeep({ isOpen: true, ...next }));
        return next;
      });
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async submitForReview(expectedVersion: number): Promise<ContentDraft> {
    const actor = requireSuperAdmin(this.context.session);
    try {
      return await runTransaction(this.context.db, async (transaction) => {
        const draftSnap = await transaction.get(this.draftRef());
        const existing = draftSnap.exists() ? parseContentDraft(draftSnap.data()) : null;
        if (!existing) {
          throw new ConflictError(0);
        }
        if (existing.version !== expectedVersion) {
          throw new ConflictError(existing.version);
        }

        const validation = validateRamadanContent(existing.content);
        if (!validation.valid) {
          const first = validation.issues[0];
          throw new NetworkError(
            first ? `${first.path}: ${first.message}` : "Draft content has validation errors.",
          );
        }

        const nowIso = this.context.clock.now().toISOString();
        const next: ContentDraft = {
          version: existing.version + 1,
          baseVersion: existing.baseVersion,
          status: "in_review",
          content: stripUndefinedDeep(existing.content),
          submittedAt: nowIso,
          updatedAt: nowIso,
          updatedByName: actor.displayName,
        };
        transaction.set(this.draftRef(), stripUndefinedDeep({ isOpen: true, ...next }));
        return next;
      });
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async recordReview(decision: ReviewDecision, expectedVersion: number): Promise<ContentDraft> {
    const actor = requireSuperAdmin(this.context.session);
    const validation = validateReviewDecision(decision);
    if (!validation.valid) {
      throw new Error(
        validation.errors.reviewerName ?? validation.errors.note ?? "Invalid review decision.",
      );
    }

    try {
      return await runTransaction(this.context.db, async (transaction) => {
        const draftSnap = await transaction.get(this.draftRef());
        const existing = draftSnap.exists() ? parseContentDraft(draftSnap.data()) : null;
        if (!existing) {
          throw new ConflictError(0);
        }
        if (existing.version !== expectedVersion) {
          throw new ConflictError(existing.version);
        }

        const nowIso = this.context.clock.now().toISOString();
        if (decision.decision === "approve") {
          const reviewedContent = structuredClone(existing.content);
          for (const partKey of PART_KEYS) {
            reviewedContent.parts[partKey].items = reviewedContent.parts[partKey].items.map(
              (item) => ({
                ...item,
                reviewStatus: "reviewed",
              }),
            );
          }

          const trimmedNote = decision.note.trim();
          const next: ContentDraft = {
            version: existing.version + 1,
            baseVersion: existing.baseVersion,
            status: "approved",
            content: stripUndefinedDeep(reviewedContent),
            ...(existing.submittedAt ? { submittedAt: existing.submittedAt } : {}),
            reviewerName: decision.reviewerName.trim(),
            ...(trimmedNote ? { reviewNote: trimmedNote } : {}),
            reviewedAt: nowIso,
            updatedAt: nowIso,
            updatedByName: actor.displayName,
          };
          transaction.set(this.draftRef(), stripUndefinedDeep({ isOpen: true, ...next }));
          return next;
        }

        const next: ContentDraft = {
          version: existing.version + 1,
          baseVersion: existing.baseVersion,
          status: "draft",
          content: stripUndefinedDeep(existing.content),
          ...(existing.submittedAt ? { submittedAt: existing.submittedAt } : {}),
          rejectionReason: decision.note.trim(),
          reviewedAt: nowIso,
          updatedAt: nowIso,
          updatedByName: actor.displayName,
        };
        transaction.set(this.draftRef(), stripUndefinedDeep({ isOpen: true, ...next }));
        return next;
      });
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async publish(expectedVersion: number): Promise<PublishedContent> {
    const actor = requireSuperAdmin(this.context.session);
    try {
      return await runTransaction(this.context.db, async (transaction) => {
        const pubSnap = await transaction.get(this.publishedRef());
        const draftSnap = await transaction.get(this.draftRef());
        const existing = draftSnap.exists() ? parseContentDraft(draftSnap.data()) : null;

        if (!existing) {
          throw new ConflictError(0);
        }
        if (existing.version !== expectedVersion) {
          throw new ConflictError(existing.version);
        }

        const currentPubVersion = pubSnap.exists()
          ? parsePublishedContent(pubSnap.data()).version
          : 0;
        const nextPubVersion = currentPubVersion + 1;
        const nowIso = this.context.clock.now().toISOString();
        const reviewerName = existing.reviewerName?.trim() || actor.displayName;
        const cleanContent = stripUndefinedDeep(existing.content);

        const nextPublished: PublishedContent = {
          version: nextPubVersion,
          content: cleanContent,
          publishedAt: nowIso,
          publishedByName: actor.displayName,
          reviewerName,
        };
        const versionDoc = existing.reviewNote
          ? { ...nextPublished, note: existing.reviewNote }
          : nextPublished;

        transaction.set(this.publishedRef(), stripUndefinedDeep(nextPublished));
        transaction.set(this.versionRef(nextPubVersion), stripUndefinedDeep(versionDoc));
        // Close the draft via update rather than delete (firestore.rules forbids draft deletion).
        transaction.set(this.draftRef(), {
          isOpen: false,
          lastVersion: existing.version,
          updatedAt: nowIso,
          updatedByName: actor.displayName,
        });

        return nextPublished;
      });
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async discardDraft(expectedVersion: number): Promise<void> {
    const actor = requireSuperAdmin(this.context.session);
    try {
      await runTransaction(this.context.db, async (transaction) => {
        const draftSnap = await transaction.get(this.draftRef());
        const existing = draftSnap.exists() ? parseContentDraft(draftSnap.data()) : null;
        if (!existing) {
          return;
        }
        if (existing.version !== expectedVersion) {
          throw new ConflictError(existing.version);
        }
        transaction.set(this.draftRef(), {
          isOpen: false,
          lastVersion: existing.version,
          updatedAt: this.context.clock.now().toISOString(),
          updatedByName: actor.displayName,
        });
      });
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async listVersions(): Promise<ContentVersionSummary[]> {
    requireSuperAdmin(this.context.session);
    try {
      const versionsQuery = query(
        collection(this.context.db, VERSIONS_COLLECTION),
        orderBy("version", "desc"),
      );
      const snapshot = await getDocs(versionsQuery);
      if (!snapshot.empty) {
        return snapshot.docs.map((entry) => parseContentVersionSummary(entry.data()));
      }

      const pubSnap = await getDoc(this.publishedRef());
      if (pubSnap.exists()) {
        const pub = parsePublishedContent(pubSnap.data());
        return [
          {
            version: pub.version,
            publishedAt: pub.publishedAt,
            publishedByName: pub.publishedByName,
            reviewerName: pub.reviewerName,
          },
        ];
      }
      return [];
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async getVersion(version: number): Promise<PublishedContent> {
    requireSuperAdmin(this.context.session);
    try {
      const snap = await getDoc(this.versionRef(version));
      if (snap.exists()) {
        return parsePublishedContent(snap.data());
      }
      const pubSnap = await getDoc(this.publishedRef());
      if (pubSnap.exists()) {
        const pub = parsePublishedContent(pubSnap.data());
        if (pub.version === version) {
          return pub;
        }
      }
      throw new NetworkError(`Version v${version} was not found.`);
    } catch (error) {
      throw toRepositoryError(error);
    }
  }

  async rollback(toVersion: number, expectedPublishedVersion: number): Promise<PublishedContent> {
    const actor = requireSuperAdmin(this.context.session);
    try {
      return await runTransaction(this.context.db, async (transaction) => {
        const pubSnap = await transaction.get(this.publishedRef());
        const targetSnap = await transaction.get(this.versionRef(toVersion));

        if (!pubSnap.exists()) {
          throw new NetworkError("Published Ramadan content has not been initialized.");
        }
        const current = parsePublishedContent(pubSnap.data());
        if (current.version !== expectedPublishedVersion) {
          throw new ConflictError(current.version);
        }
        if (!targetSnap.exists()) {
          throw new NetworkError(`Version v${toVersion} does not exist.`);
        }

        const target = parsePublishedContent(targetSnap.data());
        const nextVersion = current.version + 1;
        const nowIso = this.context.clock.now().toISOString();
        const rolledBack: PublishedContent = {
          version: nextVersion,
          content: stripUndefinedDeep(target.content),
          publishedAt: nowIso,
          publishedByName: actor.displayName,
          reviewerName: target.reviewerName,
        };

        transaction.set(this.publishedRef(), stripUndefinedDeep(rolledBack));
        transaction.set(
          this.versionRef(nextVersion),
          stripUndefinedDeep({
            ...rolledBack,
            note: `Rolled back to v${toVersion}`,
          }),
        );
        return rolledBack;
      });
    } catch (error) {
      throw toRepositoryError(error);
    }
  }
}
