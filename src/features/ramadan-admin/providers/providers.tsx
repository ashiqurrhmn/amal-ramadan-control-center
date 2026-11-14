import type {
  AdminSession,
  Clock,
  ContentRepository,
  DataSourceInfo,
  FlagsRepository,
  InsightsSource,
  ScheduleRepository,
} from "../contracts";
import { createRequiredContext } from "./requiredContext";

/**
 * The providers the host must supply. The names are part of the contract
 * between this module and the host dashboard. Do not rename them.
 */
export const [ClockProvider, useClock] = createRequiredContext<Clock>("Clock");

/** `null` means nobody is signed in. */
export const [SessionProvider, useSession] = createRequiredContext<AdminSession | null>("Session");

export const [DataSourceProvider, useDataSource] =
  createRequiredContext<DataSourceInfo>("DataSource");

export const [ScheduleRepositoryProvider, useScheduleRepository] =
  createRequiredContext<ScheduleRepository>("ScheduleRepository");

export const [FlagsRepositoryProvider, useFlagsRepository] =
  createRequiredContext<FlagsRepository>("FlagsRepository");

export const [ContentRepositoryProvider, useContentRepository] =
  createRequiredContext<ContentRepository>("ContentRepository");

export const [InsightsSourceProvider, useInsightsSource] =
  createRequiredContext<InsightsSource>("InsightsSource");

/** Names of all providers, for the error test and for the report. */
export const REQUIRED_PROVIDERS = [
  "Clock",
  "Session",
  "DataSource",
  "ScheduleRepository",
  "FlagsRepository",
  "ContentRepository",
  "InsightsSource",
] as const;
