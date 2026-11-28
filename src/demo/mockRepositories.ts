import { addDays, format } from "date-fns";
import sampleJson from "./data/ramadan_content_sample.json";
import {
  ConflictError,
  ForbiddenError,
  NetworkError,
  type AdminSession,
  type CalendarDate,
  type Clock,
  type ContentDraft,
  type ContentRepository,
  type ContentVersionSummary,
  type FeatureFlags,
  type FlagValues,
  type FlagsRepository,
  type PublishedContent,
  type RamadanContent,
  type RamadanSchedule,
  type ReviewDecision,
  type ScheduleChange,
  type ScheduleHistoryEntry,
  type ScheduleRepository,
} from "@/features/ramadan-admin/contracts";
import type {
  DemoClockFlagState,
  DemoClockRepository,
  MushafCatalogEntry,
  MushafCatalogRepository,
  RecentUserSummary,
  UserInspectorRepository,
  UserInspectorSnapshot,
} from "@/features/ramadan-admin/extensionContracts";
import {
  CANONICAL_MUSHAF_ENTRIES,
  sortMushafEntries,
  validateMushafEntry,
} from "@/features/ramadan-admin/logic/mushafCatalogLogic";
import { parseCalendarDate } from "@/features/ramadan-admin/logic/scheduleLogic";
import { validateReviewDecision } from "@/features/ramadan-admin/logic/workflowLogic";

export type NetworkMode = "normal" | "slow" | "failing" | "offline";

export const DEMO_SESSIONS: Record<"super_admin" | "member", AdminSession> = {
  super_admin: {
    uid: "demo-super-admin",
    displayName: "Admin Example",
    email: "admin@example.test",
    role: "super_admin",
  },
  member: {
    uid: "demo-member",
    displayName: "Member Example",
    email: "member@example.test",
    role: "member",
  },
};

export const INITIAL_FIRST_DAY: CalendarDate = "2027-02-08";
export const INITIAL_CLOCK_ISO = "2027-02-01T09:00:00Z"; // 7 days before Ramadan starts

/**
 * Mutable DemoClock that implements Clock.
 */
export class DemoClock implements Clock {
  private current: Date;

  constructor(initialIso: string = INITIAL_CLOCK_ISO) {
    this.current = new Date(initialIso);
  }

  now(): Date {
    return new Date(this.current.getTime());
  }

  setDate(date: Date): void {
    this.current = new Date(date.getTime());
  }

  setCalendarDateAndTime(calendarDate: CalendarDate, timeHHmm = "09:00"): void {
    const parsed = parseCalendarDate(calendarDate);
    if (!parsed) return;
    const [hh, mm] = timeHHmm.split(":").map((n) => Number(n) || 0);
    parsed.setHours(hh, mm, 0, 0);
    this.current = parsed;
  }

  jumpToRamadanDay(firstDay: CalendarDate, dayNumber: number): CalendarDate {
    const parsedFirst = parseCalendarDate(firstDay);
    if (!parsedFirst) return firstDay;
    const target = addDays(parsedFirst, dayNumber - 1);
    target.setHours(9, 0, 0, 0);
    this.current = target;
    return format(target, "yyyy-MM-dd");
  }
}

export interface SimulationControls {
  getNetworkMode(): NetworkMode;
  getSession(): AdminSession | null;
  getClock(): Clock;
}

async function applySimulationGuards(
  controls: SimulationControls,
  requireAdminWrite = false,
): Promise<void> {
  const mode = controls.getNetworkMode();
  if (mode === "slow") {
    await new Promise((resolve) => setTimeout(resolve, 750));
  } else if (mode === "failing") {
    await new Promise((resolve) => setTimeout(resolve, 200));
    throw new NetworkError("The service could not be reached. Please retry.");
  } else if (mode === "offline") {
    throw new NetworkError("You are currently offline. Check your connection and retry.");
  }

  if (requireAdminWrite) {
    const session = controls.getSession();
    if (!session || session.role !== "super_admin") {
      throw new ForbiddenError("Only a super_admin may modify the Ramadan Control Center.");
    }
  }
}

/**
 * In-memory implementation of ScheduleRepository.
 */
export class MockScheduleRepository implements ScheduleRepository {
  private schedule: RamadanSchedule;
  private entries: ScheduleHistoryEntry[];
  private readonly controls: SimulationControls;

  constructor(controls: SimulationControls) {
    this.controls = controls;
    this.schedule = this.createInitialSchedule();
    this.entries = this.createInitialHistory();
  }

