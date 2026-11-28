import { useState } from "react";
import { AlertTriangle, BookMarked, CheckCircle2, Pencil, RefreshCw } from "lucide-react";
import {
  Alert,
  Badge,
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
  Input,
  Label,
  StatusPill,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@/ui";
import type {
  MushafCatalogEntry,
  MushafCategory,
  MushafPublicationStatus,
  MushafRenderEngine,
} from "../../extensionContracts";
import {
  CANONICAL_MUSHAF_ENTRIES,
  MUSHAF_CATEGORIES,
  MUSHAF_PUBLICATION_STATUSES,
  MUSHAF_RENDER_ENGINES,
  REQUIRES_IMPORTANT_NOTE_IDS,
  evaluateMushafCatalogReadiness,
  sortMushafEntries,
  validateMushafEntry,
} from "../../logic/mushafCatalogLogic";
import { MESSAGES } from "../../messages";
import { useMushafCatalogRepository } from "../../providers/extensionProviders";
import {
  useMushafCatalogQuery,
  useSaveMushafMutation,
  useSyncCanonicalMushafsMutation,
} from "../../providers/hooks";
import { ErrorStateCard, PageSkeleton } from "../StateViews";

function statusTone(status: MushafPublicationStatus): "good" | "warn" | "bad" | "neutral" {
  if (status === "published") return "good";
  if (status === "deprecated" || status === "withdrawn") return "bad";
  if (status === "draft") return "neutral";
  return "warn";
}

function renderEngineLabel(engine: MushafRenderEngine): string {
  return engine === "svg_vector"
    ? MESSAGES.mushafCatalog.engineSvgVector
    : MESSAGES.mushafCatalog.engineCalligraphicCanvas;
}

export function MushafCatalogPage() {
  const repo = useMushafCatalogRepository();
  const catalogQuery = useMushafCatalogQuery();
  const saveMutation = useSaveMushafMutation();
  const syncMutation = useSyncCanonicalMushafsMutation();

  const [editingEntry, setEditingEntry] = useState<MushafCatalogEntry | null>(null);
  const [modesInput, setModesInput] = useState("svgPage");
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [confirmSyncOpen, setConfirmSyncOpen] = useState(false);

  if (!repo) {
    return (
      <Alert tone="warn" role="status">
        <AlertTriangle aria-hidden />
        <p>{MESSAGES.mushafCatalog.providerMissing}</p>
      </Alert>
    );
  }

  if (catalogQuery.isLoading) {
    return <PageSkeleton />;
  }

  if (catalogQuery.error || !catalogQuery.data) {
    return (
      <ErrorStateCard
        message={
          catalogQuery.error instanceof Error
            ? catalogQuery.error.message
            : MESSAGES.states.errorDefault
        }
        onRetry={() => void catalogQuery.refetch()}
      />
    );
  }

  const entries = sortMushafEntries(catalogQuery.data);
  const readiness = evaluateMushafCatalogReadiness(entries);
  const vectorCount = entries.filter((entry) => entry.renderEngine === "svg_vector").length;
  const calligraphicCount = entries.filter(
    (entry) => entry.renderEngine === "calligraphic_canvas",
  ).length;

  const openEditor = (entry: MushafCatalogEntry) => {
    setEditingEntry({ ...entry, supportedReadingModes: [...entry.supportedReadingModes] });
    setModesInput(entry.supportedReadingModes.join(", "));
    setFormErrors([]);
  };

  const handleSave = async () => {
    if (!editingEntry) return;
    const parsedModes = modesInput
      .split(",")
      .map((mode) => mode.trim())
      .filter((mode) => mode.length > 0);
    const candidate: MushafCatalogEntry = {
      ...editingEntry,
      supportedReadingModes: parsedModes,
    };

    const errors = validateMushafEntry(candidate);
    if (errors.length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors([]);
    try {
      await saveMutation.mutateAsync(candidate);
      setEditingEntry(null);
      toast.success(MESSAGES.mushafCatalog.savedToast);
    } catch (err) {
      const msg = err instanceof Error ? err.message : MESSAGES.states.errorDefault;
      setFormErrors([msg]);
      toast.error(msg);
    }
  };

  const handleSyncCanonical = async () => {
    setConfirmSyncOpen(false);
    try {
      await syncMutation.mutateAsync(CANONICAL_MUSHAF_ENTRIES);
      toast.success(MESSAGES.mushafCatalog.syncedToast);
    } catch (err) {
      const msg = err instanceof Error ? err.message : MESSAGES.states.errorDefault;
      toast.error(msg);
    }
  };

  const requiresNote = editingEntry
    ? REQUIRES_IMPORTANT_NOTE_IDS.has(editingEntry.mushafId)
    : false;

  return (
    <div className="space-y-6">
      {/* APK Firestore Catalog Readiness Banner */}
      <Alert
        tone={readiness.isApkReady && readiness.warnings.length === 0 ? "good" : "warn"}
        role="status"
      >
        {readiness.isApkReady && readiness.warnings.length === 0 ? (
          <CheckCircle2 aria-hidden />
        ) : (
          <AlertTriangle aria-hidden />
        )}
        <div className="space-y-1">
          <p className="font-semibold">
            {readiness.isApkReady
              ? MESSAGES.mushafCatalog.readinessReadyTitle
              : MESSAGES.mushafCatalog.readinessIncompleteTitle}{" "}
            ({readiness.publishedCanonicalIds.length} of {readiness.totalCanonical} published)
          </p>
          <p className="text-sm">
            {readiness.isApkReady
              ? MESSAGES.mushafCatalog.readinessReadyBody
              : MESSAGES.mushafCatalog.readinessIncompleteBody}
          </p>
          {readiness.missingCanonicalIds.length > 0 ? (
            <p className="text-xs">
              Missing canonical IDs: {readiness.missingCanonicalIds.join(", ")}
            </p>
          ) : null}
          {readiness.unpublishedCanonicalIds.length > 0 ? (
            <p className="text-xs">
              Unpublished canonical IDs: {readiness.unpublishedCanonicalIds.join(", ")}
            </p>
          ) : null}
          {readiness.nonCanonicalIds.length > 0 ? (
            <p className="text-xs">
              Legacy or non-canonical IDs found: {readiness.nonCanonicalIds.join(", ")}
            </p>
          ) : null}
          {readiness.warnings.length > 0 ? (
            <ul className="list-disc pl-4 text-xs">
              {readiness.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </Alert>

      {/* Catalog Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <BookMarked className="size-5 text-teal" aria-hidden />
                <CardTitle>{MESSAGES.mushafCatalog.cardTitle}</CardTitle>
                <StatusPill tone={readiness.isApkReady ? "good" : "warn"}>
                  {readiness.publishedCanonicalIds.length} / {readiness.totalCanonical} published
                </StatusPill>
              </div>
              <CardDescription>{MESSAGES.mushafCatalog.cardSubtitle}</CardDescription>
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={syncMutation.isPending}
              onClick={() => setConfirmSyncOpen(true)}
              className="min-h-11 gap-2"
            >
              <RefreshCw className="size-4" aria-hidden />
              <span>
                {syncMutation.isPending
                  ? MESSAGES.states.saving
                  : MESSAGES.mushafCatalog.syncButton}
              </span>
            </Button>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Badge tone="teal">SVG Vector: {vectorCount}</Badge>
            <Badge tone="neutral">Calligraphic Canvas: {calligraphicCount}</Badge>
            <Badge tone="good">Unified Mode: svgPage</Badge>
            {readiness.nonCanonicalIds.length > 0 ? (
              <Badge tone="warn">Legacy / Extra: {readiness.nonCanonicalIds.length}</Badge>
            ) : null}
          </div>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{MESSAGES.mushafCatalog.colEdition}</TableHead>
                  <TableHead>{MESSAGES.mushafCatalog.colScriptRiwayah}</TableHead>
                  <TableHead>{MESSAGES.mushafCatalog.colPages}</TableHead>
                  <TableHead>{MESSAGES.mushafCatalog.colEngineFont}</TableHead>
                  <TableHead>{MESSAGES.mushafCatalog.colStatus}</TableHead>
                  <TableHead className="text-right">{MESSAGES.mushafCatalog.colActions}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry) => (
                  <TableRow key={entry.mushafId}>
                    <TableCell>
                      <div className="space-y-0.5">
                        <p className="font-medium">{entry.displayName}</p>
                        <p className="font-mono text-xs text-muted-foreground">{entry.mushafId}</p>
                        {entry.importantNote ? (
                          <p className="text-xs text-warn">
                            {MESSAGES.mushafCatalog.hasImportantNoteLabel}
                          </p>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <p>{entry.scriptId}</p>
                        <p className="text-xs text-muted-foreground">riwayah: {entry.riwayahId}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <p className="font-medium">{entry.pageCount} pages</p>
                        <p className="text-xs text-muted-foreground">{entry.lineCount} lines</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-0.5 text-sm">
                        <p className="font-medium">{renderEngineLabel(entry.renderEngine)}</p>
                        <p className="text-xs text-muted-foreground">{entry.primaryFontFamily}</p>
                        {entry.svgEditionSlug ? (
                          <p className="font-mono text-xs text-muted-foreground">
                            slug: {entry.svgEditionSlug}
                          </p>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusPill tone={statusTone(entry.status)}>{entry.status}</StatusPill>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Edit ${entry.displayName}`}
                        onClick={() => openEditor(entry)}
                        className="min-h-11 gap-1.5"
                      >
                        <Pencil className="size-3.5" aria-hidden />
                        <span>{MESSAGES.mushafCatalog.editButton}</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Mushaf Editor Dialog */}
      <Dialog
        open={editingEntry !== null}
        onOpenChange={(open) => {
          if (!open) setEditingEntry(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {MESSAGES.mushafCatalog.editorTitle}: {editingEntry?.displayName}
            </DialogTitle>
            <DialogDescription>
              Document ID: <span className="font-mono">{editingEntry?.mushafId}</span>
            </DialogDescription>
          </DialogHeader>

          {editingEntry ? (
            <div className="space-y-4">
              {formErrors.length > 0 ? (
                <Alert tone="bad" role="alert">
                  <AlertTriangle aria-hidden />
                  <ul className="list-disc pl-4 text-sm">
                    {formErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </Alert>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-display-name">Display name</Label>
                  <Input
                    id="mushaf-display-name"
                    value={editingEntry.displayName}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, displayName: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-status">Publication status</Label>
                  <select
                    id="mushaf-status"
                    value={editingEntry.status}
                    onChange={(e) =>
                      setEditingEntry({
                        ...editingEntry,
                        status: e.target.value as MushafPublicationStatus,
                      })
                    }
                    className="min-h-11 w-full rounded-lg border bg-background px-3 text-sm"
                  >
                    {MUSHAF_PUBLICATION_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-render-engine">Render engine</Label>
                  <select
                    id="mushaf-render-engine"
                    value={editingEntry.renderEngine}
                    onChange={(e) =>
                      setEditingEntry({
                        ...editingEntry,
                        renderEngine: e.target.value as MushafRenderEngine,
                      })
                    }
                    className="min-h-11 w-full rounded-lg border bg-background px-3 text-sm"
                  >
                    {MUSHAF_RENDER_ENGINES.map((engine) => (
                      <option key={engine} value={engine}>
                        {engine} ({renderEngineLabel(engine)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-primary-font">Primary font family</Label>
                  <Input
                    id="mushaf-primary-font"
                    value={editingEntry.primaryFontFamily}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, primaryFontFamily: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-svg-slug">SVG edition slug (svg_vector only)</Label>
                  <Input
                    id="mushaf-svg-slug"
                    placeholder="e.g. hafs/kfqc or batoulapps-1405"
                    value={editingEntry.svgEditionSlug ?? ""}
                    onChange={(e) =>
                      setEditingEntry({
                        ...editingEntry,
                        svgEditionSlug: e.target.value.trim() ? e.target.value : null,
                      })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-reading-modes">Supported reading modes</Label>
                  <Input
                    id="mushaf-reading-modes"
                    value={modesInput}
                    onChange={(e) => setModesInput(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-script-id">Script ID</Label>
                  <Input
                    id="mushaf-script-id"
                    value={editingEntry.scriptId}
                    onChange={(e) => setEditingEntry({ ...editingEntry, scriptId: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-riwayah-id">Riwayah ID</Label>
                  <Input
                    id="mushaf-riwayah-id"
                    value={editingEntry.riwayahId}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, riwayahId: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-page-count">Page count</Label>
                  <Input
                    id="mushaf-page-count"
                    type="number"
                    min={1}
                    max={2000}
                    value={editingEntry.pageCount}
                    onChange={(e) =>
                      setEditingEntry({
                        ...editingEntry,
                        pageCount: Number.parseInt(e.target.value, 10) || 0,
                      })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-line-count">Line count</Label>
                  <Input
                    id="mushaf-line-count"
                    type="number"
                    min={1}
                    max={50}
                    value={editingEntry.lineCount}
                    onChange={(e) =>
                      setEditingEntry({
                        ...editingEntry,
                        lineCount: Number.parseInt(e.target.value, 10) || 0,
                      })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-publisher">Publisher</Label>
                  <Input
                    id="mushaf-publisher"
                    value={editingEntry.publisher}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, publisher: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-edition">Edition</Label>
                  <Input
                    id="mushaf-edition"
                    value={editingEntry.edition}
                    onChange={(e) => setEditingEntry({ ...editingEntry, edition: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-printing-style">Printing style</Label>
                  <Input
                    id="mushaf-printing-style"
                    value={editingEntry.printingStyle}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, printingStyle: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-category">Category</Label>
                  <select
                    id="mushaf-category"
                    value={editingEntry.category}
                    onChange={(e) =>
                      setEditingEntry({
                        ...editingEntry,
                        category: e.target.value as MushafCategory,
                      })
                    }
                    className="min-h-11 w-full rounded-lg border bg-background px-3 text-sm"
                  >
                    {MUSHAF_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mushaf-release-id">Current release ID</Label>
                  <Input
                    id="mushaf-release-id"
                    value={editingEntry.currentReleaseId}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, currentReleaseId: e.target.value })
                    }
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <Label htmlFor="mushaf-separate-basmala">Has separate Basmala</Label>
                  <Switch
                    id="mushaf-separate-basmala"
                    checked={editingEntry.hasSeparateBasmala}
                    onCheckedChange={(checked) =>
                      setEditingEntry({ ...editingEntry, hasSeparateBasmala: checked })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mushaf-description">Description</Label>
                <Textarea
                  id="mushaf-description"
                  rows={2}
                  value={editingEntry.description}
                  onChange={(e) =>
                    setEditingEntry({ ...editingEntry, description: e.target.value })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mushaf-important-note">
                  Important note {requiresNote ? "(required for this riwayah)" : "(optional)"}
                </Label>
                <Textarea
                  id="mushaf-important-note"
                  rows={3}
                  value={editingEntry.importantNote ?? ""}
                  onChange={(e) =>
                    setEditingEntry({
                      ...editingEntry,
                      importantNote: e.target.value.trim() ? e.target.value : null,
                    })
                  }
                />
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditingEntry(null)}>
              {MESSAGES.states.cancel}
            </Button>
            <Button
              type="button"
              disabled={saveMutation.isPending}
              onClick={() => void handleSave()}
            >
              {saveMutation.isPending ? MESSAGES.states.saving : MESSAGES.mushafCatalog.saveButton}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sync 9 Canonical Editions Confirmation Dialog */}
      <Dialog open={confirmSyncOpen} onOpenChange={setConfirmSyncOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{MESSAGES.mushafCatalog.syncDialogTitle}</DialogTitle>
            <DialogDescription className="text-foreground">
              {MESSAGES.mushafCatalog.syncDialogBody}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmSyncOpen(false)}>
              {MESSAGES.states.cancel}
            </Button>
            <Button type="button" onClick={() => void handleSyncCanonical()}>
              {MESSAGES.mushafCatalog.syncConfirmButton}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
