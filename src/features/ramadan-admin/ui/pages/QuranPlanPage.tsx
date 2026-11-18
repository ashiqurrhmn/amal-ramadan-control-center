import { AlertTriangle, BookOpen } from "lucide-react";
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
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ShareBar,
  StatCard,
  StatusPill,
} from "@/ui";
import { isFeatureEffective } from "../../logic/flagsLogic";
import { MESSAGES } from "../../messages";
import { useFlagsQuery, useQuranPlanStatsQuery } from "../../providers/hooks";
import { EmptyStateCard, ErrorStateCard, PageSkeleton } from "../StateViews";

export function QuranPlanPage() {
  const flagsQuery = useFlagsQuery();
  const quranQuery = useQuranPlanStatsQuery();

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

  if (!stats || stats.byDay.length === 0) {
    return <EmptyStateCard />;
  }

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

      {/* 1. Fixed Plan Facts Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="size-5 text-teal" aria-hidden />
              <CardTitle>{MESSAGES.quranPlan.fixedPlanTitle}</CardTitle>
            </div>
            <StatusPill tone={isQuranEffective ? "good" : "warn"}>
              {isQuranEffective ? "Feature active" : "Feature off"}
            </StatusPill>
          </div>
          <CardDescription>{MESSAGES.quranPlan.fixedPlanBody}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: "Duration", value: "30 days" },
              { label: "Daily sittings", value: "5 / day" },
              { label: "Total sittings", value: "150" },
              { label: "Mushaf pages", value: "604" },
              { label: "Total verses", value: "6,236" },
            ].map((fact) => (
              <div key={fact.label} className="rounded-lg border bg-muted/40 px-3.5 py-2.5">
                <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  {fact.label}
                </p>
                <p className="mt-1 font-display text-xl font-semibold">{fact.value}</p>
              </div>
            ))}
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
          delta={<StatusPill tone="good">150 / 150 sittings</StatusPill>}
          note={MESSAGES.quranPlan.kpiKhatmsNote}
        />

        <StatCard
          label={MESSAGES.quranPlan.kpiCatchUpShare}
          value={`${Math.round(stats.catchUpShare * 100)}%`}
          delta={<StatusPill tone="neutral">Catch-up share</StatusPill>}
          note={MESSAGES.quranPlan.kpiCatchUpNote}
        />
      </div>

      {/* 3. 30-Day Bar Chart + 5 Prayer Sitting ShareBars */}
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
              aria-label={`${MESSAGES.quranPlan.byDayChartTitle}. Day 1 completion is ${chartData[0]?.completedPct ?? 0}% and Day 30 completion is ${chartData[29]?.completedPct ?? 0}%.`}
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