  private createInitialSchedule(): RamadanSchedule {
    return {
      firstDay: INITIAL_FIRST_DAY,
      monthLength: 30,
      version: 1,
      updatedAt: "2027-01-15T10:00:00Z",
      updatedByName: "Admin Example",
    };
  }

  private createInitialHistory(): ScheduleHistoryEntry[] {
    return [
      {
        id: "hist-1",
        at: "2027-01-15T10:00:00Z",
        byName: "Admin Example",
        from: { firstDay: "2027-02-09", monthLength: 30 },
        to: { firstDay: INITIAL_FIRST_DAY, monthLength: 30 },
        reason: "Initial astronomical calendar alignment for 1448 AH",
        resultingVersion: 1,
      },
    ];
  }

  reset(): void {
    this.schedule = this.createInitialSchedule();
    this.entries = this.createInitialHistory();
  }

  peekSchedule(): RamadanSchedule {
    return { ...this.schedule };
  }

  simulateExternalEdit(): RamadanSchedule {
    const nextVersion = this.schedule.version + 1;
    const nowIso = this.controls.getClock().now().toISOString();
    const prev = {
      firstDay: this.schedule.firstDay,
      monthLength: this.schedule.monthLength,
    };
    const nextLength = this.schedule.monthLength === 30 ? 29 : 30;
    this.schedule = {
      ...this.schedule,
      monthLength: nextLength,
      version: nextVersion,
      updatedAt: nowIso,
      updatedByName: "Other Admin Example",
    };
    this.entries = [
      {
        id: `hist-${this.entries.length + 1}`,
        at: nowIso,
        byName: "Other Admin Example",
        from: prev,
        to: { firstDay: this.schedule.firstDay, monthLength: nextLength },
        reason: "External update simulated from demo control panel",
        resultingVersion: nextVersion,
      },
      ...this.entries,
    ];
    return { ...this.schedule };
  }

  async get(): Promise<RamadanSchedule> {
    await applySimulationGuards(this.controls, false);
    return structuredClone(this.schedule);
  }

  async update(change: ScheduleChange, expectedVersion: number): Promise<RamadanSchedule> {
    await applySimulationGuards(this.controls, true);
    if (expectedVersion !== this.schedule.version) {
      throw new ConflictError(this.schedule.version);
    }
    const actor = this.controls.getSession()?.displayName ?? "Admin Example";
    const nowIso = this.controls.getClock().now().toISOString();
    const nextVersion = this.schedule.version + 1;

    const entry: ScheduleHistoryEntry = {
      id: `hist-${this.entries.length + 1}`,
      at: nowIso,
      byName: actor,
      from: {
        firstDay: this.schedule.firstDay,
        monthLength: this.schedule.monthLength,
      },
      to: {
        firstDay: change.firstDay,
        monthLength: change.monthLength,
      },
      reason: change.reason.trim(),
      resultingVersion: nextVersion,
    };

    this.schedule = {
      firstDay: change.firstDay,
      monthLength: change.monthLength,
      version: nextVersion,
      updatedAt: nowIso,
      updatedByName: actor,
    };
    this.entries = [entry, ...this.entries];
    return structuredClone(this.schedule);
  }

  async history(): Promise<ScheduleHistoryEntry[]> {
    await applySimulationGuards(this.controls, false);
    return structuredClone(this.entries);
  }
}

/**
 * In-memory implementation of FlagsRepository.
 */
export class MockFlagsRepository implements FlagsRepository {
  private flags: FeatureFlags;
  private demoClockEnabled: boolean;
  private readonly controls: SimulationControls;

  constructor(controls: SimulationControls) {
    this.controls = controls;
    this.flags = this.createInitialFlags();
    this.demoClockEnabled = true;
  }

  private createInitialFlags(): FeatureFlags {
    return {
      moduleEnabled: true,
      khatmEnabled: true,
      timesEnabled: true,
      partsEnabled: true,
      version: 1,
      updatedAt: "2027-01-16T12:00:00Z",
      updatedByName: "Admin Example",
    };
  }

  reset(): void {
    this.flags = this.createInitialFlags();
    this.demoClockEnabled = true;
  }

  simulateExternalEdit(): FeatureFlags {
    this.flags = {
      ...this.flags,
      timesEnabled: !this.flags.timesEnabled,
      version: this.flags.version + 1,
      updatedAt: this.controls.getClock().now().toISOString(),
      updatedByName: "Other Admin Example",
    };
    return structuredClone(this.flags);
  }

