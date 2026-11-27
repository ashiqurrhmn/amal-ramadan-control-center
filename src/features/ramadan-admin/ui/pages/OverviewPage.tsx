import { useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, ArrowRight } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Delta,
  SectionHeading,
  SegmentedControl,
  ShareBar,
  StatCard,
  StatusPill,
} from "@/ui";
import type { InsightsPeriod } from "../../contracts";
import { countEffectiveFeatures } from "../../logic/flagsLogic";
import { computeSchedulePreview, toCalendarDate } from "../../logic/scheduleLogic";
import { MESSAGES } from "../../messages";
import {
  useDemoClockQuery,
  useDraftContentQuery,
  useFlagsQuery,
  useOverviewStatsQuery,
  usePartsStatsQuery,
  usePublishedContentQuery,
  useScheduleQuery,
} from "../../providers/hooks";
import { useClock } from "../../providers/providers";
import type { RamadanPageId } from "../ShellSidebar";
import { EmptyStateCard, ErrorStateCard, PageSkeleton } from "../StateViews";

export interface OverviewPageProps {
  onNavigate: (page: RamadanPageId) => void;
}

interface AttentionItem {
  id: string;
  text: string;
  targetPage: RamadanPageId;
  actionLabel: string;
}

const PART_DISPLAY_NAME = {
  rahmah: "Rahmah (Days 1–10)",
  maghfirah: "Maghfirah (Days 11–20)",
  nijat: "Nijat (Day 21–End)",
} as const;

