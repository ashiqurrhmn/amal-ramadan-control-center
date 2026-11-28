import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  FlagValues,
  InsightsPeriod,
  RamadanContent,
  ReviewDecision,
  ScheduleChange,
} from "../contracts";
import type { MushafCatalogEntry } from "../extensionContracts";
import {
  useDemoClockRepository,
  useMushafCatalogRepository,
  useUserInspectorRepository,
} from "./extensionProviders";
import {
  useContentRepository,
  useFlagsRepository,
  useInsightsSource,
  useScheduleRepository,
} from "./providers";

export const QUERY_KEYS = {
  schedule: ["ramadan", "schedule"] as const,
  scheduleHistory: ["ramadan", "schedule", "history"] as const,
  flags: ["ramadan", "flags"] as const,
  demoClock: ["ramadan", "flags", "demo-clock"] as const,
  publishedContent: ["ramadan", "content", "published"] as const,
  draftContent: ["ramadan", "content", "draft"] as const,
  contentVersions: ["ramadan", "content", "versions"] as const,
  overviewStats: (period: InsightsPeriod) => ["ramadan", "insights", "overview", period] as const,
  quranPlanStats: ["ramadan", "insights", "quran-plan"] as const,
  alertStats: ["ramadan", "insights", "alerts"] as const,
  partsStats: ["ramadan", "insights", "parts"] as const,
  mushafCatalog: ["ramadan", "mushaf-catalog"] as const,
  recentUsers: ["ramadan", "users", "recent"] as const,
  userInspector: (uid: string) => ["ramadan", "users", "inspect", uid] as const,
};

export function useScheduleQuery() {
  const repo = useScheduleRepository();
  return useQuery({
    queryKey: QUERY_KEYS.schedule,
    queryFn: () => repo.get(),
  });
}

export function useScheduleHistoryQuery() {
  const repo = useScheduleRepository();
  return useQuery({
    queryKey: QUERY_KEYS.scheduleHistory,
    queryFn: () => repo.history(),
  });
}

export function useUpdateScheduleMutation() {
  const repo = useScheduleRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      change,
      expectedVersion,
    }: {
      change: ScheduleChange;
      expectedVersion: number;
    }) => repo.update(change, expectedVersion),
    onSuccess: (updated) => {
      queryClient.setQueryData(QUERY_KEYS.schedule, updated);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.scheduleHistory });
    },
  });
}

export function useFlagsQuery() {
  const repo = useFlagsRepository();
  return useQuery({
    queryKey: QUERY_KEYS.flags,
    queryFn: () => repo.get(),
  });
}

export function useUpdateFlagsMutation() {
  const repo = useFlagsRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ values, expectedVersion }: { values: FlagValues; expectedVersion: number }) =>
      repo.update(values, expectedVersion),
    onSuccess: (updated) => {
      queryClient.setQueryData(QUERY_KEYS.flags, updated);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.demoClock });
    },
  });
}

export function useDemoClockQuery() {
  const repo = useDemoClockRepository();
  return useQuery({
    queryKey: QUERY_KEYS.demoClock,
    queryFn: () => {
      if (!repo) {
        throw new Error("DemoClockRepository provider is not configured.");
      }
      return repo.get();
    },
    enabled: repo !== null,
  });
}

export function useUpdateDemoClockMutation() {
  const repo = useDemoClockRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      demoClockEnabled,
      expectedVersion,
    }: {
      demoClockEnabled: boolean;
      expectedVersion: number;
    }) => {
      if (!repo) {
        throw new Error("DemoClockRepository provider is not configured.");
      }
      return repo.update(demoClockEnabled, expectedVersion);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(QUERY_KEYS.demoClock, updated);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.flags });
    },
  });
}

export function usePublishedContentQuery() {
  const repo = useContentRepository();
  return useQuery({
    queryKey: QUERY_KEYS.publishedContent,
    queryFn: () => repo.getPublished(),
  });
}

export function useDraftContentQuery() {
  const repo = useContentRepository();
  return useQuery({
    queryKey: QUERY_KEYS.draftContent,
    queryFn: () => repo.getDraft(),
  });
}

export function useContentVersionsQuery() {
  const repo = useContentRepository();
  return useQuery({
    queryKey: QUERY_KEYS.contentVersions,
    queryFn: () => repo.listVersions(),
  });
}

export function useSaveDraftMutation() {
  const repo = useContentRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      content,
      expectedVersion,
    }: {
      content: RamadanContent;
      expectedVersion: number | null;
    }) => repo.saveDraft(content, expectedVersion),
    onSuccess: (draft) => {
      queryClient.setQueryData(QUERY_KEYS.draftContent, draft);
    },
  });
}