  async get(): Promise<FeatureFlags> {
    await applySimulationGuards(this.controls, false);
    return structuredClone(this.flags);
  }

  async update(values: FlagValues, expectedVersion: number): Promise<FeatureFlags> {
    await applySimulationGuards(this.controls, true);
    if (expectedVersion !== this.flags.version) {
      throw new ConflictError(this.flags.version);
    }
    const actor = this.controls.getSession()?.displayName ?? "Admin Example";
    const nowIso = this.controls.getClock().now().toISOString();
    this.flags = {
      ...values,
      version: this.flags.version + 1,
      updatedAt: nowIso,
      updatedByName: actor,
    };
    return structuredClone(this.flags);
  }

  async getDemoClock(): Promise<DemoClockFlagState> {
    await applySimulationGuards(this.controls, false);
    return {
      demoClockEnabled: this.demoClockEnabled,
      version: this.flags.version,
      updatedAt: this.flags.updatedAt,
      updatedByName: this.flags.updatedByName,
    };
  }

  async updateDemoClock(
    demoClockEnabled: boolean,
    expectedVersion: number,
  ): Promise<DemoClockFlagState> {
    await applySimulationGuards(this.controls, true);
    if (expectedVersion !== this.flags.version) {
      throw new ConflictError(this.flags.version);
    }
    const actor = this.controls.getSession()?.displayName ?? "Admin Example";
    const nowIso = this.controls.getClock().now().toISOString();
    this.demoClockEnabled = demoClockEnabled;
    this.flags = {
      ...this.flags,
      version: this.flags.version + 1,
      updatedAt: nowIso,
      updatedByName: actor,
    };
    return {
      demoClockEnabled: this.demoClockEnabled,
      version: this.flags.version,
      updatedAt: this.flags.updatedAt,
      updatedByName: this.flags.updatedByName,
    };
  }
}

export class MockDemoClockRepository implements DemoClockRepository {
  constructor(private readonly flagsRepo: MockFlagsRepository) {}

  get(): Promise<DemoClockFlagState> {
    return this.flagsRepo.getDemoClock();
  }

  update(demoClockEnabled: boolean, expectedVersion: number): Promise<DemoClockFlagState> {
    return this.flagsRepo.updateDemoClock(demoClockEnabled, expectedVersion);
  }
}

/**
 * In-memory implementation of MushafCatalogRepository seeded with the 9
 * canonical Mushaf editions.
 */
export class MockMushafCatalogRepository implements MushafCatalogRepository {
  private entries: Map<string, MushafCatalogEntry>;
  private readonly controls: SimulationControls;

  constructor(controls: SimulationControls) {
    this.controls = controls;
    this.entries = this.createInitialEntries();
  }

  private createInitialEntries(): Map<string, MushafCatalogEntry> {
    return new Map(
      CANONICAL_MUSHAF_ENTRIES.map((entry) => [
        entry.mushafId,
        structuredClone({ ...entry, updatedAt: "2027-01-16T12:00:00Z" }),
      ]),
    );
  }

  reset(): void {
    this.entries = this.createInitialEntries();
  }

  async list(): Promise<MushafCatalogEntry[]> {
    await applySimulationGuards(this.controls, false);
    return sortMushafEntries(Array.from(this.entries.values()).map((e) => structuredClone(e)));
  }

  async save(entry: MushafCatalogEntry): Promise<MushafCatalogEntry> {
    await applySimulationGuards(this.controls, true);
    const errors = validateMushafEntry(entry);
    if (errors.length > 0) {
      throw new NetworkError(errors[0]);
    }
    const saved: MushafCatalogEntry = {
      ...structuredClone(entry),
      updatedAt: this.controls.getClock().now().toISOString(),
    };
    this.entries.set(saved.mushafId, saved);
    return structuredClone(saved);
  }

  async syncCanonical(entries: readonly MushafCatalogEntry[]): Promise<MushafCatalogEntry[]> {
    await applySimulationGuards(this.controls, true);
    const nowIso = this.controls.getClock().now().toISOString();
    for (const entry of entries) {
      this.entries.set(entry.mushafId, {
        ...structuredClone(entry),
        updatedAt: nowIso,
      });
    }
    return this.list();
  }
}

/**
 * In-memory implementation of UserInspectorRepository with realistic sample
 * readingContext and progress documents (including ctr: and pref:khatmBook keys).
 */
