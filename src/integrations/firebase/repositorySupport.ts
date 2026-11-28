import { FirebaseError } from "firebase/app";
import type { Firestore } from "firebase/firestore";
import { z } from "zod";
import {
  ConflictError,
  ForbiddenError,
  NetworkError,
  type AdminSession,
  type Clock,
  type DemoClockFlagState,
  type FeatureFlags,
  type RamadanSchedule,
  type ScheduleHistoryEntry,
} from "@/features/ramadan-admin";

export interface FirebaseRepositoryContext {
  db: Firestore;
  clock: Clock;
  session: AdminSession;
}

const calendarDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const monthLength = z.union([z.literal(29), z.literal(30)]);
const isoInstant = z.string().datetime({ offset: true });

const scheduleSchema = z
  .object({
    firstDay: calendarDate,
    monthLength,
    version: z.number().int().nonnegative(),
    updatedAt: isoInstant,
    updatedByName: z.string().min(1),
  })
  .strict();

const flagsSchema = z
  .object({
    moduleEnabled: z.boolean(),
    demoClockEnabled: z.boolean().optional(),
    khatmEnabled: z.boolean(),
    timesEnabled: z.boolean(),
    partsEnabled: z.boolean(),
    version: z.number().int().nonnegative(),
    updatedAt: isoInstant,
    updatedByName: z.string().min(1),
  })
  .strict();

const scheduleHistorySchema = z
  .object({
    at: isoInstant,
    byName: z.string().min(1),
    from: z.object({ firstDay: calendarDate, monthLength }).strict(),
    to: z.object({ firstDay: calendarDate, monthLength }).strict(),
    reason: z.string().min(5).max(200),
    resultingVersion: z.number().int().positive(),
  })
  .strict();

export function parseSchedule(data: unknown): RamadanSchedule {
  const parsed = scheduleSchema.safeParse(data);
  if (!parsed.success) {
    throw new NetworkError("The saved Ramadan schedule is invalid.");
  }
  return parsed.data;
}

export function parseFeatureFlags(data: unknown): FeatureFlags {
  const parsed = flagsSchema.safeParse(data);
  if (!parsed.success) {
    throw new NetworkError("The saved Ramadan feature flags are invalid.");
  }
  const {
    moduleEnabled,
    khatmEnabled,
    timesEnabled,
    partsEnabled,
    version,
    updatedAt,
    updatedByName,
  } = parsed.data;
  return {
    moduleEnabled,
    khatmEnabled,
    timesEnabled,
    partsEnabled,
    version,
    updatedAt,
    updatedByName,
  };
}

export function parseDemoClockFlag(data: unknown): DemoClockFlagState {
  const parsed = flagsSchema.safeParse(data);
  if (!parsed.success) {
    throw new NetworkError("The saved Ramadan feature flags are invalid.");
  }
  return {
    demoClockEnabled: parsed.data.demoClockEnabled ?? true,
    version: parsed.data.version,
    updatedAt: parsed.data.updatedAt,
    updatedByName: parsed.data.updatedByName,
  };
}

export function parseScheduleHistoryEntry(id: string, data: unknown): ScheduleHistoryEntry {
  const parsed = scheduleHistorySchema.safeParse(data);
  if (!parsed.success) {
    throw new NetworkError("A saved Ramadan schedule history entry is invalid.");
  }
  return { id, ...parsed.data };
}

export function requireSuperAdmin(session: AdminSession | null): AdminSession {
  if (!session || session.role !== "super_admin") {
    throw new ForbiddenError();
  }
  return session;
}

export function toRepositoryError(error: unknown): Error {
  if (
    error instanceof ConflictError ||
    error instanceof ForbiddenError ||
    error instanceof NetworkError
  ) {
    return error;
  }
  if (error instanceof FirebaseError && error.code.endsWith("permission-denied")) {
    return new ForbiddenError();
  }
  return new NetworkError();
}
