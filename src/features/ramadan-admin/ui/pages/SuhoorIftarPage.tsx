import { AlertTriangle, Bell, ShieldCheck } from "lucide-react";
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
import { useAlertStatsQuery, useFlagsQuery } from "../../providers/hooks";
import { EmptyStateCard, ErrorStateCard, PageSkeleton } from "../StateViews";

export function SuhoorIftarPage() {
  const flagsQuery = useFlagsQuery();
  const alertsQuery = useAlertStatsQuery();

  if (flagsQuery.isLoading || alertsQuery.isLoading) {
    return <PageSkeleton />;
  }

  if (flagsQuery.error || alertsQuery.error) {
    const err = flagsQuery.error ?? alertsQuery.error;
    return (
      <ErrorStateCard
        message={err instanceof Error ? err.message : MESSAGES.states.errorDefault}
        onRetry={() => {
          void flagsQuery.refetch();
          void alertsQuery.refetch();
        }}
      />
    );
  }

  const flags = flagsQuery.data;
  const stats = alertsQuery.data;
  const isTimesEffective = flags ? isFeatureEffective(flags, "timesEnabled") : true;

  if (!stats || stats.leadMinutes.length === 0) {
    return <EmptyStateCard />;
  }

  const totalLeadUsers = stats.leadMinutes.reduce((acc, item) => acc + item.users, 0) || 1;
  const totalPrecautionUsers = stats.precaution.reduce((acc, item) => acc + item.users, 0) || 1;

  return (
    <div className="space-y-6">
      {!isTimesEffective ? (
        <Alert tone="warn" role="status">
          <AlertTriangle aria-hidden />
          <p>{MESSAGES.suhoorIftar.flagOffNotice}</p>
        </Alert>
      ) : null}

      {/* 1. KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label={MESSAGES.suhoorIftar.kpiSuhoorOn}
          value={`${Math.round(stats.suhoorOnShare * 100)}%`}
          delta={
            <StatusPill tone="good">
              <Bell className="mr-1 size-3" aria-hidden />
              Suhoor alert active
            </StatusPill>
          }
          note={MESSAGES.suhoorIftar.kpiSuhoorNote}
        />

        <StatCard
          label={MESSAGES.suhoorIftar.kpiIftarOn}
          value={`${Math.round(stats.iftarOnShare * 100)}%`}
          delta={
            <StatusPill tone="good">
              <Bell className="mr-1 size-3" aria-hidden />
              Iftar alert active
            </StatusPill>
          }
          note={MESSAGES.suhoorIftar.kpiIftarNote}
        />
      </div>

      {/* 2. Lead time bars & Suhoor precaution bars */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{MESSAGES.suhoorIftar.leadTimesTitle}</CardTitle>
            <CardDescription>{MESSAGES.suhoorIftar.leadTimesSubtitle}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {stats.leadMinutes.map((item, idx) => {
              const share = item.users / totalLeadUsers;
              const tones = ["teal", "gold", "violet", "coral"] as const;
              return (
                <ShareBar
                  key={item.minutes}
                  label={`${item.minutes} minutes`}
                  share={share}
                  valueText={`${item.users.toLocaleString("en-US")} (${Math.round(share * 100)}%)`}
                  tone={tones[idx % tones.length]}
                />
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{MESSAGES.suhoorIftar.precautionTitle}</CardTitle>
            <CardDescription>{MESSAGES.suhoorIftar.precautionSubtitle}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {stats.precaution.map((item, idx) => {
              const share = item.users / totalPrecautionUsers;
              const tones = ["teal", "gold", "violet", "coral"] as const;
              return (
                <ShareBar
                  key={item.bucket}
                  label={`${item.bucket} min`}
                  share={share}
                  valueText={`${item.users.toLocaleString("en-US")} (${Math.round(share * 100)}%)`}
                  tone={tones[idx % tones.length]}
                />
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* 3. Fixed Rules Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-teal" aria-hidden />
            <CardTitle>{MESSAGES.suhoorIftar.fixedRulesTitle}</CardTitle>
          </div>
          <CardDescription>{MESSAGES.suhoorIftar.fixedRulesBody}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border bg-muted/40 p-3.5">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Allowed lead times
              </p>
              <p className="mt-1 font-display text-lg font-medium">15, 30, 45, 60 min</p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3.5">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Suhoor precaution range
              </p>
              <p className="mt-1 font-display text-lg font-medium">0 to 15 minutes</p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3.5">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Configuration scope
              </p>
              <p className="mt-1 font-display text-lg font-medium">Chosen per user in app</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