export class MockUserInspectorRepository implements UserInspectorRepository {
  private readonly snapshots: Map<string, UserInspectorSnapshot>;
  private readonly recent: RecentUserSummary[];
  private readonly controls: SimulationControls;

  constructor(controls: SimulationControls) {
    this.controls = controls;
    const sampleA: UserInspectorSnapshot = {
      uid: "demo-user-hafiz-01",
      readingContext: {
        mushafId: "madani-1440",
        releaseId: "madani-1440-1.0.0",
        riwayahId: "hafs",
        scriptId: "madani-v4",
        readingMode: "svgPage",
        unicodeFontFamily: "UthmanicHafs",
        selectedTranslationIds: ["trans-en-sahih", "trans-bn-muhiuddin"],
        selectedTransliterationId: "translit-en-standard",
        selectedReciterId: "audio-alafasy",
        selectedTafsirId: null,
        tajweedEnabled: false,
        wordHighlightEnabled: true,
        showLineHighlight: true,
        showMargins: true,
        showTranslationBar: true,
        mushafPaperStyle: "parchment",
        arabicFontSize: 25,
        translationFontSize: 15,
        updatedAt: "2027-02-12T08:15:00Z",
      },
      progress: {
        completedSittings: Array.from({ length: 26 }, (_, idx) => idx + 1),
        alertSettings: {
          suhoorEnabled: true,
          iftarEnabled: true,
          leadMinutes: 30,
          suhoorPrecautionMinutes: 10,
        },
        checks: {
          "d1:r1": true,
          "d1:r2": true,
          "n27:n1": true,
          "ctr:m1:d12:n33": true,
          "ctr:m1:d13:n99": true,
          "pref:khatmBook": true,
        },
        updatedAt: "2027-02-12T08:15:00Z",
      },
    };

    const sampleB: UserInspectorSnapshot = {
      uid: "demo-user-shemerly-02",
      readingContext: {
        mushafId: "shemerly-egypt",
        releaseId: "shemerly-egypt-1.0.0",
        riwayahId: "hafs",
        scriptId: "shemerly",
        readingMode: "svgPage",
        unicodeFontFamily: "TraditionalArabicShamarly",
        selectedTranslationIds: ["trans-en-sahih"],
        selectedTransliterationId: null,
        selectedReciterId: "audio-alafasy",
        selectedTafsirId: null,
        tajweedEnabled: true,
        wordHighlightEnabled: true,
        showLineHighlight: false,
        showMargins: true,
        showTranslationBar: false,
        mushafPaperStyle: "night",
        arabicFontSize: 23,
        translationFontSize: 14,
        updatedAt: "2027-02-11T19:30:00Z",
      },
      progress: {
        completedSittings: [1, 2, 3, 4, 5, 6, 7],
        alertSettings: {
          suhoorEnabled: true,
          iftarEnabled: false,
          leadMinutes: 15,
          suhoorPrecautionMinutes: 5,
        },
        checks: {
          "d2:r1": true,
          "pref:khatmBook": false,
        },
        updatedAt: "2027-02-11T19:30:00Z",
      },
    };

    this.snapshots = new Map([
      [sampleA.uid, sampleA],
      [sampleB.uid, sampleB],
    ]);
    this.recent = [
      {
        uid: sampleA.uid,
        lastEventType: "sittingCompleted",
        lastSeenAt: "2027-02-12T08:15:00Z",
      },
      {
        uid: sampleB.uid,
        lastEventType: "dayCompleted",
        lastSeenAt: "2027-02-11T19:30:00Z",
      },
    ];
  }

  async listRecentUsers(): Promise<RecentUserSummary[]> {
    await applySimulationGuards(this.controls, false);
    return structuredClone(this.recent);
  }

  async getUser(uid: string): Promise<UserInspectorSnapshot> {
    await applySimulationGuards(this.controls, false);
    const trimmed = uid.trim();
    const found = this.snapshots.get(trimmed);
    if (!found) {
      return { uid: trimmed, readingContext: null, progress: null };
    }
    return structuredClone(found);
  }
}

/**
 * In-memory implementation of ContentRepository.
 */
export class MockContentRepository implements ContentRepository {
  private published: PublishedContent;
  private versions: Map<number, PublishedContent>;
  private versionSummaries: ContentVersionSummary[];
  private draft: ContentDraft | null;
  private readonly controls: SimulationControls;

