import { useState } from "react";
import { AlertTriangle, BookOpen, Info } from "lucide-react";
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
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  ShareBar,
  StatCard,
  StatusPill,
} from "@/ui";
import { isFeatureEffective } from "../../logic/flagsLogic";
import {
  DEFAULT_KHATM_DAYS,
  KHATM_REFERENCE_PRESETS,
  MAX_KHATM_DAYS,
  MIN_KHATM_DAYS,
  SITTINGS_PER_DAY,
  TOTAL_MUSHAF_PAGES,
  TOTAL_QURAN_VERSES,
  averagePagesPerDay,
  clampKhatmTargetDays,
  slotDailyPageDistribution,
  totalSittingsForPlan,
} from "../../logic/khatmPlanLogic";
import { MESSAGES } from "../../messages";
import { useDemoClockQuery, useFlagsQuery, useQuranPlanStatsQuery } from "../../providers/hooks";
import { EmptyStateCard, ErrorStateCard, PageSkeleton } from "../StateViews";

export function QuranPlanPage() {
  const flagsQuery = useFlagsQuery();
  const demoClockQuery = useDemoClockQuery();
  const quranQuery = useQuranPlanStatsQuery();
  const [previewDays, setPreviewDays] = useState<number>(DEFAULT_KHATM_DAYS);

  if (flagsQuery.isLoading || quranQuery.isLoading) {
    return <PageSkeleton />;
  }

  if (flagsQuery.error || quranQuery.error) {
    const err = flagsQuery.error ?? quranQuery.error;
    return (
      <ErrorStateCard
        message={err instanceof Error ? err.message : MESSAGES.states.errorDefault}
        onRetry={() => {
          void flagsQuery.refetch();
          void quranQuery.refetch();
        }}
      />
    );
  }

  const flags = flagsQuery.data;
  const stats = quranQuery.data;
  const isQuranEffective = flags ? isFeatureEffective(flags, "khatmEnabled") : true;
  const isLiveMode = demoClockQuery.data?.demoClockEnabled === false;

  if (!stats || stats.byDay.length === 0) {
    return <EmptyStateCard />;
  }

  const activePreviewDays = clampKhatmTargetDays(previewDays);
  const previewTotalSittings = totalSittingsForPlan(activePreviewDays);
  const previewDailyPages = averagePagesPerDay(activePreviewDays);
  const slotDistribution = slotDailyPageDistribution(activePreviewDays);

  const chartData = stats.byDay.map((entry) => ({
    dayLabel: `D${entry.day}`,
    completedPct: Math.round(entry.completedShare * 100),
  }));

  return (
    <div className="space-y-6">
      {!isQuranEffective ? (
        <Alert tone="warn" role="status">
          <AlertTriangle aria-hidden />
          <p>{MESSAGES.quranPlan.flagOffNotice}</p>
        </Alert>
      ) : null}

      {isLiveMode ? (
        <Alert tone="info" role="status">
          <Info aria-hidden />
          <p>{MESSAGES.quranPlan.liveModeEventsNotice}</p>
        </Alert>
      ) : null}

      {/* 1. Dynamic Khatm Plan Facts Card (1-30 days, 3:1:3:1:2 ratio) */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="size-5 text-teal" aria-hidden />
              <CardTitle>{MESSAGES.quranPlan.dynamicPlanTitle}</CardTitle>
            </div>
            <StatusPill tone={isQuranEffective ? "good" : "warn"}>
              {isQuranEffective ? "Feature active" : "Feature off"}
            </StatusPill>
          </div>
          <CardDescription>{MESSAGES.quranPlan.dynamicPlanBody}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "Plan duration", value: `${MIN_KHATM_DAYS}–${MAX_KHATM_DAYS} days` },
              { label: "Default target", value: `${DEFAULT_KHATM_DAYS} days` },
              { label: "Daily sittings", value: `${SITTINGS_PER_DAY} / day` },
              { label: "Slot page ratio", value: "3 : 1 : 3 : 1 : 2" },
              { label: "Mushaf pages", value: `${TOTAL_MUSHAF_PAGES}` },
              { label: "Total verses", value: TOTAL_QURAN_VERSES.toLocaleString("en-US") },
            ].map((fact) => (
              <div key={fact.label} className="rounded-lg border bg-muted/40 px-3.5 py-2.5">
                <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  {fact.label}
                </p>
                <p className="mt-1 font-display text-lg font-semibold">{fact.value}</p>
              </div>
            ))}
          </div>

          {/* Interactive Duration & 3:1:3:1:2 Reference */}
          <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{MESSAGES.quranPlan.durationReferenceTitle}</p>
                <p className="text-xs text-muted-foreground">
                  {MESSAGES.quranPlan.durationReferenceSubtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {KHATM_REFERENCE_PRESETS.map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    size="sm"
                    variant={activePreviewDays === preset ? "default" : "outline"}
                    onClick={() => setPreviewDays(preset)}
                    className="min-h-11"
                  >
                    {preset === DEFAULT_KHATM_DAYS ? `${preset} days (default)` : `${preset} days`}
                  </Button>
                ))}
                <div className="flex items-center gap-1.5">
                  <Label htmlFor="khatm-preview-days" className="text-xs text-muted-foreground">
                    Custom days
                  </Label>
                  <Input
                    id="khatm-preview-days"
                    type="number"
                    min={MIN_KHATM_DAYS}
                    max={MAX_KHATM_DAYS}
                    value={activePreviewDays}
                    onChange={(e) =>
                      setPreviewDays(clampKhatmTargetDays(Number.parseInt(e.target.value, 10)))
                    }
                    className="w-20"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge tone="teal">
                {activePreviewDays} days → {previewTotalSittings} total sittings
              </Badge>
              <Badge tone="neutral">~{previewDailyPages} pages / day</Badge>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {slotDistribution.map((item) => (
                <div key={item.slot} className="rounded-md border bg-card px-3 py-2 text-xs">
                  <p className="font-medium">{MESSAGES.quranPlan.prayers[item.slot]}</p>
                  <p className="mt-0.5 text-muted-foreground">
                    Weight {item.weight} ({item.sharePct}%) · ~{item.approxPages}p
                  </p>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label={MESSAGES.quranPlan.kpiOnTrack}
          value={stats.onTrackUsers.toLocaleString("en-US")}
          delta={<StatusPill tone="good">Active pace</StatusPill>}
          note={MESSAGES.quranPlan.kpiOnTrackNote}
        />

        <StatCard
          label={MESSAGES.quranPlan.kpiKhatmsCompleted}
          value={stats.khatmCompletedUsers.toLocaleString("en-US")}
          delta={<StatusPill tone="good">{MESSAGES.quranPlan.kpiKhatmsBadge}</StatusPill>}
          note={MESSAGES.quranPlan.kpiKhatmsNote}
        />

        <StatCard
          label={MESSAGES.quranPlan.kpiCatchUpShare}
          value={`${Math.round(stats.catchUpShare * 100)}%`}
          delta={<StatusPill tone="neutral">Catch-up share</StatusPill>}
          note={MESSAGES.quranPlan.kpiCatchUpNote}
        />
      </div>

      {/* 3. Plan-Day Bar Chart + 5 Prayer Sitting ShareBars */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>{MESSAGES.quranPlan.byDayChartTitle}</CardTitle>
            <CardDescription>{MESSAGES.quranPlan.byDayChartSubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className="h-72 w-full"
              role="img"
              aria-label={`${MESSAGES.quranPlan.byDayChartTitle}. Day 1 completion is ${chartData[0]?.completedPct ?? 0}% and last day completion is ${chartData[chartData.length - 1]?.completedPct ?? 0}%.`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="dayLabel" stroke="var(--color-muted-foreground)" fontSize={11} />
                  <YAxis unit="%" stroke="var(--color-muted-foreground)" fontSize={11} />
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
                    dataKey="completedPct"
                    name="Users who finished day (%)"
                    fill="var(--color-teal)"
                    radius={[3, 3, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Summary: Day 1 starts at {chartData[0]?.completedPct ?? 0}% completion and Day 27
              reaches {chartData.find((d) => d.dayLabel === "D27")?.completedPct ?? 0}% completion.
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>{MESSAGES.quranPlan.byPrayerTitle}</CardTitle>
            <CardDescription>{MESSAGES.quranPlan.byPrayerSubtitle}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {stats.bySlot.map((entry, idx) => {
              const tones = ["teal", "gold", "violet", "coral", "teal"] as const;
              return (
                <ShareBar
                  key={entry.slot}
                  label={MESSAGES.quranPlan.prayers[entry.slot]}
                  share={entry.completedShare}
                  valueText={`${Math.round(entry.completedShare * 100)}%`}
                  tone={tones[idx % tones.length]}
                />
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
