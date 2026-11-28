import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Lock } from "lucide-react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  StatusPill,
  Switch,
  toast,
} from "@/ui";
import { ConflictError, type FlagValues } from "../../contracts";
import { MESSAGES } from "../../messages";
import { useDemoClockRepository } from "../../providers/extensionProviders";
import {
  useDemoClockQuery,
  useFlagsQuery,
  useUpdateDemoClockMutation,
  useUpdateFlagsMutation,
} from "../../providers/hooks";
import { ConflictBanner, ErrorStateCard, PageSkeleton } from "../StateViews";

type FlagKey = keyof FlagValues;
type SavingTarget = FlagKey | "demoClockEnabled";

const FLAG_ORDER: readonly FlagKey[] = [
  "moduleEnabled",
  "khatmEnabled",
  "timesEnabled",
  "partsEnabled",
];

export function FeatureFlagsPage() {
  const flagsQuery = useFlagsQuery();
  const updateMutation = useUpdateFlagsMutation();
  const demoClockRepo = useDemoClockRepository();
  const demoClockQuery = useDemoClockQuery();
  const updateDemoClockMutation = useUpdateDemoClockMutation();

  const [optimisticValues, setOptimisticValues] = useState<FlagValues | null>(null);
  const [optimisticDemoClock, setOptimisticDemoClock] = useState<boolean | null>(null);
  const [loadedVersion, setLoadedVersion] = useState<number | null>(null);
  const [savingTarget, setSavingTarget] = useState<SavingTarget | null>(null);
  const [confirmMasterOffOpen, setConfirmMasterOffOpen] = useState(false);
  const [confirmLiveModeOpen, setConfirmLiveModeOpen] = useState(false);
  const [conflictDetected, setConflictDetected] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (flagsQuery.data && loadedVersion === null) {
      setOptimisticValues({
        moduleEnabled: flagsQuery.data.moduleEnabled,
        khatmEnabled: flagsQuery.data.khatmEnabled,
        timesEnabled: flagsQuery.data.timesEnabled,
        partsEnabled: flagsQuery.data.partsEnabled,
      });
      setLoadedVersion(flagsQuery.data.version);
    }
  }, [flagsQuery.data, loadedVersion]);

  useEffect(() => {
    if (demoClockQuery.data && optimisticDemoClock === null) {
      setOptimisticDemoClock(demoClockQuery.data.demoClockEnabled);
    }
  }, [demoClockQuery.data, optimisticDemoClock]);

  if (flagsQuery.isLoading || (demoClockRepo !== null && demoClockQuery.isLoading)) {
    return <PageSkeleton />;
  }

  if (flagsQuery.error || !flagsQuery.data) {
    return (
      <ErrorStateCard
        message={
          flagsQuery.error instanceof Error
            ? flagsQuery.error.message
            : MESSAGES.states.errorDefault
        }
        onRetry={() => {
          void flagsQuery.refetch();
          if (demoClockRepo !== null) {
            void demoClockQuery.refetch();
          }
        }}
      />
    );
  }

  const serverFlags = flagsQuery.data;
  const serverDemoClock = demoClockQuery.data ?? null;
  const effectiveVersion = loadedVersion ?? serverDemoClock?.version ?? serverFlags.version;
  const currentValues: FlagValues = optimisticValues ?? {
    moduleEnabled: serverFlags.moduleEnabled,
    khatmEnabled: serverFlags.khatmEnabled,
    timesEnabled: serverFlags.timesEnabled,
    partsEnabled: serverFlags.partsEnabled,
  };
  const currentDemoClock = optimisticDemoClock ?? serverDemoClock?.demoClockEnabled ?? true;

  const applyFlagUpdate = async (key: FlagKey, nextChecked: boolean) => {
    const previousValues: FlagValues = { ...currentValues };
    const nextValues: FlagValues = {
      ...currentValues,
      [key]: nextChecked,
    };

    // Optimistic update: move the switch immediately and show Saving
    setOptimisticValues(nextValues);
    setSavingTarget(key);
    setErrorBanner(null);
    setAnnouncement(MESSAGES.states.saving);

    try {
      const updated = await updateMutation.mutateAsync({
        values: nextValues,
        expectedVersion: effectiveVersion,
      });

      setOptimisticValues({
        moduleEnabled: updated.moduleEnabled,
        khatmEnabled: updated.khatmEnabled,
        timesEnabled: updated.timesEnabled,
        partsEnabled: updated.partsEnabled,
      });
      setLoadedVersion(updated.version);
      setConflictDetected(false);
      setAnnouncement(MESSAGES.states.saved);
      toast.success(MESSAGES.states.saved);
    } catch (err) {
      // Roll back to previous values on failure or conflict
      setOptimisticValues(previousValues);
      setAnnouncement("");

      if (err instanceof ConflictError) {
        setConflictDetected(true);
        toast.error(MESSAGES.states.conflictMessage);
      } else {
        const msg = err instanceof Error ? err.message : MESSAGES.states.errorDefault;
        setErrorBanner(msg);
        toast.error(msg);
      }
    } finally {
      setSavingTarget(null);
    }
  };

  const applyDemoClockUpdate = async (nextEnabled: boolean) => {
    const previousDemoClock = currentDemoClock;

    setOptimisticDemoClock(nextEnabled);
    setSavingTarget("demoClockEnabled");
    setErrorBanner(null);
    setAnnouncement(MESSAGES.states.saving);

    try {
      const updated = await updateDemoClockMutation.mutateAsync({
        demoClockEnabled: nextEnabled,
        expectedVersion: effectiveVersion,
      });

      setOptimisticDemoClock(updated.demoClockEnabled);
      setLoadedVersion(updated.version);
      setConflictDetected(false);
      setAnnouncement(MESSAGES.states.saved);
      toast.success(MESSAGES.states.saved);
    } catch (err) {
      setOptimisticDemoClock(previousDemoClock);
      setAnnouncement("");

      if (err instanceof ConflictError) {
        setConflictDetected(true);
        toast.error(MESSAGES.states.conflictMessage);
      } else {
        const msg = err instanceof Error ? err.message : MESSAGES.states.errorDefault;
        setErrorBanner(msg);
        toast.error(msg);
      }
    } finally {
      setSavingTarget(null);
    }
  };

  const handleToggleSwitch = (key: FlagKey, nextChecked: boolean) => {
    if (key === "moduleEnabled" && !nextChecked) {
      setConfirmMasterOffOpen(true);
      return;
    }
    void applyFlagUpdate(key, nextChecked);
  };

  const handleToggleDemoClock = (nextChecked: boolean) => {
    if (!nextChecked) {
      setConfirmLiveModeOpen(true);
      return;
    }
    void applyDemoClockUpdate(true);
  };

  const handleReloadAfterConflict = async () => {
    const [flagsRes, demoClockRes] = await Promise.all([
      flagsQuery.refetch(),
      demoClockRepo !== null ? demoClockQuery.refetch() : Promise.resolve(null),
    ]);
    if (flagsRes.data) {
      setOptimisticValues({
        moduleEnabled: flagsRes.data.moduleEnabled,
        khatmEnabled: flagsRes.data.khatmEnabled,
        timesEnabled: flagsRes.data.timesEnabled,
        partsEnabled: flagsRes.data.partsEnabled,
      });
      setLoadedVersion(demoClockRes?.data?.version ?? flagsRes.data.version);
      if (demoClockRes?.data) {
        setOptimisticDemoClock(demoClockRes.data.demoClockEnabled);
      }
      setConflictDetected(false);
      setErrorBanner(null);
      toast.info("Reloaded the latest feature flags.");
    }
  };

  const isDemoClockDisabledByMaster = !currentValues.moduleEnabled;
  const isSavingDemoClock = savingTarget === "demoClockEnabled";

  return (
    <div className="space-y-6">
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>

      {conflictDetected ? (
        <ConflictBanner onReload={() => void handleReloadAfterConflict()} />
      ) : null}

      {errorBanner ? (
        <Alert tone="bad" role="alert">
          <AlertTriangle aria-hidden />
          <div>
            <p className="font-semibold">{MESSAGES.states.errorTitle}</p>
            <p>{errorBanner}</p>
          </div>
        </Alert>
      ) : null}

      {!currentValues.moduleEnabled ? (
        <Alert tone="warn" role="status">
          <Lock aria-hidden />
          <p>{MESSAGES.flags.masterDisabledBanner}</p>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>{MESSAGES.flags.cardTitle}</CardTitle>
            <StatusPill tone="neutral">v{effectiveVersion}</StatusPill>
          </div>
          <CardDescription>{MESSAGES.flags.cardSubtitle}</CardDescription>
        </CardHeader>

        <CardContent className="divide-y">
          {FLAG_ORDER.map((key) => {
            const meta = MESSAGES.flags.items[key];
            const isMaster = key === "moduleEnabled";
            const checked = currentValues[key];
            const isDisabledByMaster = !isMaster && !currentValues.moduleEnabled;
            const isSavingThis = savingTarget === key;
            const switchId = `flag-switch-${key}`;

            return (
              <div
                key={key}
                className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-1 last:pb-1"
              >
                <div className="max-w-2xl space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Label htmlFor={switchId} className="text-base font-medium">
                      {meta.name}
                    </Label>
                    {isSavingThis ? (
                      <StatusPill tone="warn">{MESSAGES.states.saving}</StatusPill>
                    ) : isDisabledByMaster ? (
                      <StatusPill tone="neutral">{MESSAGES.flags.stateDisabledByMaster}</StatusPill>
                    ) : checked ? (
                      <StatusPill tone="good">{MESSAGES.flags.stateOn}</StatusPill>
                    ) : (
                      <StatusPill tone="bad">{MESSAGES.flags.stateOff}</StatusPill>
                    )}
                  </div>

                  <p className="text-sm text-muted-foreground">{meta.description}</p>

                  <p className="text-xs text-muted-foreground">
                    {MESSAGES.flags.changedByPrefix} {serverFlags.updatedByName} ·{" "}
                    {serverFlags.updatedAt.slice(0, 16).replace("T", " ")} UTC
                  </p>

                  {isDisabledByMaster ? (
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-warn">
                      <Lock className="size-3.5 shrink-0" aria-hidden />
                      <span>Disabled because the master Ramadan module is turned off.</span>
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center gap-3">
                  {!isSavingThis && announcement === MESSAGES.states.saved ? (
                    <span className="sr-only">
                      <CheckCircle2 className="size-3.5" aria-hidden />
                      {MESSAGES.states.saved}
                    </span>
                  ) : null}
                  <Switch
                    id={switchId}
                    checked={checked}
                    disabled={isDisabledByMaster || savingTarget !== null}
                    aria-label={meta.name}
                    onCheckedChange={(next) => handleToggleSwitch(key, next)}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {demoClockRepo !== null && serverDemoClock !== null ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="size-5 text-teal" aria-hidden />
                <CardTitle>{MESSAGES.flags.demoClock.cardTitle}</CardTitle>
              </div>
              {isSavingDemoClock ? (
                <StatusPill tone="warn">{MESSAGES.states.saving}</StatusPill>
              ) : isDemoClockDisabledByMaster ? (
                <StatusPill tone="neutral">{MESSAGES.flags.stateDisabledByMaster}</StatusPill>
              ) : currentDemoClock ? (
                <StatusPill tone="warn">{MESSAGES.flags.demoClock.modeDemo}</StatusPill>
              ) : (
                <StatusPill tone="good">{MESSAGES.flags.demoClock.modeLive}</StatusPill>
              )}
            </div>
            <CardDescription>{MESSAGES.flags.demoClock.cardSubtitle}</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-2xl space-y-1">
                <Label htmlFor="flag-switch-demoClockEnabled" className="text-base font-medium">
                  {MESSAGES.flags.demoClock.switchName}
                </Label>
                <p className="text-sm text-muted-foreground">
                  {MESSAGES.flags.demoClock.description}
                </p>
                <p className="text-xs text-muted-foreground">
                  {MESSAGES.flags.changedByPrefix} {serverDemoClock.updatedByName} ·{" "}
                  {serverDemoClock.updatedAt.slice(0, 16).replace("T", " ")} UTC
                </p>
                {isDemoClockDisabledByMaster ? (
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-warn">
                    <Lock className="size-3.5 shrink-0" aria-hidden />
                    <span>Disabled because the master Ramadan module is turned off.</span>
                  </p>
                ) : null}
              </div>

              <Switch
                id="flag-switch-demoClockEnabled"
                checked={currentDemoClock}
                disabled={isDemoClockDisabledByMaster || savingTarget !== null}
                aria-label={MESSAGES.flags.demoClock.switchName}
                onCheckedChange={handleToggleDemoClock}
              />
            </div>

            <div className="rounded-lg border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">
                {MESSAGES.flags.demoClock.liveEffectsTitle}
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                {MESSAGES.flags.demoClock.liveEffects.map((effect) => (
                  <li key={effect}>{effect}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Master switch off confirmation dialog */}
      <Dialog open={confirmMasterOffOpen} onOpenChange={setConfirmMasterOffOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{MESSAGES.flags.confirmMasterOffTitle}</DialogTitle>
            <DialogDescription className="text-foreground">
              {MESSAGES.flags.confirmMasterOffBody}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmMasterOffOpen(false)}>
              {MESSAGES.states.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setConfirmMasterOffOpen(false);
                void applyFlagUpdate("moduleEnabled", false);
              }}
            >
              {MESSAGES.flags.confirmMasterOffButton}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Live Mode switch confirmation dialog */}
      <Dialog open={confirmLiveModeOpen} onOpenChange={setConfirmLiveModeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{MESSAGES.flags.demoClock.confirmLiveModeTitle}</DialogTitle>
            <DialogDescription className="text-foreground">
              {MESSAGES.flags.demoClock.confirmLiveModeBody}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmLiveModeOpen(false)}>
              {MESSAGES.states.cancel}
            </Button>
            <Button
              type="button"
              onClick={() => {
                setConfirmLiveModeOpen(false);
                void applyDemoClockUpdate(false);
              }}
            >
              {MESSAGES.flags.demoClock.confirmLiveModeButton}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