  constructor(controls: SimulationControls) {
    this.controls = controls;
    const initial = this.createInitialPublished();
    this.published = initial;
    this.versions = new Map([[1, structuredClone(initial)]]);
    this.versionSummaries = [
      {
        version: 1,
        publishedAt: initial.publishedAt,
        publishedByName: initial.publishedByName,
        reviewerName: initial.reviewerName,
        note: "Initial sample release",
      },
    ];
    this.draft = null;
  }

  private createInitialPublished(): PublishedContent {
    return {
      version: 1,
      content: structuredClone(sampleJson as unknown as RamadanContent),
      publishedAt: "2027-01-10T08:30:00Z",
      publishedByName: "Admin Example",
      reviewerName: "Reviewer Example",
    };
  }

  reset(): void {
    const initial = this.createInitialPublished();
    this.published = initial;
    this.versions = new Map([[1, structuredClone(initial)]]);
    this.versionSummaries = [
      {
        version: 1,
        publishedAt: initial.publishedAt,
        publishedByName: initial.publishedByName,
        reviewerName: initial.reviewerName,
        note: "Initial sample release",
      },
    ];
    this.draft = null;
  }

  simulateExternalEdit(): void {
    const nowIso = this.controls.getClock().now().toISOString();
    if (this.draft) {
      this.draft = {
        ...this.draft,
        version: this.draft.version + 1,
        updatedAt: nowIso,
        updatedByName: "Other Admin Example",
      };
    } else {
      const nextVer = this.published.version + 1;
      const updatedPub: PublishedContent = {
        ...structuredClone(this.published),
        version: nextVer,
        publishedAt: nowIso,
        publishedByName: "Other Admin Example",
        reviewerName: "Reviewer Example",
      };
      this.published = updatedPub;
      this.versions.set(nextVer, structuredClone(updatedPub));
      this.versionSummaries = [
        {
          version: nextVer,
          publishedAt: nowIso,
          publishedByName: "Other Admin Example",
          reviewerName: "Reviewer Example",
          note: "External published version from demo control panel",
        },
        ...this.versionSummaries,
      ];
    }
  }

  async getPublished(): Promise<PublishedContent> {
    await applySimulationGuards(this.controls, false);
    return structuredClone(this.published);
  }

  async getDraft(): Promise<ContentDraft | null> {
    await applySimulationGuards(this.controls, false);
    return this.draft ? structuredClone(this.draft) : null;
  }

  async saveDraft(content: RamadanContent, expectedVersion: number | null): Promise<ContentDraft> {
    await applySimulationGuards(this.controls, true);
    const actor = this.controls.getSession()?.displayName ?? "Admin Example";
    const nowIso = this.controls.getClock().now().toISOString();

    if (expectedVersion === null) {
      if (this.draft !== null) {
        throw new ConflictError(this.draft.version);
      }
      this.draft = {
        version: 1,
        baseVersion: this.published.version,
        status: "draft",
        content: structuredClone(content),
        updatedAt: nowIso,
        updatedByName: actor,
      };
      return structuredClone(this.draft);
    }

    if (!this.draft) {
      throw new ConflictError(0);
    }
    if (this.draft.version !== expectedVersion) {
      throw new ConflictError(this.draft.version);
    }

    // Rule: saving sets status to "draft" (an approval is void after any edit)
    // and clears rejectionReason on the next edit.
    this.draft = {
      ...this.draft,
      version: this.draft.version + 1,
      status: "draft",
      content: structuredClone(content),
      rejectionReason: undefined,
      reviewerName: undefined,
      reviewNote: undefined,
      reviewedAt: undefined,
      updatedAt: nowIso,
      updatedByName: actor,
    };

    return structuredClone(this.draft);
  }

  async submitForReview(expectedVersion: number): Promise<ContentDraft> {
    await applySimulationGuards(this.controls, true);
    if (!this.draft) {
      throw new ConflictError(0);
    }
    if (this.draft.version !== expectedVersion) {
      throw new ConflictError(this.draft.version);
    }
    const actor = this.controls.getSession()?.displayName ?? "Admin Example";
    const nowIso = this.controls.getClock().now().toISOString();

    this.draft = {
      ...this.draft,
      version: this.draft.version + 1,
      status: "in_review",
      submittedAt: nowIso,
      rejectionReason: undefined,
      updatedAt: nowIso,
      updatedByName: actor,
    };
    return structuredClone(this.draft);
  }

