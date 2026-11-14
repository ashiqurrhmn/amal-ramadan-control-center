import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Lock } from "lucide-react";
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
import { useFlagsQuery, useUpdateFlagsMutation } from "../../providers/hooks";
import { ConflictBanner, ErrorStateCard, PageSkeleton } from "../StateViews";

type FlagKey = keyof FlagValues;

const FLAG_ORDER: readonly FlagKey[] = [
  "moduleEnabled",
  "khatmEnabled",
  "timesEnabled",
  "partsEnabled",
];

export function FeatureFlagsPage() {
  const flagsQuery = useFlagsQuery();
  const updateMutation = useUpdateFlagsMutation();

  const [optimisticValues, setOptimisticValues] = useState<FlagValues | null>(null);
  const [loadedVersion, setLoadedVersion] = useState<number | null>(null);
  const [savingKey, setSavingKey] = useState<FlagKey | null>(null);
  const [confirmMasterOffOpen, setConfirmMasterOffOpen] = useState(false);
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

  if (flagsQuery.isLoading) {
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
        onRetry={() => void flagsQuery.refetch()}
      />
    );
  }

  const serverFlags = flagsQuery.data;
  const currentValues: FlagValues = optimisticValues ?? {
    moduleEnabled: serverFlags.moduleEnabled,
    khatmEnabled: serverFlags.khatmEnabled,
    timesEnabled: serverFlags.timesEnabled,
    partsEnabled: serverFlags.partsEnabled,
  };

  const applyFlagUpdate = async (key: FlagKey, nextChecked: boolean) => {
    const previousValues: FlagValues = { ...currentValues };
    const nextValues: FlagValues = {
      ...currentValues,
      [key]: nextChecked,
    };

    // Optimistic update: move the switch immediately and show Saving
    setOptimisticValues(nextValues);
    setSavingKey(key);
    setErrorBanner(null);
    setAnnouncement(MESSAGES.states.saving);

    try {
      const updated = await updateMutation.mutateAsync({
        values: nextValues,
        expectedVersion: loadedVersion ?? serverFlags.version,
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
      setSavingKey(null);
    }
  };

  const handleToggleSwitch = (key: FlagKey, nextChecked: boolean) => {
    if (key === "moduleEnabled" && !nextChecked) {
      setConfirmMasterOffOpen(true);
      return;
    }
    void applyFlagUpdate(key, nextChecked);
  };

  const handleReloadAfterConflict = async () => {
    const res = await flagsQuery.refetch();
    if (res.data) {
      setOptimisticValues({
        moduleEnabled: res.data.moduleEnabled,
        khatmEnabled: res.data.khatmEnabled,
        timesEnabled: res.data.timesEnabled,
        partsEnabled: res.data.partsEnabled,
      });
      setLoadedVersion(res.data.version);
      setConflictDetected(false);
      setErrorBanner(null);
      toast.info("Reloaded the latest feature flags.");
    }
  };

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
            <StatusPill tone="neutral">v{loadedVersion ?? serverFlags.version}</StatusPill>
          </div>
          <CardDescription>{MESSAGES.flags.cardSubtitle}</CardDescription>
        </CardHeader>

        <CardContent className="divide-y">
          {FLAG_ORDER.map((key) => {
            const meta = MESSAGES.flags.items[key];
            const isMaster = key === "moduleEnabled";
            const checked = currentValues[key];
            const isDisabledByMaster = !isMaster && !currentValues.moduleEnabled;
            const isSavingThis = savingKey === key;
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
                    disabled={isDisabledByMaster || savingKey !== null}
                    aria-label={meta.name}
                    onCheckedChange={(next) => handleToggleSwitch(key, next)}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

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
    </div>
  );
}