export function OverviewPage({ onNavigate }: OverviewPageProps) {
  const clock = useClock();
  const today = toCalendarDate(clock.now());

  const [period, setPeriod] = useState<InsightsPeriod>("7d");
  const [attentionOpen, setAttentionOpen] = useState(true);

  const scheduleQuery = useScheduleQuery();
  const flagsQuery = useFlagsQuery();
  const demoClockQuery = useDemoClockQuery();
  const publishedQuery = usePublishedContentQuery();
  const draftQuery = useDraftContentQuery();
  const statsQuery = useOverviewStatsQuery(period);
  const partsStatsQuery = usePartsStatsQuery();

  const isLoadingCore =
    scheduleQuery.isLoading ||
    flagsQuery.isLoading ||
    publishedQuery.isLoading ||
    draftQuery.isLoading;

  const coreError =
    scheduleQuery.error || flagsQuery.error || publishedQuery.error || draftQuery.error;

  if (isLoadingCore) {
    return <PageSkeleton />;
  }

  if (coreError || !scheduleQuery.data || !flagsQuery.data || !publishedQuery.data) {
    const errMsg = coreError instanceof Error ? coreError.message : MESSAGES.states.errorDefault;
    return (
      <ErrorStateCard
        message={errMsg}
        onRetry={() => {
          void scheduleQuery.refetch();
          void flagsQuery.refetch();
          void publishedQuery.refetch();
          void draftQuery.refetch();
          void statsQuery.refetch();
          void partsStatsQuery.refetch();
        }}
      />
    );
  }

  const schedule = scheduleQuery.data;
  const flags = flagsQuery.data;
  const published = publishedQuery.data;
  const draft = draftQuery.data ?? null;

  const preview = computeSchedulePreview(
    { firstDay: schedule.firstDay, monthLength: schedule.monthLength },
    today,
  );
  const effectiveCount = countEffectiveFeatures(flags);

  // Build "Needs attention" items from real state
  const attentionItems: AttentionItem[] = [];
  if (draft?.status === "in_review") {
    attentionItems.push({
      id: "draft-review",
      text: MESSAGES.overview.attentionDraftInReview,
      targetPage: "content",
      actionLabel: MESSAGES.pages.content.label,
    });
  } else if (draft) {
    attentionItems.push({
      id: "draft-open",
      text: MESSAGES.overview.attentionDraftOpen,
      targetPage: "content",
      actionLabel: MESSAGES.pages.content.label,
    });
  }

  if (
    preview.state === "before" &&
    preview.daysUntilStart !== null &&
    preview.daysUntilStart < 14
  ) {
    attentionItems.push({
      id: "starting-soon",
      text: `${MESSAGES.overview.attentionStartingSoonPrefix} ${preview.daysUntilStart} ${MESSAGES.overview.attentionStartingSoonSuffix}`,
      targetPage: "schedule",
      actionLabel: MESSAGES.pages.schedule.label,
    });
  }

  if (!flags.moduleEnabled) {
    attentionItems.push({
      id: "module-off",
      text: MESSAGES.overview.attentionModuleOff,
      targetPage: "flags",
      actionLabel: MESSAGES.pages.flags.label,
    });
  } else {
    if (!flags.khatmEnabled) {
      attentionItems.push({
        id: "khatm-off",
        text: `${MESSAGES.overview.attentionFeatureOffPrefix} ${MESSAGES.flags.items.khatmEnabled.name}`,
        targetPage: "flags",
        actionLabel: MESSAGES.pages.flags.label,
      });
    }
    if (!flags.timesEnabled) {
      attentionItems.push({
        id: "times-off",
        text: `${MESSAGES.overview.attentionFeatureOffPrefix} ${MESSAGES.flags.items.timesEnabled.name}`,
        targetPage: "flags",
        actionLabel: MESSAGES.pages.flags.label,
      });
    }
    if (!flags.partsEnabled) {
      attentionItems.push({
        id: "parts-off",
        text: `${MESSAGES.overview.attentionFeatureOffPrefix} ${MESSAGES.flags.items.partsEnabled.name}`,
        targetPage: "flags",
        actionLabel: MESSAGES.pages.flags.label,
      });
    }
    if (demoClockQuery.data?.demoClockEnabled) {
      attentionItems.push({
        id: "demo-clock-on",
        text: MESSAGES.overview.attentionDemoClockOn,
        targetPage: "flags",
        actionLabel: MESSAGES.pages.flags.label,
      });
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Needs attention bar */}
      <Card
        className={attentionItems.length > 0 ? "border-gold bg-gold-soft/50" : "border-good/40"}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            {attentionItems.length > 0 ? (
              <AlertCircle className="size-5 shrink-0 text-warn" aria-hidden />
            ) : (
              <CheckCircle2 className="size-5 shrink-0 text-good" aria-hidden />
            )}
            <h2 className="font-display text-base font-medium">
              {MESSAGES.overview.needsAttentionTitle}
            </h2>
            <StatusPill tone={attentionItems.length > 0 ? "warn" : "good"}>
              {attentionItems.length > 0
                ? `${attentionItems.length} item${attentionItems.length === 1 ? "" : "s"}`
                : "0 items"}
            </StatusPill>
          </div>

          {attentionItems.length > 0 ? (
            <button
              type="button"
              onClick={() => setAttentionOpen((prev) => !prev)}
              aria-expanded={attentionOpen}
              aria-controls="needs-attention-list"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-foreground hover:bg-muted"
            >
              <span>{attentionOpen ? "Hide list" : "Show list"}</span>
              {attentionOpen ? (
                <ChevronUp className="size-4" aria-hidden />
              ) : (
                <ChevronDown className="size-4" aria-hidden />
              )}
            </button>
          ) : (
            <p className="text-sm text-muted-foreground">
              {MESSAGES.overview.needsAttentionAllClear}
            </p>
          )}
        </div>

        {attentionItems.length > 0 && attentionOpen ? (
          <ul id="needs-attention-list" className="divide-y border-t bg-card px-5 py-2">
            {attentionItems.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm"
              >
                <span>{item.text}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate(item.targetPage)}
                  className="min-h-11 gap-1.5"
                >
                  <span>{item.actionLabel}</span>
                  <ArrowRight className="size-3.5" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      {/* 2. Top status KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={MESSAGES.overview.kpiRamadanToday}
          value={preview.statusText}
          delta={
            <StatusPill
              tone={
                preview.state === "running"
                  ? "good"
                  : preview.state === "before"
                    ? "warn"
                    : "neutral"
              }
            >
              {preview.state}
            </StatusPill>
          }
          note={`Start: ${schedule.firstDay} · ${schedule.monthLength} days`}
        />

        <StatCard
          label={MESSAGES.overview.kpiCurrentPart}
          value={
            preview.currentPart
              ? preview.currentPart.charAt(0).toUpperCase() + preview.currentPart.slice(1)
              : "—"
          }
          delta={
            <StatusPill tone={preview.currentPart ? "good" : "neutral"}>
              {preview.currentPart
                ? PART_DISPLAY_NAME[preview.currentPart]
                : MESSAGES.overview.kpiCurrentPartNone}
            </StatusPill>
          }
          note="Rahmah (1–10) · Maghfirah (11–20) · Nijat (21+)"
        />

        <StatCard
          label={MESSAGES.overview.kpiFeaturesOn}
          value={`${effectiveCount} of 3`}
          delta={
            <StatusPill tone={flags.moduleEnabled && effectiveCount === 3 ? "good" : "warn"}>
              {flags.moduleEnabled ? `${effectiveCount} of 3 features on` : "Master module off"}
            </StatusPill>
          }
          note={MESSAGES.overview.kpiFeaturesOnNote}
        />

        <StatCard
          label={MESSAGES.overview.kpiContentStatus}
          value={`${MESSAGES.content.publishedBadgePrefix}${published.version}`}
          delta={
            <StatusPill
              tone={
                !draft
                  ? "good"
                  : draft.status === "in_review"
                    ? "warn"
                    : draft.status === "approved"
                      ? "good"
                      : "neutral"
              }
            >
              {!draft
                ? "No open draft"
                : draft.status === "in_review"
                  ? MESSAGES.content.inReviewBadge
                  : draft.status === "approved"
                    ? MESSAGES.content.approvedBadge
                    : MESSAGES.content.draftBadge}
            </StatusPill>
          }
          note={`Reviewed by ${published.reviewerName}`}
        />
      </div>

      {/* 3. Period toggle + engagement KPI cards */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <SectionHeading title="Module engagement" caption={MESSAGES.overview.vsPreviousPeriod} />
        <SegmentedControl
          label={MESSAGES.overview.periodLabel}
          value={period}
          onChange={setPeriod}
          options={[
            { value: "7d", label: MESSAGES.overview.period7d },
            { value: "30d", label: MESSAGES.overview.period30d },
            { value: "12m", label: MESSAGES.overview.period12m },
          ]}
        />
      </div>

      {statsQuery.isLoading || partsStatsQuery.isLoading ? (
        <PageSkeleton />
      ) : statsQuery.error || partsStatsQuery.error ? (
        <ErrorStateCard
          message={
            statsQuery.error instanceof Error
              ? statsQuery.error.message
              : MESSAGES.states.errorDefault
          }
          onRetry={() => {
            void statsQuery.refetch();
            void partsStatsQuery.refetch();
          }}
        />
      ) : !statsQuery.data || statsQuery.data.series.length === 0 ? (
        <EmptyStateCard />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={MESSAGES.overview.statActiveUsers}
              period={period}
              value={statsQuery.data.activeUsers.value.toLocaleString("en-US")}
              delta={
                <Delta
                  value={statsQuery.data.activeUsers.value - statsQuery.data.activeUsers.previous}
                />
              }
              note={MESSAGES.overview.vsPreviousPeriod}
            />

            <StatCard
              label={MESSAGES.overview.statSittingsCompleted}
              period={period}
              value={statsQuery.data.sittingsCompleted.value.toLocaleString("en-US")}
              delta={
                <Delta
                  value={
                    statsQuery.data.sittingsCompleted.value -
                    statsQuery.data.sittingsCompleted.previous
                  }
                />
              }
              note={MESSAGES.overview.vsPreviousPeriod}
            />

            <StatCard
              label={MESSAGES.overview.statDaysCompleted}
              period={period}
              value={statsQuery.data.daysCompleted.value.toLocaleString("en-US")}
              delta={
                <Delta
                  value={
                    statsQuery.data.daysCompleted.value - statsQuery.data.daysCompleted.previous
                  }
                />
              }
              note={MESSAGES.overview.vsPreviousPeriod}
            />

            <StatCard
              label={MESSAGES.overview.statKhatmsCompleted}
              period={period}
              value={statsQuery.data.khatmsCompleted.value.toLocaleString("en-US")}
              delta={
                <Delta
                  value={
                    statsQuery.data.khatmsCompleted.value - statsQuery.data.khatmsCompleted.previous
                  }
                />
              }
              note={MESSAGES.overview.vsPreviousPeriod}
            />
          </div>

          {/* 4. Bar chart of sittings per day + Parts at a glance */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>{MESSAGES.overview.sittingsChartTitle}</CardTitle>
                <CardDescription>{MESSAGES.overview.sittingsChartSubtitle}</CardDescription>
              </CardHeader>
              <CardContent>
                <div
                  className="h-72 w-full"
                  role="img"
                  aria-label={`${MESSAGES.overview.sittingsChartTitle}. Total sittings in period: ${statsQuery.data.sittingsCompleted.value.toLocaleString("en-US")}.`}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statsQuery.data.series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                      <XAxis dataKey="label" stroke="var(--color-muted-foreground)" fontSize={12} />
                      <YAxis stroke="var(--color-muted-foreground)" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--color-popover)",
                          color: "var(--color-popover-foreground)",
                          borderColor: "var(--color-border)",
                        }}
                        labelStyle={{ color: "var(--color-popover-foreground)" }}
                      />
                      <Legend />
                      <Bar
                        dataKey="sittings"
                        name={MESSAGES.overview.sittingsSeriesLabel}
                        fill="var(--color-teal)"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="alertsOn"
                        name={MESSAGES.overview.alertsSeriesLabel}
                        fill="var(--color-gold)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  Summary: {statsQuery.data.sittingsCompleted.value.toLocaleString("en-US")}{" "}
                  sittings completed and {Math.round(statsQuery.data.alertsOnShare.value * 100)}% of
                  active users have at least one alert enabled.
                </p>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>{MESSAGES.overview.partsGlanceTitle}</CardTitle>
                <CardDescription>{MESSAGES.overview.partsGlanceSubtitle}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {partsStatsQuery.data ? (
                  <>
                    <ShareBar
                      label={MESSAGES.overview.rahmahChecklistLabel}
                      share={partsStatsQuery.data.rahmah.checklistCompletionShare}
                      valueText={`${Math.round(partsStatsQuery.data.rahmah.checklistCompletionShare * 100)}%`}
                      tone="teal"
                    />
                    <ShareBar
                      label={MESSAGES.overview.maghfirahCounterLabel}
                      share={partsStatsQuery.data.maghfirah.averageCounterReachedShare}
                      valueText={`${Math.round(partsStatsQuery.data.maghfirah.averageCounterReachedShare * 100)}%`}
                      tone="gold"
                    />
                    <ShareBar
                      label={MESSAGES.overview.maghfirahResetLabel}
                      share={partsStatsQuery.data.maghfirah.resetShare}
                      valueText={`${Math.round(partsStatsQuery.data.maghfirah.resetShare * 100)}%`}
                      tone="violet"
                    />

                    <div className="border-t pt-3">
                      <p className="mb-2.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                        {MESSAGES.overview.nijatOddNightsTitle}
                      </p>
                      <div className="space-y-2.5">
                        {partsStatsQuery.data.nijat.oddNightEngagement.map((item) => (
                          <ShareBar
                            key={item.night}
                            label={`Night ${item.night}`}
                            share={item.share}
                            valueText={`${Math.round(item.share * 100)}%`}
                            tone="coral"
                          />
                        ))}
                      </div>
                    </div>
                  </>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