  async recordReview(decision: ReviewDecision, expectedVersion: number): Promise<ContentDraft> {
    await applySimulationGuards(this.controls, true);
    if (!this.draft) {
      throw new ConflictError(0);
    }
    if (this.draft.version !== expectedVersion) {
      throw new ConflictError(this.draft.version);
    }

    const validation = validateReviewDecision(decision);
    if (!validation.valid) {
      throw new Error(
        validation.errors.reviewerName ?? validation.errors.note ?? "Invalid review decision.",
      );
    }

    const actor = this.controls.getSession()?.displayName ?? "Admin Example";
    const nowIso = this.controls.getClock().now().toISOString();

    if (decision.decision === "approve") {
      const reviewedContent = structuredClone(this.draft.content);
      for (const partKey of ["rahmah", "maghfirah", "nijat"] as const) {
        reviewedContent.parts[partKey].items = reviewedContent.parts[partKey].items.map((item) => ({
          ...item,
          reviewStatus: "reviewed",
        }));
      }

      this.draft = {
        ...this.draft,
        version: this.draft.version + 1,
        status: "approved",
        content: reviewedContent,
        reviewerName: decision.reviewerName.trim(),
        reviewNote: decision.note.trim() || undefined,
        reviewedAt: nowIso,
        rejectionReason: undefined,
        updatedAt: nowIso,
        updatedByName: actor,
      };
    } else {
      this.draft = {
        ...this.draft,
        version: this.draft.version + 1,
        status: "draft",
        rejectionReason: decision.note.trim(),
        reviewedAt: nowIso,
        updatedAt: nowIso,
        updatedByName: actor,
      };
    }

    return structuredClone(this.draft);
  }

  async publish(expectedVersion: number): Promise<PublishedContent> {
    await applySimulationGuards(this.controls, true);
    if (!this.draft) {
      throw new ConflictError(0);
    }
    if (this.draft.version !== expectedVersion) {
      throw new ConflictError(this.draft.version);
    }
    const actor = this.controls.getSession()?.displayName ?? "Admin Example";
    const nowIso = this.controls.getClock().now().toISOString();
    const nextPubVersion = this.published.version + 1;
    const reviewerName = this.draft.reviewerName ?? "Reviewer Example";
    const note = this.draft.reviewNote;

    const nextPublished: PublishedContent = {
      version: nextPubVersion,
      content: structuredClone(this.draft.content),
      publishedAt: nowIso,
      publishedByName: actor,
      reviewerName,
    };

    this.published = nextPublished;
    this.versions.set(nextPubVersion, structuredClone(nextPublished));
    this.versionSummaries = [
      {
        version: nextPubVersion,
        publishedAt: nowIso,
        publishedByName: actor,
        reviewerName,
        note,
      },
      ...this.versionSummaries,
    ];
    this.draft = null;
    return structuredClone(this.published);
  }

  async discardDraft(expectedVersion: number): Promise<void> {
    await applySimulationGuards(this.controls, true);
    if (!this.draft) {
      return;
    }
    if (this.draft.version !== expectedVersion) {
      throw new ConflictError(this.draft.version);
    }
    this.draft = null;
  }

  async listVersions(): Promise<ContentVersionSummary[]> {
    await applySimulationGuards(this.controls, false);
    return structuredClone(this.versionSummaries);
  }

  async getVersion(version: number): Promise<PublishedContent> {
    await applySimulationGuards(this.controls, false);
    const found = this.versions.get(version);
    if (!found) {
      throw new Error(`Version v${version} was not found.`);
    }
    return structuredClone(found);
  }

  async rollback(toVersion: number, expectedPublishedVersion: number): Promise<PublishedContent> {
    await applySimulationGuards(this.controls, true);
    if (this.published.version !== expectedPublishedVersion) {
      throw new ConflictError(this.published.version);
    }
    const target = this.versions.get(toVersion);
    if (!target) {
      throw new Error(`Version v${toVersion} does not exist.`);
    }
    const actor = this.controls.getSession()?.displayName ?? "Admin Example";
    const nowIso = this.controls.getClock().now().toISOString();
    const nextVersion = this.published.version + 1;

    const rolledBack: PublishedContent = {
      version: nextVersion,
      content: structuredClone(target.content),
      publishedAt: nowIso,
      publishedByName: actor,
      reviewerName: target.reviewerName,
    };

    this.published = rolledBack;
    this.versions.set(nextVersion, structuredClone(rolledBack));
    this.versionSummaries = [
      {
        version: nextVersion,
        publishedAt: nowIso,
        publishedByName: actor,
        reviewerName: target.reviewerName,
        note: `Rolled back to v${toVersion}`,
      },
      ...this.versionSummaries,
    ];
    return structuredClone(this.published);
  }
}