export function useSubmitForReviewMutation() {
  const repo = useContentRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (expectedVersion: number) => repo.submitForReview(expectedVersion),
    onSuccess: (draft) => {
      queryClient.setQueryData(QUERY_KEYS.draftContent, draft);
    },
  });
}

export function useRecordReviewMutation() {
  const repo = useContentRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      decision,
      expectedVersion,
    }: {
      decision: ReviewDecision;
      expectedVersion: number;
    }) => repo.recordReview(decision, expectedVersion),
    onSuccess: (draft) => {
      queryClient.setQueryData(QUERY_KEYS.draftContent, draft);
    },
  });
}

export function usePublishContentMutation() {
  const repo = useContentRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (expectedVersion: number) => repo.publish(expectedVersion),
    onSuccess: (published) => {
      queryClient.setQueryData(QUERY_KEYS.publishedContent, published);
      queryClient.setQueryData(QUERY_KEYS.draftContent, null);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.contentVersions });
    },
  });
}

export function useDiscardDraftMutation() {
  const repo = useContentRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (expectedVersion: number) => repo.discardDraft(expectedVersion),
    onSuccess: () => {
      queryClient.setQueryData(QUERY_KEYS.draftContent, null);
    },
  });
}

export function useRollbackContentMutation() {
  const repo = useContentRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      toVersion,
      expectedPublishedVersion,
    }: {
      toVersion: number;
      expectedPublishedVersion: number;
    }) => repo.rollback(toVersion, expectedPublishedVersion),
    onSuccess: (published) => {
      queryClient.setQueryData(QUERY_KEYS.publishedContent, published);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.contentVersions });
    },
  });
}

export function useOverviewStatsQuery(period: InsightsPeriod) {
  const insights = useInsightsSource();
  return useQuery({
    queryKey: QUERY_KEYS.overviewStats(period),
    queryFn: () => insights.overview(period),
  });
}

export function useQuranPlanStatsQuery() {
  const insights = useInsightsSource();
  return useQuery({
    queryKey: QUERY_KEYS.quranPlanStats,
    queryFn: () => insights.quranPlan(),
  });
}

export function useAlertStatsQuery() {
  const insights = useInsightsSource();
  return useQuery({
    queryKey: QUERY_KEYS.alertStats,
    queryFn: () => insights.alerts(),
  });
}

export function usePartsStatsQuery() {
  const insights = useInsightsSource();
  return useQuery({
    queryKey: QUERY_KEYS.partsStats,
    queryFn: () => insights.parts(),
  });
}

export function useMushafCatalogQuery() {
  const repo = useMushafCatalogRepository();
  return useQuery({
    queryKey: QUERY_KEYS.mushafCatalog,
    queryFn: () => {
      if (!repo) {
        throw new Error("MushafCatalogRepository provider is not configured.");
      }
      return repo.list();
    },
    enabled: repo !== null,
  });
}

export function useSaveMushafMutation() {
  const repo = useMushafCatalogRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entry: MushafCatalogEntry) => {
      if (!repo) {
        throw new Error("MushafCatalogRepository provider is not configured.");
      }
      return repo.save(entry);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.mushafCatalog });
    },
  });
}

export function useSyncCanonicalMushafsMutation() {
  const repo = useMushafCatalogRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entries: readonly MushafCatalogEntry[]) => {
      if (!repo) {
        throw new Error("MushafCatalogRepository provider is not configured.");
      }
      return repo.syncCanonical(entries);
    },
    onSuccess: (synced) => {
      queryClient.setQueryData(QUERY_KEYS.mushafCatalog, synced);
    },
  });
}

export function useRecentUsersQuery() {
  const repo = useUserInspectorRepository();
  return useQuery({
    queryKey: QUERY_KEYS.recentUsers,
    queryFn: () => {
      if (!repo) {
        throw new Error("UserInspectorRepository provider is not configured.");
      }
      return repo.listRecentUsers();
    },
    enabled: repo !== null,
  });
}

export function useUserInspectorQuery(uid: string) {
  const repo = useUserInspectorRepository();
  const trimmedUid = uid.trim();
  return useQuery({
    queryKey: QUERY_KEYS.userInspector(trimmedUid),
    queryFn: () => {
      if (!repo) {
        throw new Error("UserInspectorRepository provider is not configured.");
      }
      return repo.getUser(trimmedUid);
    },
    enabled: repo !== null && trimmedUid.length > 0,
  });
}
