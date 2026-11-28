import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CheckCircle2,
  Info,
  Search,
  UserSearch,
} from "lucide-react";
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
  StatusPill,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui";
import {
  DEFAULT_KHATM_DAYS,
  MAX_KHATM_DAYS,
  MIN_KHATM_DAYS,
  clampKhatmTargetDays,
  khatmCompletionShare,
  totalSittingsForPlan,
} from "../../logic/khatmPlanLogic";
import { partitionProgressChecks } from "../../logic/userProgressLogic";
import { MESSAGES } from "../../messages";
import { useUserInspectorRepository } from "../../providers/extensionProviders";
import { useRecentUsersQuery, useUserInspectorQuery } from "../../providers/hooks";
import { ErrorStateCard, PageSkeleton } from "../StateViews";

export function UserInspectorPage() {
  const repo = useUserInspectorRepository();
  const recentUsersQuery = useRecentUsersQuery();

  const [uidInput, setUidInput] = useState("");
  const [selectedUid, setSelectedUid] = useState("");
  const [planDays, setPlanDays] = useState<number>(DEFAULT_KHATM_DAYS);

  useEffect(() => {
    if (!selectedUid && recentUsersQuery.data && recentUsersQuery.data.length > 0) {
      const firstUid = recentUsersQuery.data[0].uid;
      setSelectedUid(firstUid);
      setUidInput(firstUid);
    }
  }, [recentUsersQuery.data, selectedUid]);

  const inspectorQuery = useUserInspectorQuery(selectedUid);

  if (!repo) {
    return (
      <Alert tone="warn" role="status">
        <AlertTriangle aria-hidden />
        <p>{MESSAGES.userInspector.providerMissing}</p>
      </Alert>
    );
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = uidInput.trim();
    if (!trimmed) return;
    setSelectedUid(trimmed);
  };

  const recentUsers = recentUsersQuery.data ?? [];
  const snapshot = inspectorQuery.data ?? null;
  const readingContext = snapshot?.readingContext ?? null;
  const progress = snapshot?.progress ?? null;
  const partitionedChecks = progress ? partitionProgressChecks(progress.checks) : null;

  const clampedDays = clampKhatmTargetDays(planDays);
  const planTotalSittings = totalSittingsForPlan(clampedDays);
  const completedCount = progress?.completedSittings.length ?? 0;
  const khatmShare = khatmCompletionShare(completedCount, clampedDays);

  return (
    <div className="space-y-6">
      {/* 1. User UID Lookup + Recent Active Users */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <UserSearch className="size-5 text-teal" aria-hidden />
            <CardTitle>{MESSAGES.userInspector.lookupTitle}</CardTitle>
          </div>
          <CardDescription>{MESSAGES.userInspector.lookupSubtitle}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form className="flex flex-wrap items-end gap-3" onSubmit={handleSubmit}>
            <div className="min-w-64 flex-1 space-y-1.5">
              <Label htmlFor="user-inspector-uid">{MESSAGES.userInspector.uidLabel}</Label>
              <Input
                id="user-inspector-uid"
                placeholder={MESSAGES.userInspector.uidPlaceholder}
                value={uidInput}
                onChange={(e) => setUidInput(e.target.value)}
              />
            </div>
            <Button type="submit" className="min-h-11 gap-2">
              <Search className="size-4" aria-hidden />
              <span>{MESSAGES.userInspector.inspectButton}</span>
            </Button>
          </form>

          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {MESSAGES.userInspector.recentUsersLabel}
            </p>
            {recentUsersQuery.isLoading ? (
              <p className="text-xs text-muted-foreground">{MESSAGES.states.loading}</p>
            ) : recentUsers.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {MESSAGES.userInspector.recentUsersEmpty}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {recentUsers.map((user) => (
                  <Button
                    key={user.uid}
                    type="button"
                    size="sm"
                    variant={selectedUid === user.uid ? "default" : "outline"}
                    onClick={() => {
                      setUidInput(user.uid);
                      setSelectedUid(user.uid);
                    }}
                    className="min-h-11 font-mono text-xs"
                  >
                    {user.uid}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {selectedUid && inspectorQuery.isLoading ? <PageSkeleton /> : null}

      {selectedUid && inspectorQuery.error ? (
        <ErrorStateCard
          message={
            inspectorQuery.error instanceof Error
              ? inspectorQuery.error.message
              : MESSAGES.states.errorDefault
          }
          onRetry={() => void inspectorQuery.refetch()}
        />
      ) : null}

      {selectedUid && !inspectorQuery.isLoading && !inspectorQuery.error && snapshot ? (
        <div className="space-y-6">
          {/* 2. Reading Context Card (users/{uid}/ramadan/readingContext) */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="size-5 text-teal" aria-hidden />
                  <CardTitle>{MESSAGES.userInspector.readingContextTitle}</CardTitle>
                </div>
                <Badge tone="neutral">users/{snapshot.uid}/ramadan/readingContext</Badge>
              </div>
              <CardDescription>{MESSAGES.userInspector.readingContextSubtitle}</CardDescription>
            </CardHeader>
            <CardContent>
              {!readingContext ? (
                <Alert tone="info" role="status">
                  <Info aria-hidden />
                  <p>{MESSAGES.userInspector.noReadingContext}</p>
                </Alert>
              ) : (
                <div className="space-y-5">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {[
                      { label: "mushafId", value: readingContext.mushafId },
                      { label: "releaseId", value: readingContext.releaseId },
                      { label: "riwayahId", value: readingContext.riwayahId },
                      { label: "scriptId", value: readingContext.scriptId },
                      { label: "readingMode", value: readingContext.readingMode },
                    ].map((field) => (
                      <div key={field.label} className="rounded-lg border bg-muted/40 px-3 py-2.5">
                        <p className="font-mono text-xs text-muted-foreground">{field.label}</p>
                        <p className="mt-1 font-medium">{field.value}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      { label: "unicodeFontFamily", value: readingContext.unicodeFontFamily },
                      { label: "mushafPaperStyle", value: readingContext.mushafPaperStyle },
                      { label: "arabicFontSize", value: `${readingContext.arabicFontSize} pt` },
                      {
                        label: "translationFontSize",
                        value: `${readingContext.translationFontSize} pt`,
                      },
                    ].map((field) => (
                      <div key={field.label} className="rounded-lg border bg-muted/20 px-3 py-2.5">
                        <p className="font-mono text-xs text-muted-foreground">{field.label}</p>
                        <p className="mt-1 text-sm font-medium">{field.value}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border px-3.5 py-3 text-sm">
                      <p className="font-mono text-xs text-muted-foreground">
                        selectedTranslationIds
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {readingContext.selectedTranslationIds.length > 0 ? (
                          readingContext.selectedTranslationIds.map((id) => (
                            <Badge key={id} tone="teal">
                              {id}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-muted-foreground">None</span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 rounded-lg border px-3.5 py-3 text-xs sm:grid-cols-3">
                      <div>
                        <p className="font-mono text-muted-foreground">selectedTransliterationId</p>
                        <p className="mt-0.5 font-medium">
                          {readingContext.selectedTransliterationId ?? "null"}
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-muted-foreground">selectedReciterId</p>
                        <p className="mt-0.5 font-medium">
                          {readingContext.selectedReciterId ?? "null"}
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-muted-foreground">selectedTafsirId</p>
                        <p className="mt-0.5 font-medium">
                          {readingContext.selectedTafsirId ?? "null"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: "tajweedEnabled", on: readingContext.tajweedEnabled },
                      { label: "wordHighlightEnabled", on: readingContext.wordHighlightEnabled },
                      { label: "showLineHighlight", on: readingContext.showLineHighlight },
                      { label: "showMargins", on: readingContext.showMargins },
                      { label: "showTranslationBar", on: readingContext.showTranslationBar },
                    ].map((toggle) => (
                      <StatusPill key={toggle.label} tone={toggle.on ? "good" : "neutral"}>
                        {toggle.label}: {toggle.on ? "On" : "Off"}
                      </StatusPill>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 3. User Progress & Alert Settings Card (users/{uid}/ramadan/progress) */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-5 text-teal" aria-hidden />
                  <CardTitle>{MESSAGES.userInspector.progressTitle}</CardTitle>
                </div>
                <Badge tone="neutral">users/{snapshot.uid}/ramadan/progress</Badge>
              </div>
              <CardDescription>{MESSAGES.userInspector.progressSubtitle}</CardDescription>
            </CardHeader>
            <CardContent>
              {!progress || !partitionedChecks ? (
                <Alert tone="info" role="status">
                  <Info aria-hidden />
                  <p>{MESSAGES.userInspector.noProgress}</p>
                </Alert>
              ) : (
                <div className="space-y-6">
                  {/* Alert Settings including suhoorPrecautionMinutes */}
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <Bell className="size-4 text-teal" aria-hidden />
                      <h3 className="text-sm font-semibold">
                        {MESSAGES.userInspector.alertSettingsTitle}
                      </h3>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-lg border bg-muted/30 px-3.5 py-2.5">
                        <p className="text-xs text-muted-foreground">Suhoor alert</p>
                        <div className="mt-1">
                          <StatusPill tone={progress.alertSettings.suhoorEnabled ? "good" : "bad"}>
                            {progress.alertSettings.suhoorEnabled ? "Enabled" : "Off"}
                          </StatusPill>
                        </div>
                      </div>
                      <div className="rounded-lg border bg-muted/30 px-3.5 py-2.5">
                        <p className="text-xs text-muted-foreground">Iftar alert</p>
                        <div className="mt-1">
                          <StatusPill tone={progress.alertSettings.iftarEnabled ? "good" : "bad"}>
                            {progress.alertSettings.iftarEnabled ? "Enabled" : "Off"}
                          </StatusPill>
                        </div>
                      </div>
                      <div className="rounded-lg border bg-muted/30 px-3.5 py-2.5">
                        <p className="text-xs text-muted-foreground">Lead minutes</p>
                        <p className="mt-1 font-display text-lg font-semibold">
                          {progress.alertSettings.leadMinutes} min
                        </p>
                      </div>
                      <div className="rounded-lg border bg-muted/30 px-3.5 py-2.5">
                        <p className="text-xs text-muted-foreground">
                          Suhoor precaution (0–15 min)
                        </p>
                        <p className="mt-1 font-display text-lg font-semibold">
                          {progress.alertSettings.suhoorPrecautionMinutes} min
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Dynamic Khatm Progress (no hardcoded 150) */}
                  <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold">
                          {MESSAGES.userInspector.khatmProgressTitle}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {MESSAGES.userInspector.khatmProgressSubtitle}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Label htmlFor="inspector-plan-days" className="text-xs">
                          Reference plan days (1–30)
                        </Label>
                        <Input
                          id="inspector-plan-days"
                          type="number"
                          min={MIN_KHATM_DAYS}
                          max={MAX_KHATM_DAYS}
                          value={clampedDays}
                          onChange={(e) =>
                            setPlanDays(clampKhatmTargetDays(Number.parseInt(e.target.value, 10)))
                          }
                          className="w-20"
                        />
                      </div>
                    </div>

                    <ShareBar
                      label={`Completed sittings (${completedCount} of ${planTotalSittings} for ${clampedDays}-day plan)`}
                      share={khatmShare}
                      valueText={`${Math.round(khatmShare * 100)}%`}
                      tone="teal"
                    />
                  </div>

                  {/* Filtered Checks Breakdown */}
                  <div className="grid gap-4 lg:grid-cols-3">
                    {/* A. Genuine Ashrah Deed Completions */}
                    <div className="space-y-2 rounded-lg border p-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold">
                          {MESSAGES.userInspector.ashrahDeedsTitle}
                        </h3>
                        <Badge tone="good">
                          {partitionedChecks.completedAshrahDeedCount} completed
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Excludes {partitionedChecks.filteredNonDeedKeyCount} non-deed key(s) (
                        <code>ctr:</code> and <code>pref:</code>).
                      </p>
                      {partitionedChecks.ashrahDeeds.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          No Ashrah deed completions recorded.
                        </p>
                      ) : (
                        <ul className="space-y-1 text-xs">
                          {partitionedChecks.ashrahDeeds.map((deed) => (
                            <li
                              key={deed.key}
                              className="flex items-center justify-between rounded border bg-muted/20 px-2.5 py-1.5"
                            >
                              <span className="font-mono">{deed.key}</span>
                              <StatusPill tone={deed.completed ? "good" : "neutral"}>
                                {deed.completed ? "Done" : "Unchecked"}
                              </StatusPill>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* B. Tasbih Counters (ctr: prefix) */}
                    <div className="space-y-2 rounded-lg border p-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold">
                          {MESSAGES.userInspector.tasbihCountersTitle}
                        </h3>
                        <Badge tone="teal">
                          {partitionedChecks.tasbihCounters.length} counter(s)
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {MESSAGES.userInspector.tasbihCountersNote}
                      </p>
                      {partitionedChecks.tasbihCounters.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          No saved Tasbih counter entries.
                        </p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Item</TableHead>
                              <TableHead>Day</TableHead>
                              <TableHead className="text-right">Count</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {partitionedChecks.tasbihCounters.map((counter) => (
                              <TableRow key={counter.rawKey}>
                                <TableCell className="font-mono text-xs">
                                  {counter.itemId}
                                </TableCell>
                                <TableCell className="text-xs">Day {counter.day}</TableCell>
                                <TableCell className="text-right font-semibold">
                                  {counter.count}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </div>

                    {/* C. Preferences (pref:khatmBook) */}
                    <div className="space-y-2 rounded-lg border p-4">
                      <h3 className="text-sm font-semibold">
                        {MESSAGES.userInspector.preferencesTitle}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {MESSAGES.userInspector.preferencesNote}
                      </p>
                      <div className="rounded-lg border bg-muted/30 px-3 py-2.5 text-sm">
                        <p className="font-mono text-xs text-muted-foreground">pref:khatmBook</p>
                        <p className="mt-1 font-medium">
                          {partitionedChecks.khatmBookView === null
                            ? "Default (not set)"
                            : partitionedChecks.khatmBookView
                              ? "Book View"
                              : "Card View"}
                        </p>
                      </div>
                      {Object.keys(partitionedChecks.otherPreferences).length > 0 ? (
                        <ul className="space-y-1 text-xs">
                          {Object.entries(partitionedChecks.otherPreferences).map(([k, v]) => (
                            <li key={k} className="flex items-center justify-between font-mono">
                              <span>{k}</span>
                              <span>{String(v)}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
