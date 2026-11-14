import { useEffect, useState } from "react";
import { Calendar, CheckCircle2, Lock, Moon, Sparkles } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  StatusPill,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@/ui";
import { ConflictError, type MonthLength } from "../../contracts";
import {
  computeSchedulePreview,
  getScheduleFieldLocks,
  toCalendarDate,
  validateScheduleChange,
  type ScheduleValidationResult,
} from "../../logic/scheduleLogic";
import { MESSAGES } from "../../messages";
import {
  useScheduleHistoryQuery,
  useScheduleQuery,
  useUpdateScheduleMutation,
} from "../../providers/hooks";
import { useClock } from "../../providers/providers";
import { ConflictBanner, EmptyStateCard, ErrorStateCard, PageSkeleton } from "../StateViews";

export function SchedulePage() {
  const clock = useClock();
  const today = toCalendarDate(clock.now());

  const scheduleQuery = useScheduleQuery();
  const historyQuery = useScheduleHistoryQuery();
  const updateMutation = useUpdateScheduleMutation();

  const [firstDay, setFirstDay] = useState("");
  const [monthLength, setMonthLength] = useState<MonthLength>(30);
  const [reason, setReason] = useState("");
  const [loadedVersion, setLoadedVersion] = useState<number | null>(null);
  const [errors, setErrors] = useState<ScheduleValidationResult["errors"]>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [conflictDetected, setConflictDetected] = useState(false);
  const [saveAnnouncement, setSaveAnnouncement] = useState("");

  useEffect(() => {
    if (scheduleQuery.data && loadedVersion === null) {
      setFirstDay(scheduleQuery.data.firstDay);
      setMonthLength(scheduleQuery.data.monthLength);
      setLoadedVersion(scheduleQuery.data.version);
    }
  }, [scheduleQuery.data, loadedVersion]);

  if (scheduleQuery.isLoading || historyQuery.isLoading) {
    return <PageSkeleton />;
  }

  if (scheduleQuery.error || historyQuery.error || !scheduleQuery.data) {
    const err = scheduleQuery.error ?? historyQuery.error;
    return (
      <ErrorStateCard
        message={err instanceof Error ? err.message : MESSAGES.states.errorDefault}
        onRetry={() => {
          void scheduleQuery.refetch();
          void historyQuery.refetch();
        }}
      />
    );
  }

  const currentSchedule = scheduleQuery.data;
  const historyEntries = historyQuery.data ?? [];

  const formFirstDay = firstDay || currentSchedule.firstDay;
  const locks = getScheduleFieldLocks(currentSchedule, today);
  const preview = computeSchedulePreview({ firstDay: formFirstDay, monthLength }, today);

  const handleReviewAndOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateScheduleChange(
      currentSchedule,
      { firstDay: formFirstDay, monthLength, reason },
      today,
    );
    setErrors(validation.errors);
    if (!validation.valid) {
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmSave = async () => {
    setConfirmOpen(false);
    setSaveAnnouncement(MESSAGES.states.saving);

    try {
      const updated = await updateMutation.mutateAsync({
        change: {
          firstDay: formFirstDay,
          monthLength,
          reason,
        },
        expectedVersion: loadedVersion ?? currentSchedule.version,
      });

      setFirstDay(updated.firstDay);
      setMonthLength(updated.monthLength);
      setLoadedVersion(updated.version);
      setReason("");
      setErrors({});
      setConflictDetected(false);
      setSaveAnnouncement(MESSAGES.states.saved);
      toast.success(MESSAGES.states.saved);
    } catch (err) {
      setSaveAnnouncement("");
      if (err instanceof ConflictError) {
        setConflictDetected(true);
        toast.error(MESSAGES.states.conflictMessage);
      } else {
        const message = err instanceof Error ? err.message : MESSAGES.states.errorDefault;
        setErrors({ form: message });
        toast.error(message);
      }
    }
  };

  const handleReloadAfterConflict = async () => {
    const res = await scheduleQuery.refetch();
    await historyQuery.refetch();
    if (res.data) {
      setFirstDay(res.data.firstDay);
      setMonthLength(res.data.monthLength);
      setLoadedVersion(res.data.version);
      setReason("");
      setErrors({});
      setConflictDetected(false);
      toast.info("Reloaded the latest schedule from the repository.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="sr-only" aria-live="polite">
        {saveAnnouncement}
      </div>

      {conflictDetected ? (
        <ConflictBanner onReload={() => void handleReloadAfterConflict()} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* 1. Schedule configuration form */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>{MESSAGES.schedule.formTitle}</CardTitle>
              <StatusPill tone="neutral">v{currentSchedule.version}</StatusPill>
            </div>
            <CardDescription>{MESSAGES.schedule.formSubtitle}</CardDescription>
          </CardHeader>

          <form onSubmit={handleReviewAndOpenConfirm} noValidate>
            <CardContent className="space-y-5">
              {/* First day field */}
              <div className="space-y-1.5">
                <Label htmlFor="schedule-first-day">{MESSAGES.schedule.firstDayLabel}</Label>
                <Input
                  id="schedule-first-day"
                  type="date"
                  value={formFirstDay}
                  disabled={locks.firstDayLocked || updateMutation.isPending}
                  aria-invalid={Boolean(errors.firstDay)}
                  aria-describedby={
                    errors.firstDay
                      ? "schedule-first-day-error schedule-first-day-help"
                      : "schedule-first-day-help"
                  }
                  onChange={(e) => {
                    setFirstDay(e.target.value);
                    setErrors((prev) => ({ ...prev, firstDay: undefined, form: undefined }));
                  }}
                />
                <p id="schedule-first-day-help" className="text-xs text-muted-foreground">
                  {MESSAGES.schedule.firstDayHelp}
                </p>
                {locks.firstDayLocked && locks.firstDayLockReason ? (
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-warn">
                    <Lock className="size-3.5 shrink-0" aria-hidden />
                    <span>{locks.firstDayLockReason}</span>
                  </p>
                ) : null}
                {errors.firstDay ? (
                  <p
                    id="schedule-first-day-error"
                    role="alert"
                    className="text-xs font-medium text-bad"
                  >
                    {errors.firstDay}
                  </p>
                ) : null}
              </div>

              {/* Month length field */}
              <div className="space-y-1.5">
                <Label id="schedule-month-length-label">{MESSAGES.schedule.monthLengthLabel}</Label>
                <div
                  role="group"
                  aria-labelledby="schedule-month-length-label"
                  aria-describedby={
                    errors.monthLength
                      ? "schedule-month-length-error schedule-month-length-help"
                      : "schedule-month-length-help"
                  }
                  className="grid grid-cols-2 gap-3"
                >
                  {([29, 30] as const).map((len) => {
                    const selected = monthLength === len;
                    return (
                      <button
                        key={len}
                        type="button"
                        disabled={locks.monthLengthLocked || updateMutation.isPending}
                        aria-pressed={selected}
                        onClick={() => {
                          setMonthLength(len);
                          setErrors((prev) => ({
                            ...prev,
                            monthLength: undefined,
                            form: undefined,
                          }));
                        }}
                        className={`flex min-h-11 items-center justify-center rounded-lg border px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${
                          selected
                            ? "border-teal bg-teal text-primary-foreground"
                            : "bg-card text-foreground hover:bg-muted"
                        }`}
                      >
                        {len === 29
                          ? MESSAGES.schedule.days29Option
                          : MESSAGES.schedule.days30Option}
                      </button>
                    );
                  })}
                </div>
                <p id="schedule-month-length-help" className="text-xs text-muted-foreground">
                  {MESSAGES.schedule.monthLengthHelp}
                </p>
                {locks.monthLengthLocked && locks.monthLengthLockReason ? (
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-warn">
                    <Lock className="size-3.5 shrink-0" aria-hidden />
                    <span>{locks.monthLengthLockReason}</span>
                  </p>
                ) : null}
                {errors.monthLength ? (
                  <p
                    id="schedule-month-length-error"
                    role="alert"
                    className="text-xs font-medium text-bad"
                  >
                    {errors.monthLength}
                  </p>
                ) : null}
              </div>

              {/* Reason field */}
              <div className="space-y-1.5">
                <Label htmlFor="schedule-reason">{MESSAGES.schedule.reasonLabel}</Label>
                <Textarea
                  id="schedule-reason"
                  placeholder={MESSAGES.schedule.reasonPlaceholder}
                  value={reason}
                  disabled={
                    (locks.firstDayLocked && locks.monthLengthLocked) || updateMutation.isPending
                  }
                  aria-invalid={Boolean(errors.reason)}
                  aria-describedby={
                    errors.reason
                      ? "schedule-reason-error schedule-reason-help"
                      : "schedule-reason-help"
                  }
                  onChange={(e) => {
                    setReason(e.target.value);
                    setErrors((prev) => ({ ...prev, reason: undefined, form: undefined }));
                  }}
                />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span id="schedule-reason-help">{MESSAGES.schedule.reasonHelp}</span>
                  <span>{reason.trim().length}/200</span>
                </div>
                {errors.reason ? (
                  <p
                    id="schedule-reason-error"
                    role="alert"
                    className="text-xs font-medium text-bad"
                  >
                    {errors.reason}
                  </p>
                ) : null}
              </div>

              {errors.form ? (
                <p
                  role="alert"
                  className="rounded-lg border border-bad/40 bg-bad-soft px-3 py-2 text-xs font-medium text-bad"
                >
                  {errors.form}
                </p>
              ) : null}

              <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
                {MESSAGES.schedule.calendarAssumptionNote}
              </p>
            </CardContent>

            <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <div className="text-xs text-muted-foreground">
                {updateMutation.isPending ? (
                  <span className="font-medium text-teal">{MESSAGES.states.saving}</span>
                ) : saveAnnouncement === MESSAGES.states.saved ? (
                  <span className="inline-flex items-center gap-1 font-medium text-good">
                    <CheckCircle2 className="size-3.5" aria-hidden />
                    {MESSAGES.states.saved}
                  </span>
                ) : (
                  <span>Last updated by {currentSchedule.updatedByName}</span>
                )}
              </div>

              <Button
                type="submit"
                disabled={
                  (locks.firstDayLocked && locks.monthLengthLocked) || updateMutation.isPending
                }
              >
                {updateMutation.isPending ? MESSAGES.states.saving : MESSAGES.schedule.saveButton}
              </Button>
            </CardFooter>
          </form>
        </Card>

        {/* 2. Live Preview card ("What the app will show today") */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Sparkles className="size-5 text-teal" aria-hidden />
              <CardTitle>{MESSAGES.schedule.previewTitle}</CardTitle>
            </div>
            <CardDescription>
              {MESSAGES.schedule.previewSubtitle} (Today: {today})
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border bg-muted/40 p-4">
                <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {MESSAGES.schedule.previewStateLabel}
                </p>
                <p className="mt-1.5 font-display text-2xl">{preview.statusText}</p>
                <div className="mt-2 flex items-center gap-2">
                  <StatusPill
                    tone={
                      preview.state === "running"
                        ? "good"
                        : preview.state === "before"
                          ? "warn"
                          : "neutral"
                    }
                  >
                    State: {preview.state}
                  </StatusPill>
                  <span className="text-xs text-muted-foreground">Day #{preview.dayNumber}</span>
                </div>
              </div>

              <div className="rounded-xl border bg-muted/40 p-4">
                <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {MESSAGES.schedule.previewPartLabel}
                </p>
                <p className="mt-1.5 font-display text-2xl capitalize">
                  {preview.currentPart ?? "—"}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {preview.currentPart
                    ? `Active on Day ${preview.dayNumber}`
                    : MESSAGES.overview.kpiCurrentPartNone}
                </p>
              </div>
            </div>

            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {MESSAGES.schedule.previewDay29Label}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium">
                  {preview.day29TwoPortions
                    ? MESSAGES.schedule.previewDay29TwoPortions
                    : MESSAGES.schedule.previewDay29SinglePortion}
                </span>
                <StatusPill tone={preview.day29TwoPortions ? "warn" : "neutral"}>
                  {preview.day29TwoPortions ? "2 portions on Day 29" : "1 portion per day"}
                </StatusPill>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Moon className="size-4 text-teal" aria-hidden />
                <h3 className="font-display text-base font-medium">
                  {MESSAGES.schedule.previewOddNightsTitle}
                </h3>
              </div>
              <p className="text-xs text-muted-foreground">
                {MESSAGES.schedule.previewOddNightsHelp}
              </p>

              <div className="grid gap-2 sm:grid-cols-2">
                {preview.oddNights.map((item) => (
                  <div
                    key={item.night}
                    className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-foreground">
                      {MESSAGES.schedule.nightLabelPrefix} {item.night}
                    </span>
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Calendar className="size-3" aria-hidden />
                      {MESSAGES.schedule.eveningBeginsPrefix} {item.eveningDate}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 3. Schedule Change History Table */}
      <Card>
        <CardHeader>
          <CardTitle>{MESSAGES.schedule.historyTitle}</CardTitle>
          <CardDescription>{MESSAGES.schedule.historySubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          {historyEntries.length === 0 ? (
            <EmptyStateCard body={MESSAGES.schedule.historyEmpty} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{MESSAGES.schedule.historyColWho}</TableHead>
                  <TableHead>{MESSAGES.schedule.historyColWhen}</TableHead>
                  <TableHead>{MESSAGES.schedule.historyColFrom}</TableHead>
                  <TableHead>{MESSAGES.schedule.historyColTo}</TableHead>
                  <TableHead>{MESSAGES.schedule.historyColReason}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historyEntries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-medium">{entry.byName}</TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {entry.at.slice(0, 16).replace("T", " ")} UTC
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {entry.from.firstDay} ({entry.from.monthLength}d)
                    </TableCell>
                    <TableCell className="tabular-nums font-medium">
                      {entry.to.firstDay} ({entry.to.monthLength}d)
                    </TableCell>
                    <TableCell>{entry.reason}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* 4. Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{MESSAGES.schedule.confirmDialogTitle}</DialogTitle>
            <DialogDescription className="font-medium text-warn">
              {MESSAGES.schedule.confirmDialogWarning}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/40 p-3">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase">
                  {MESSAGES.schedule.oldValueLabel}
                </p>
                <p className="mt-1 font-medium">
                  {currentSchedule.firstDay} · {currentSchedule.monthLength} days
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-teal uppercase">
                  {MESSAGES.schedule.newValueLabel}
                </p>
                <p className="mt-1 font-semibold">
                  {formFirstDay} · {monthLength} days
                </p>
              </div>
            </div>

            <div className="rounded-lg border p-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase">
                {MESSAGES.schedule.historyColReason}
              </p>
              <p className="mt-1">{reason.trim()}</p>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)}>
              {MESSAGES.states.cancel}
            </Button>
            <Button type="button" onClick={() => void handleConfirmSave()}>
              {MESSAGES.schedule.confirmSaveButton}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
