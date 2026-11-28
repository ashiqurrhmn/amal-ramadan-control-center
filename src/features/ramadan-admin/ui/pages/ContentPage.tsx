import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  GitCompare,
  History,
  Plus,
  RotateCcw,
  Trash2,
  Undo2,
  Upload,
  X,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  LOCALES,
  localeTextProps,
  readXlsxRows,
  StatusPill,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "@/ui";
import {
  ConflictError,
  type ContentItem,
  type ContentPart,
  type ItemType,
  type Locale,
  type PartKey,
  type PublishedContent,
  type RamadanContent,
  type TranslatedLocale,
} from "../../contracts";
import {
  calculateContentCompleteness,
  calculatePartCompleteness,
  generateNextItemId,
  PART_KEYS,
  validateRamadanContent,
} from "../../logic/contentLogic";
import { contentItemSchema, contentPartSchema } from "../../logic/contentSchema";
import {
  parseContentSheet,
  parseContentSheetRows,
  type SheetItemRow,
} from "../../logic/contentSheetImport";
import {
  allowedActions,
  validateReviewDecision,
  type WorkflowAction,
} from "../../logic/workflowLogic";
import { MESSAGES } from "../../messages";
import {
  useContentVersionsQuery,
  useDiscardDraftMutation,
  useDraftContentQuery,
  usePublishContentMutation,
  usePublishedContentQuery,
  useRecordReviewMutation,
  useRollbackContentMutation,
  useSaveDraftMutation,
  useSubmitForReviewMutation,
} from "../../providers/hooks";
import { useContentRepository } from "../../providers/providers";
import { ErrorStateCard, PageSkeleton } from "../StateViews";
import { ContentMultilingualField } from "./ContentMultilingualField";

export interface ContentPageProps {
  onUnsavedChange?: (hasUnsaved: boolean) => void;
}

interface DeletedItemUndoState {
  partKey: PartKey;
  item: ContentItem;
  index: number;
}

const ITEM_TYPES: readonly { value: ItemType; label: string }[] = [
  { value: "deed", label: "Deed (checklist)" },
  { value: "counter", label: "Counter (tasbih target)" },
  { value: "nightDeed", label: "Night deed (odd nights)" },
  { value: "dua", label: "Supplication (dua)" },
  { value: "info", label: "Information card" },
];

export function ContentPage({ onUnsavedChange }: ContentPageProps) {
  const contentRepo = useContentRepository();
  const publishedQuery = usePublishedContentQuery();
  const draftQuery = useDraftContentQuery();
  const versionsQuery = useContentVersionsQuery();

  const saveDraftMutation = useSaveDraftMutation();
  const submitReviewMutation = useSubmitForReviewMutation();
  const recordReviewMutation = useRecordReviewMutation();
  const publishMutation = usePublishContentMutation();
  const discardMutation = useDiscardDraftMutation();
  const rollbackMutation = useRollbackContentMutation();

  const [activePart, setActivePart] = useState<PartKey>("rahmah");
  const [selectedItemId, setSelectedItemId] = useState<string | null>("r1");
  const [searchFilter, setSearchFilter] = useState("");
  const [partHeaderOpen, setPartHeaderOpen] = useState(false);

  // Local working content for editing a draft
  const [workingContent, setWorkingContent] = useState<RamadanContent | null>(null);
  const [loadedDraftVersion, setLoadedDraftVersion] = useState<number | null>(null);
  const [loadedPublishedVersion, setLoadedPublishedVersion] = useState<number | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [rejectionBannerText, setRejectionBannerText] = useState<string | undefined>(undefined);
  const [lastDeleted, setLastDeleted] = useState<DeletedItemUndoState | null>(null);
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const syncedKeyRef = useRef<string>("");

  // Dialog states
  const [reviewDialogMode, setReviewDialogMode] = useState<"approve" | "reject" | null>(null);
  const [reviewerName, setReviewerName] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [reviewErrors, setReviewErrors] = useState<{
    reviewerName?: string;
    note?: string;
  }>({});

  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [conflictDetected, setConflictDetected] = useState(false);
  const [reloadConfirmOpen, setReloadConfirmOpen] = useState(false);
  const [rollbackTargetVersion, setRollbackTargetVersion] = useState<number | null>(null);
  const [diffComparedVersion, setDiffComparedVersion] = useState<PublishedContent | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [sheetRows, setSheetRows] = useState<SheetItemRow[]>([]);
  const [sheetRowIndex, setSheetRowIndex] = useState(0);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [sheetFileName, setSheetFileName] = useState("");

  const published = publishedQuery.data;
  const draft = draftQuery.data ?? null;
  const versions = versionsQuery.data ?? [];

  // Synchronize server state into local workingContent when not dirty
  useEffect(() => {
    if (!published) return;
    const syncKey = draft ? `draft-${draft.version}-${draft.status}` : `pub-${published.version}`;

    if (syncedKeyRef.current !== syncKey && !hasUnsavedChanges) {
      syncedKeyRef.current = syncKey;
      setWorkingContent(structuredClone(draft ? draft.content : published.content));
      setLoadedDraftVersion(draft ? draft.version : null);
      setLoadedPublishedVersion(published.version);
      setRejectionBannerText(draft?.rejectionReason);
    }
  }, [published, draft, hasUnsavedChanges]);

  // Propagate unsaved changes state to parent and browser beforeunload
  useEffect(() => {
    onUnsavedChange?.(hasUnsavedChanges);
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = MESSAGES.content.unsavedChangesWarning;
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges, onUnsavedChange]);

  const effectiveContent: RamadanContent | null =
    workingContent ?? (draft ? draft.content : (published?.content ?? null));

  const contentValidation = useMemo(() => {
    if (!effectiveContent) return { valid: true, issues: [] };
    return validateRamadanContent(effectiveContent);
  }, [effectiveContent]);

  if (publishedQuery.isLoading || draftQuery.isLoading || versionsQuery.isLoading) {
    return <PageSkeleton />;
  }

  if (
    publishedQuery.error ||
    draftQuery.error ||
    versionsQuery.error ||
    !published ||
    !effectiveContent
  ) {
    const err = publishedQuery.error ?? draftQuery.error ?? versionsQuery.error;
    return (
      <ErrorStateCard
        message={err instanceof Error ? err.message : MESSAGES.states.errorDefault}
        onRetry={() => {
          void publishedQuery.refetch();
          void draftQuery.refetch();
          void versionsQuery.refetch();
        }}
      />
    );
  }

  const draftStatus = draft ? draft.status : null;
  const isEditable = draftStatus === "draft" || draftStatus === "approved";

  // Compute allowed workflow actions from our pure function
  const actions = allowedActions(draftStatus, {
    hasValidationErrors: !contentValidation.valid,
    hasOlderVersion: versions.length > 1,
  });

  const currentPart: ContentPart = effectiveContent.parts[activePart];
  const filteredItems = currentPart.items.filter((item) => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      item.id.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.type.toLowerCase().includes(q)
    );
  });

  const selectedItem: ContentItem | null =
    currentPart.items.find((i) => i.id === selectedItemId) ?? null;

  // Compute per-field validation errors for the currently selected item
  const selectedItemErrors = (() => {
    if (!selectedItem) return {};
    const parsed = contentItemSchema.safeParse(selectedItem);
    const map: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        map[key] = issue.message;
      }
    }
    return map;
  })();

  const partSchemaErrors = (() => {
    const parsed = contentPartSchema.safeParse(currentPart);
    const map: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        map[key] = issue.message;
      }
    }
    return map;
  })();

  // Helper to update workingContent on any user edit
  const applyWorkingEdit = (
    updater: (prev: RamadanContent) => RamadanContent,
    clearRejectionNote = true,
  ) => {
    if (!isEditable) return;
    setWorkingContent((prev) => {
      const base = prev ?? structuredClone(effectiveContent);
      return updater(structuredClone(base));
    });
    setHasUnsavedChanges(true);
    if (clearRejectionNote) {
      setRejectionBannerText(undefined);
    }
  };

  // Part field edit
  const handlePartFieldChange = (
    field: "title" | "meaning" | "days" | "summary",
    locale: Locale,
    value: string,
  ) => {
    applyWorkingEdit((next) => {
      const part = next.parts[activePart];
      if (locale === "en") {
        part[field] = value;
      } else {
        part.translations = part.translations ?? {};
        const locObj = part.translations[locale as TranslatedLocale] ?? {};
        part.translations[locale as TranslatedLocale] = {
          ...locObj,
          [field]: value,
        };
      }
      return next;
    });
  };

  // Item field edit (sets reviewStatus to "needs_review" as required by RULES.md)
  const handleUpdateSelectedItem = (updater: (item: ContentItem) => ContentItem) => {
    if (!selectedItem) return;
    applyWorkingEdit((next) => {
      const items = next.parts[activePart].items;
      const idx = items.findIndex((i) => i.id === selectedItem.id);
      if (idx === -1) return next;
      const updated = updater(structuredClone(items[idx]));
      updated.reviewStatus = "needs_review";
      items[idx] = updated;
      return next;
    });
  };

  const handleAddItem = () => {
    if (!isEditable) return;
    const newId = generateNextItemId(activePart, effectiveContent, published.content, usedIds);
    setUsedIds((prev) => [...prev, newId]);

    const newItem: ContentItem = {
      id: newId,
      type: "deed",
      title: `Sample item ${newId}`,
      reviewStatus: "needs_review",
    };

    applyWorkingEdit((next) => {
      next.parts[activePart].items.push(newItem);
      return next;
    });
    setSelectedItemId(newId);
    toast.success(`Added placeholder item ${newId}`);
  };

  const handleSheetFile = async (file: File | undefined) => {
    setSheetRows([]);
    setSheetError(null);
    setSheetFileName("");
    if (!file) return;
    const isCsv = file.name.toLowerCase().endsWith(".csv");
    const isXlsx = file.name.toLowerCase().endsWith(".xlsx");
    if (!isCsv && !isXlsx) {
      setSheetError("Choose a .xlsx or .csv file downloaded from Google Sheets.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSheetError("The spreadsheet must be smaller than 5 MB.");
      return;
    }
    try {
      const rows = isXlsx
        ? parseContentSheetRows(await readXlsxRows(file))
        : parseContentSheet(await file.text());
      setSheetRows(rows);
      setSheetRowIndex(0);
      setSheetFileName(file.name);
    } catch (error) {
      setSheetError(error instanceof Error ? error.message : "Could not read the sheet.");
    }
  };

  const handleAddSheetItem = () => {
    const row = sheetRows[sheetRowIndex];
    if (!isEditable || !row || currentPart.items.length >= 30) return;
    const newId = generateNextItemId(activePart, effectiveContent, published.content, usedIds);
    setUsedIds((prev) => [...prev, newId]);
    applyWorkingEdit((next) => {
      next.parts[activePart].items.push({ ...structuredClone(row.item), id: newId });
      return next;
    });
    setSelectedItemId(newId);
    toast.success(
      `Filled new item ${newId} from sheet row ${row.sheetRow}. Review and save the draft.`,
    );
  };

  const handleMoveItem = (itemId: string, direction: -1 | 1) => {
    if (!isEditable) return;
    applyWorkingEdit((next) => {
      const items = next.parts[activePart].items;
      const idx = items.findIndex((i) => i.id === itemId);
      const targetIdx = idx + direction;
      if (idx < 0 || targetIdx < 0 || targetIdx >= items.length) {
        return next;
      }
      // Moving an item does NOT change reviewStatus of items
      const temp = items[idx];
      items[idx] = items[targetIdx];
      items[targetIdx] = temp;
      return next;
    });
  };

  const handleDeleteItem = (itemId: string) => {
    if (!isEditable) return;
    const items = currentPart.items;
    const idx = items.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const removed = structuredClone(items[idx]);

    setLastDeleted({
      partKey: activePart,
      item: removed,
      index: idx,
    });
    setUsedIds((prev) => (prev.includes(itemId) ? prev : [...prev, itemId]));

    applyWorkingEdit((next) => {
      next.parts[activePart].items.splice(idx, 1);
      return next;
    });

    if (selectedItemId === itemId) {
      const fallback = items[idx + 1]?.id ?? items[idx - 1]?.id ?? null;
      setSelectedItemId(fallback);
    }

    toast(MESSAGES.content.undoDeleteToast, {
      action: {
        label: MESSAGES.content.undoButton,
        onClick: () => handleUndoDelete({ partKey: activePart, item: removed, index: idx }),
      },
    });
  };

  const handleUndoDelete = (undoState: DeletedItemUndoState | null = lastDeleted) => {
    if (!undoState || !isEditable) return;
    applyWorkingEdit((next) => {
      const list = next.parts[undoState.partKey].items;
      if (!list.some((i) => i.id === undoState.item.id)) {
        const insertAt = Math.min(undoState.index, list.length);
        list.splice(insertAt, 0, structuredClone(undoState.item));
      }
      return next;
    });
    setSelectedItemId(undoState.item.id);
    setLastDeleted(null);
    toast.success(`Restored item ${undoState.item.id}`);
  };

  // Workflow Action Handler
  const handleWorkflowAction = async (action: WorkflowAction) => {
    setAnnouncement(MESSAGES.states.saving);
    try {
      if (action === "start_draft") {
        const created = await saveDraftMutation.mutateAsync({
          content: structuredClone(published.content),
          expectedVersion: null,
        });
        syncedKeyRef.current = `draft-${created.version}-${created.status}`;
        setWorkingContent(structuredClone(created.content));
        setLoadedDraftVersion(created.version);
        setHasUnsavedChanges(false);
        setConflictDetected(false);
        setAnnouncement(MESSAGES.states.saved);
        toast.success("Started a new draft from published content.");
        return;
      }

      if (action === "save_draft") {
        const saved = await saveDraftMutation.mutateAsync({
          content: effectiveContent,
          expectedVersion: loadedDraftVersion,
        });
        syncedKeyRef.current = `draft-${saved.version}-${saved.status}`;
        setWorkingContent(structuredClone(saved.content));
        setLoadedDraftVersion(saved.version);
        setRejectionBannerText(saved.rejectionReason);
        setHasUnsavedChanges(false);
        setConflictDetected(false);
        setAnnouncement(MESSAGES.states.saved);
        toast.success(MESSAGES.states.saved);
        return;
      }

      if (action === "submit_for_review") {
        let verToSubmit = loadedDraftVersion ?? draft?.version ?? 1;
        if (hasUnsavedChanges) {
          const saved = await saveDraftMutation.mutateAsync({
            content: effectiveContent,
            expectedVersion: verToSubmit,
          });
          verToSubmit = saved.version;
        }
        const submitted = await submitReviewMutation.mutateAsync(verToSubmit);
        syncedKeyRef.current = `draft-${submitted.version}-${submitted.status}`;
        setWorkingContent(structuredClone(submitted.content));
        setLoadedDraftVersion(submitted.version);
        setHasUnsavedChanges(false);
        setConflictDetected(false);
        setAnnouncement(MESSAGES.states.saved);
        toast.success("Draft submitted for review. Editor is now read-only.");
        return;
      }

      if (action === "approve" || action === "reject") {
        setReviewerName("");
        setReviewNote("");
        setReviewErrors({});
        setReviewDialogMode(action);
        setAnnouncement("");
        return;
      }

      if (action === "publish") {
        const verToPublish = loadedDraftVersion ?? draft?.version ?? 1;
        const pub = await publishMutation.mutateAsync(verToPublish);
        syncedKeyRef.current = `pub-${pub.version}`;
        setWorkingContent(structuredClone(pub.content));
        setLoadedDraftVersion(null);
        setLoadedPublishedVersion(pub.version);
        setRejectionBannerText(undefined);
        setHasUnsavedChanges(false);
        setConflictDetected(false);
        setAnnouncement(MESSAGES.states.saved);
        toast.success(`Published content v${pub.version}`);
        return;
      }

      if (action === "discard_draft") {
        setDiscardDialogOpen(true);
        setAnnouncement("");
        return;
      }

      if (action === "rollback") {
        const older = versions.find((v) => v.version !== published.version);
        if (older) {
          setRollbackTargetVersion(older.version);
        }
        setAnnouncement("");
      }
    } catch (err) {
      setAnnouncement("");
      if (err instanceof ConflictError) {
        setConflictDetected(true);
        toast.error(MESSAGES.states.conflictMessage);
      } else {
        toast.error(err instanceof Error ? err.message : MESSAGES.states.errorDefault);
      }
    }
  };

  const handleSubmitReviewDecision = async () => {
    if (!reviewDialogMode) return;
    const decisionObj = {
      decision: reviewDialogMode,
      reviewerName,
      note: reviewNote,
    } as const;
    const validation = validateReviewDecision(decisionObj);
    setReviewErrors(validation.errors);
    if (!validation.valid) return;

    setAnnouncement(MESSAGES.states.saving);
    try {
      const updated = await recordReviewMutation.mutateAsync({
        decision: decisionObj,
        expectedVersion: loadedDraftVersion ?? draft?.version ?? 1,
      });
      syncedKeyRef.current = `draft-${updated.version}-${updated.status}`;
      setWorkingContent(structuredClone(updated.content));
      setLoadedDraftVersion(updated.version);
      setRejectionBannerText(updated.rejectionReason);
      setHasUnsavedChanges(false);
      setReviewDialogMode(null);
      setConflictDetected(false);
      setAnnouncement(MESSAGES.states.saved);
      toast.success(
        reviewDialogMode === "approve"
          ? "Review recorded as Approved."
          : "Review recorded as Rejected.",
      );
    } catch (err) {
      setAnnouncement("");
      setReviewDialogMode(null);
      if (err instanceof ConflictError) {
        setConflictDetected(true);
        toast.error(MESSAGES.states.conflictMessage);
      } else {
        toast.error(err instanceof Error ? err.message : MESSAGES.states.errorDefault);
      }
    }
  };

  const handleConfirmDiscard = async () => {
    setDiscardDialogOpen(false);
    try {
      await discardMutation.mutateAsync(loadedDraftVersion ?? draft?.version ?? 1);
      syncedKeyRef.current = `pub-${published.version}`;
      setWorkingContent(structuredClone(published.content));
      setLoadedDraftVersion(null);
      setRejectionBannerText(undefined);
      setHasUnsavedChanges(false);
      setLastDeleted(null);
      setConflictDetected(false);
      toast.success("Draft discarded.");
    } catch (err) {
      if (err instanceof ConflictError) {
        setConflictDetected(true);
        toast.error(MESSAGES.states.conflictMessage);
      } else {
        toast.error(err instanceof Error ? err.message : MESSAGES.states.errorDefault);
      }
    }
  };

  const handleConfirmRollback = async () => {
    if (rollbackTargetVersion === null) return;
    const targetVer = rollbackTargetVersion;
    setRollbackTargetVersion(null);
    try {
      const rolled = await rollbackMutation.mutateAsync({
        toVersion: targetVer,
        expectedPublishedVersion: loadedPublishedVersion ?? published.version,
      });
      syncedKeyRef.current = `pub-${rolled.version}`;
      setWorkingContent(structuredClone(rolled.content));
      setLoadedPublishedVersion(rolled.version);
      setConflictDetected(false);
      toast.success(`Rolled back content and published as v${rolled.version}.`);
    } catch (err) {
      if (err instanceof ConflictError) {
        setConflictDetected(true);
        toast.error(MESSAGES.states.conflictMessage);
      } else {
        toast.error(err instanceof Error ? err.message : MESSAGES.states.errorDefault);
      }
    }
  };

  const handleConfirmReloadAfterConflict = async () => {
    setReloadConfirmOpen(false);
    const [pubRes, draftRes] = await Promise.all([
      publishedQuery.refetch(),
      draftQuery.refetch(),
      versionsQuery.refetch(),
    ]);
    const latestPub = pubRes.data ?? published;
    const latestDraft = draftRes.data ?? null;
    syncedKeyRef.current = latestDraft
      ? `draft-${latestDraft.version}-${latestDraft.status}`
      : `pub-${latestPub.version}`;
    setWorkingContent(structuredClone(latestDraft ? latestDraft.content : latestPub.content));
    setLoadedDraftVersion(latestDraft ? latestDraft.version : null);
    setLoadedPublishedVersion(latestPub.version);
    setRejectionBannerText(latestDraft?.rejectionReason);
    setHasUnsavedChanges(false);
    setConflictDetected(false);
    toast.info("Reloaded the latest content from the repository.");
  };

  const handleOpenDiff = async (versionNum: number) => {
    try {
      const verContent = await contentRepo.getVersion(versionNum);
      setDiffComparedVersion(verContent);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : MESSAGES.states.errorDefault);
    }
  };

  return (
    <div className="space-y-6">
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>

      {/* Conflict Banner (keeps unsaved text on screen and asks for confirmation before reload) */}
      {conflictDetected ? (
        <Alert
          tone="bad"
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-bad" aria-hidden />
            <div>
              <p className="font-semibold text-bad">{MESSAGES.states.conflictTitle}</p>
              <p className="text-sm">{MESSAGES.states.conflictMessage}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (hasUnsavedChanges) {
                setReloadConfirmOpen(true);
              } else {
                void handleConfirmReloadAfterConflict();
              }
            }}
          >
            <RotateCcw className="size-4" aria-hidden />
            {MESSAGES.states.reloadButton}
          </Button>
        </Alert>
      ) : null}

      {/* Reviewer Rejection Note Banner (clears on next edit) */}
      {rejectionBannerText ? (
        <Alert tone="warn" role="alert">
          <AlertTriangle aria-hidden />
          <div>
            <p className="font-semibold">{MESSAGES.content.rejectionBannerTitle}</p>
            <p className="mt-0.5">{rejectionBannerText}</p>
          </div>
        </Alert>
      ) : null}

      {/* Undo Deleted Item Banner */}
      {lastDeleted && isEditable ? (
        <Alert
          tone="info"
          role="status"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <span>
            {MESSAGES.content.undoDeleteToast} ({lastDeleted.item.id}: {lastDeleted.item.title})
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleUndoDelete(lastDeleted)}
            className="gap-1.5"
          >
            <Undo2 className="size-3.5" aria-hidden />
            {MESSAGES.content.undoButton}
          </Button>
        </Alert>
      ) : null}

      {/* 1. Workflow Bar */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-lg font-medium">
                {MESSAGES.content.workflowBarTitle}
              </h2>

              <StatusPill tone="good">
                {MESSAGES.content.publishedBadgePrefix}
                {published.version}
              </StatusPill>

              {draftStatus === null ? null : draftStatus === "draft" ? (
                <StatusPill tone="neutral">
                  {MESSAGES.content.draftBadge} (v{draft?.version})
                </StatusPill>
              ) : draftStatus === "in_review" ? (
                <StatusPill tone="warn">{MESSAGES.content.inReviewBadge}</StatusPill>
              ) : (
                <StatusPill tone="good">{MESSAGES.content.approvedBadge}</StatusPill>
              )}

              {hasUnsavedChanges ? <Badge tone="warn">Unsaved edits</Badge> : null}
            </div>

            <p className="text-xs text-muted-foreground">
              {draftStatus === null
                ? MESSAGES.content.noOpenDraftNote
                : draftStatus === "in_review"
                  ? MESSAGES.content.readOnlyInReviewNote
                  : draftStatus === "approved"
                    ? MESSAGES.content.approvedEditWarning
                    : `Editing draft based on Published v${draft?.baseVersion ?? published.version}`}
            </p>

            {!contentValidation.valid && isEditable ? (
              <p role="alert" className="text-xs font-medium text-bad">
                {contentValidation.issues.length} validation error(s) must be resolved before
                submitting for review ({contentValidation.issues[0]?.path}:{" "}
                {contentValidation.issues[0]?.message}).
              </p>
            ) : null}
          </div>

          {/* Workflow action buttons driven strictly by allowedActions(status) */}
          <div className="flex flex-wrap items-center gap-2">
            {actions.map((action) => {
              const isPrimary =
                action === "start_draft" ||
                action === "submit_for_review" ||
                action === "approve" ||
                action === "publish";
              const isDestructive = action === "discard_draft" || action === "reject";

              return (
                <Button
                  key={action}
                  type="button"
                  variant={isPrimary ? "default" : isDestructive ? "destructive" : "outline"}
                  onClick={() => void handleWorkflowAction(action)}
                >
                  {MESSAGES.content.actions[action]}
                </Button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 2. Language Completeness Summary Bar */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-medium">
                {MESSAGES.content.completenessTitle} ({activePart.toUpperCase()} part & total)
              </h3>
              <p className="text-xs text-muted-foreground">
                Filled slots compared against English slots
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {LOCALES.map((loc) => {
                const partComp = calculatePartCompleteness(currentPart, loc);
                const totalComp = calculateContentCompleteness(effectiveContent, loc);
                return (
                  <div key={loc} className="rounded-lg border bg-muted/40 px-3 py-1.5 text-xs">
                    <p className="font-semibold text-foreground">{partComp.label}</p>
                    <p className="text-[11px] text-muted-foreground">
                      All parts: {totalComp.filled}/{totalComp.total}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Three Parts Tabs + Items List + Side Panel Editor */}
      <Tabs
        value={activePart}
        onValueChange={(val) => {
          const nextPart = val as PartKey;
          setActivePart(nextPart);
          const firstId = effectiveContent.parts[nextPart].items[0]?.id ?? null;
          setSelectedItemId(firstId);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList aria-label="Ramadan parts">
            {PART_KEYS.map((pKey) => {
              const p = effectiveContent.parts[pKey];
              return (
                <TabsTrigger key={pKey} value={pKey} className="min-h-11 px-4">
                  <span className="font-medium capitalize">{pKey}</span>
                  <span className="ml-2 rounded-full bg-card px-2 py-0.5 text-xs text-muted-foreground">
                    {p.items.length}
                  </span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-medium text-foreground hover:bg-accent has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
              <Upload className="size-4" aria-hidden />
              Import Google Sheet (.xlsx or .csv)
              <input
                className="sr-only"
                type="file"
                accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                disabled={!isEditable || currentPart.items.length >= 30}
                aria-label="Import Google Sheet (.xlsx or .csv)"
                onChange={(event) => {
                  void handleSheetFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPartHeaderOpen((prev) => !prev)}
            >
              {partHeaderOpen ? "Hide part header translations" : "Edit part header (4 languages)"}
            </Button>

            <Button
              type="button"
              onClick={handleAddItem}
              disabled={!isEditable || currentPart.items.length >= 30}
              className="gap-1.5"
            >
              <Plus className="size-4" aria-hidden />
              {MESSAGES.content.addItemButton}
            </Button>
          </div>
        </div>

        {sheetError ? (
          <Alert tone="bad" className="mt-3">
            {sheetError}
          </Alert>
        ) : null}
        {sheetRows.length > 0 ? (
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Choose an item from {sheetFileName}</CardTitle>
              <CardDescription>
                {sheetRows.length} valid rows. Each row fills one new item in the selected part.
                Review it before saving the draft. No item is published by import.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-3">
              <div className="min-w-48 flex-1 space-y-1.5">
                <Label htmlFor="sheet-item-row">Sheet row</Label>
                <select
                  id="sheet-item-row"
                  value={sheetRowIndex}
                  onChange={(event) => setSheetRowIndex(Number(event.target.value))}
                  className="flex h-11 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground"
                >
                  {sheetRows.map((row, index) => (
                    <option key={row.sheetRow} value={index}>
                      Row {row.sheetRow}: {row.item.title} ({row.item.type})
                    </option>
                  ))}
                </select>
              </div>
              <Button
                type="button"
                onClick={handleAddSheetItem}
                disabled={!isEditable || currentPart.items.length >= 30}
              >
                Fill new item from row
              </Button>
              <Button type="button" variant="outline" onClick={() => setSheetRows([])}>
                Clear import
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {/* Collapsible Part Header 4-language editor */}
        {partHeaderOpen ? (
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>
                {MESSAGES.content.partDetailsTitle}: {currentPart.title}
              </CardTitle>
              <CardDescription>{currentPart.days}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 lg:grid-cols-2">
              {(["title", "meaning", "days", "summary"] as const).map((field) => (
                <ContentMultilingualField
                  key={`${activePart}-${field}`}
                  idPrefix={`part-${activePart}-${field}`}
                  fieldLabel={
                    field === "title"
                      ? MESSAGES.content.fieldTitle
                      : field === "meaning"
                        ? MESSAGES.content.fieldMeaning
                        : field === "days"
                          ? MESSAGES.content.fieldDays
                          : MESSAGES.content.fieldSummary
                  }
                  multiline={field === "summary"}
                  disabled={!isEditable}
                  values={{
                    en: currentPart[field],
                    bn: currentPart.translations?.bn?.[field],
                    ur: currentPart.translations?.ur?.[field],
                    ar: currentPart.translations?.ar?.[field],
                  }}
                  errors={{
                    en: partSchemaErrors[field],
                    bn: partSchemaErrors[`translations.bn.${field}`],
                    ur: partSchemaErrors[`translations.ur.${field}`],
                    ar: partSchemaErrors[`translations.ar.${field}`],
                  }}
                  onChange={(locale, val) => handlePartFieldChange(field, locale, val)}
                />
              ))}
            </CardContent>
          </Card>
        ) : null}

        {PART_KEYS.map((pKey) => (
          <TabsContent key={pKey} value={pKey} className="mt-4">
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left: Items Table (hidden on small screens while an item is open so the editor opens as a full page on mobile) */}
              <Card className={selectedItem ? "hidden lg:col-span-6 lg:block" : "lg:col-span-12"}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle>
                        {currentPart.title} — {currentPart.meaning}
                      </CardTitle>
                      <CardDescription>
                        {currentPart.days} · {currentPart.summary}
                      </CardDescription>
                    </div>
                    <div className="w-full sm:w-56">
                      <Label htmlFor={`filter-${pKey}`} className="sr-only">
                        Filter items
                      </Label>
                      <Input
                        id={`filter-${pKey}`}
                        type="search"
                        placeholder="Filter by ID, title, type..."
                        value={searchFilter}
                        onChange={(e) => setSearchFilter(e.target.value)}
                      />
                    </div>
                  </div>
                </CardHeader>

                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>ID</TableHead>
                        <TableHead>Title (EN)</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Review</TableHead>
                        <TableHead>Order & Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredItems.map((item) => {
                        const isSelected = selectedItem?.id === item.id;
                        const realIndex = currentPart.items.findIndex((i) => i.id === item.id);
                        const itemValid = contentItemSchema.safeParse(item).success;

                        return (
                          <TableRow
                            key={item.id}
                            data-state={isSelected ? "selected" : undefined}
                            onClick={() => setSelectedItemId(item.id)}
                            className="cursor-pointer"
                          >
                            <TableCell className="font-mono text-xs font-semibold">
                              {item.id}
                            </TableCell>
                            <TableCell className="font-medium">
                              <div className="flex items-center gap-2">
                                <span>{item.title || "(Untitled)"}</span>
                                {!itemValid ? <Badge tone="bad">Invalid</Badge> : null}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge tone="neutral">{item.type}</Badge>
                            </TableCell>
                            <TableCell>
                              <StatusPill
                                tone={
                                  item.reviewStatus === "reviewed"
                                    ? "good"
                                    : item.reviewStatus === "needs_review"
                                      ? "warn"
                                      : "neutral"
                                }
                              >
                                {item.reviewStatus}
                              </StatusPill>
                            </TableCell>
                            <TableCell
                              onClick={(e) => e.stopPropagation()}
                              className="whitespace-nowrap"
                            >
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={!isEditable || realIndex <= 0}
                                  aria-label={`${MESSAGES.content.moveUpLabel} ${item.id}`}
                                  onClick={() => handleMoveItem(item.id, -1)}
                                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border bg-card hover:bg-muted disabled:opacity-40"
                                >
                                  <ArrowUp className="size-4" aria-hidden />
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    !isEditable || realIndex >= currentPart.items.length - 1
                                  }
                                  aria-label={`${MESSAGES.content.moveDownLabel} ${item.id}`}
                                  onClick={() => handleMoveItem(item.id, 1)}
                                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border bg-card hover:bg-muted disabled:opacity-40"
                                >
                                  <ArrowDown className="size-4" aria-hidden />
                                </button>
                                <button
                                  type="button"
                                  disabled={!isEditable || currentPart.items.length <= 1}
                                  aria-label={`${MESSAGES.content.deleteItemLabel} ${item.id}`}
                                  onClick={() => handleDeleteItem(item.id)}
                                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-bad/30 bg-card text-bad hover:bg-bad-soft disabled:opacity-40"
                                >
                                  <Trash2 className="size-4" aria-hidden />
                                </button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              {/* Right: Side Panel Editor (opens as full page on small screens) */}
              {selectedItem ? (
                <Card
                  aria-label={`${MESSAGES.content.editorTitlePrefix} ${selectedItem.id}`}
                  className="lg:col-span-6"
                >
                  <CardHeader className="border-b pb-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="teal" className="font-mono">
                            {selectedItem.id}
                          </Badge>
                          <StatusPill
                            tone={
                              selectedItem.reviewStatus === "reviewed"
                                ? "good"
                                : selectedItem.reviewStatus === "needs_review"
                                  ? "warn"
                                  : "neutral"
                            }
                          >
                            {selectedItem.reviewStatus}
                          </StatusPill>
                        </div>
                        <CardTitle className="mt-1.5">
                          {MESSAGES.content.editorTitlePrefix}: {selectedItem.title}
                        </CardTitle>
                        <CardDescription>
                          {MESSAGES.content.itemIdLabel}: {selectedItem.id}
                        </CardDescription>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={MESSAGES.content.closeEditorLabel}
                        onClick={() => setSelectedItemId(null)}
                      >
                        <X className="size-4" aria-hidden />
                      </Button>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-5 pt-5">
                    {/* Item Type & Target & Source */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="item-editor-type">{MESSAGES.content.itemTypeLabel}</Label>
                        <select
                          id="item-editor-type"
                          disabled={!isEditable}
                          value={selectedItem.type}
                          onChange={(e) => {
                            const nextType = e.target.value as ItemType;
                            handleUpdateSelectedItem((item) => {
                              const copy: ContentItem = {
                                ...item,
                                type: nextType,
                              };
                              if (nextType !== "counter") {
                                delete copy.target;
                              } else if (copy.target === undefined) {
                                copy.target = 33;
                              }
                              if (nextType === "dua" && !copy.arabic) {
                                copy.arabic = "Sample Arabic text";
                              }
                              if (nextType === "info" && !copy.body) {
                                copy.body = "Sample information body";
                              }
                              return copy;
                            });
                          }}
                          className="flex h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground disabled:opacity-50"
                        >
                          {ITEM_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {selectedItem.type === "counter" ? (
                        <div className="space-y-1.5">
                          <Label htmlFor="item-editor-target">
                            {MESSAGES.content.itemTargetLabel}
                          </Label>
                          <Input
                            id="item-editor-target"
                            type="number"
                            min={1}
                            max={10000}
                            disabled={!isEditable}
                            value={selectedItem.target ?? ""}
                            aria-invalid={Boolean(selectedItemErrors["target"])}
                            aria-describedby={
                              selectedItemErrors["target"] ? "item-editor-target-error" : undefined
                            }
                            onChange={(e) => {
                              const raw = e.target.value;
                              handleUpdateSelectedItem((item) => {
                                const copy = { ...item };
                                if (raw === "") {
                                  delete copy.target;
                                } else {
                                  copy.target = Number(raw);
                                }
                                return copy;
                              });
                            }}
                          />
                          {selectedItemErrors["target"] ? (
                            <p
                              id="item-editor-target-error"
                              role="alert"
                              className="text-xs font-medium text-bad"
                            >
                              {selectedItemErrors["target"]}
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <Label htmlFor="item-editor-source">
                            {MESSAGES.content.itemSourceLabel}
                          </Label>
                          <Input
                            id="item-editor-source"
                            disabled={!isEditable}
                            value={selectedItem.source ?? ""}
                            onChange={(e) =>
                              handleUpdateSelectedItem((item) => ({
                                ...item,
                                source: e.target.value || undefined,
                              }))
                            }
                          />
                        </div>
                      )}
                    </div>

                    {/* 1. Title in 4 languages */}
                    <ContentMultilingualField
                      idPrefix={`item-${selectedItem.id}-title`}
                      fieldLabel={MESSAGES.content.fieldTitle}
                      disabled={!isEditable}
                      values={{
                        en: selectedItem.title,
                        bn: selectedItem.translations?.bn?.title,
                        ur: selectedItem.translations?.ur?.title,
                        ar: selectedItem.translations?.ar?.title,
                      }}
                      errors={{
                        en: selectedItemErrors["title"],
                        bn: selectedItemErrors["translations.bn.title"],
                        ur: selectedItemErrors["translations.ur.title"],
                        ar: selectedItemErrors["translations.ar.title"],
                      }}
                      onChange={(locale, val) =>
                        handleUpdateSelectedItem((item) => {
                          if (locale === "en") {
                            item.title = val;
                          } else {
                            item.translations = item.translations ?? {};
                            const prevLoc = item.translations[locale as TranslatedLocale] ?? {};
                            item.translations[locale as TranslatedLocale] = {
                              ...prevLoc,
                              title: val || undefined,
                            };
                          }
                          return item;
                        })
                      }
                    />

                    {/* 2. Body in 4 languages (shown for info cards or when body exists) */}
                    {selectedItem.type === "info" || selectedItem.body !== undefined ? (
                      <ContentMultilingualField
                        idPrefix={`item-${selectedItem.id}-body`}
                        fieldLabel={MESSAGES.content.fieldBody}
                        multiline
                        disabled={!isEditable}
                        values={{
                          en: selectedItem.body ?? "",
                          bn: selectedItem.translations?.bn?.body,
                          ur: selectedItem.translations?.ur?.body,
                          ar: selectedItem.translations?.ar?.body,
                        }}
                        errors={{
                          en: selectedItemErrors["body"],
                          bn: selectedItemErrors["translations.bn.body"],
                          ur: selectedItemErrors["translations.ur.body"],
                          ar: selectedItemErrors["translations.ar.body"],
                        }}
                        onChange={(locale, val) =>
                          handleUpdateSelectedItem((item) => {
                            if (locale === "en") {
                              item.body = val;
                            } else {
                              item.translations = item.translations ?? {};
                              const prevLoc = item.translations[locale as TranslatedLocale] ?? {};
                              item.translations[locale as TranslatedLocale] = {
                                ...prevLoc,
                                body: val || undefined,
                              };
                            }
                            return item;
                          })
                        }
                      />
                    ) : null}

                    {/* 3. Supplication Arabic & Transliteration (NOT translated, with qualified reviewer notice) */}
                    {selectedItem.type === "dua" ||
                    selectedItem.type === "counter" ||
                    selectedItem.arabic !== undefined ? (
                      <div className="space-y-4 rounded-xl border bg-muted/20 p-4">
                        <p className="text-xs text-muted-foreground">
                          {MESSAGES.content.notTranslatedFieldNote}
                        </p>

                        <div className="space-y-1.5">
                          <Label htmlFor="item-editor-arabic">
                            {MESSAGES.content.itemArabicLabel}
                          </Label>
                          <Textarea
                            id="item-editor-arabic"
                            dir={localeTextProps("ar").dir}
                            className={localeTextProps("ar").className}
                            disabled={!isEditable}
                            value={selectedItem.arabic ?? ""}
                            aria-invalid={Boolean(selectedItemErrors["arabic"])}
                            aria-describedby="item-editor-arabic-notice"
                            onChange={(e) =>
                              handleUpdateSelectedItem((item) => ({
                                ...item,
                                arabic: e.target.value,
                              }))
                            }
                          />
                          <p
                            id="item-editor-arabic-notice"
                            className="text-xs font-medium text-warn"
                          >
                            {MESSAGES.content.arabicReviewerNotice}
                          </p>
                          {selectedItemErrors["arabic"] ? (
                            <p role="alert" className="text-xs font-medium text-bad">
                              {selectedItemErrors["arabic"]}
                            </p>
                          ) : null}
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="item-editor-transliteration">
                            {MESSAGES.content.itemTransliterationLabel}
                          </Label>
                          <Input
                            id="item-editor-transliteration"
                            disabled={!isEditable}
                            value={selectedItem.transliteration ?? ""}
                            onChange={(e) =>
                              handleUpdateSelectedItem((item) => ({
                                ...item,
                                transliteration: e.target.value || undefined,
                              }))
                            }
                          />
                        </div>

                        {/* Meaning / translation of supplication in 4 languages */}
                        <ContentMultilingualField
                          idPrefix={`item-${selectedItem.id}-translation`}
                          fieldLabel={MESSAGES.content.fieldTranslation}
                          multiline
                          disabled={!isEditable}
                          values={{
                            en: selectedItem.translation ?? "",
                            bn: selectedItem.translations?.bn?.translation,
                            ur: selectedItem.translations?.ur?.translation,
                            ar: selectedItem.translations?.ar?.translation,
                          }}
                          errors={{
                            en: selectedItemErrors["translation"],
                            bn: selectedItemErrors["translations.bn.translation"],
                            ur: selectedItemErrors["translations.ur.translation"],
                            ar: selectedItemErrors["translations.ar.translation"],
                          }}
                          onChange={(locale, val) =>
                            handleUpdateSelectedItem((item) => {
                              if (locale === "en") {
                                item.translation = val || undefined;
                              } else {
                                item.translations = item.translations ?? {};
                                const prevLoc = item.translations[locale as TranslatedLocale] ?? {};
                                item.translations[locale as TranslatedLocale] = {
                                  ...prevLoc,
                                  translation: val || undefined,
                                };
                              }
                              return item;
                            })
                          }
                        />
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </TabsContent>
        ))}
      </Tabs>

      {/* 4. Version History & Side-by-Side Diff / Rollback (Stretch included) */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <History className="size-5 text-teal" aria-hidden />
            <CardTitle>{MESSAGES.content.versionsTitle}</CardTitle>
          </div>
          <CardDescription>{MESSAGES.content.versionsSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Version</TableHead>
                <TableHead>Published at</TableHead>
                <TableHead>Published by</TableHead>
                <TableHead>Reviewed by</TableHead>
                <TableHead>Note</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {versions.map((ver) => {
                const isCurrent = ver.version === published.version;
                return (
                  <TableRow key={ver.version}>
                    <TableCell className="font-mono font-semibold">
                      v{ver.version}{" "}
                      {isCurrent ? (
                        <StatusPill tone="good">{MESSAGES.content.versionCurrentBadge}</StatusPill>
                      ) : null}
                    </TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {ver.publishedAt.slice(0, 16).replace("T", " ")} UTC
                    </TableCell>
                    <TableCell>{ver.publishedByName}</TableCell>
                    <TableCell>{ver.reviewerName}</TableCell>
                    <TableCell className="text-muted-foreground">{ver.note ?? "—"}</TableCell>
                    <TableCell>
                      {!isCurrent ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleOpenDiff(ver.version)}
                            className="gap-1.5"
                          >
                            <GitCompare className="size-3.5" aria-hidden />
                            {MESSAGES.content.compareButton}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={draftStatus !== null}
                            onClick={() => setRollbackTargetVersion(ver.version)}
                            className="gap-1.5"
                          >
                            <RotateCcw className="size-3.5" aria-hidden />
                            {MESSAGES.content.rollbackButton}
                          </Button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-good">
                          <CheckCircle2 className="size-3.5" aria-hidden />
                          Active release
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Dialog: Record Review (Approve / Reject) */}
      <Dialog
        open={reviewDialogMode !== null}
        onOpenChange={(open) => {
          if (!open) setReviewDialogMode(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reviewDialogMode === "approve"
                ? MESSAGES.content.reviewDialog.approveTitle
                : MESSAGES.content.reviewDialog.rejectTitle}
            </DialogTitle>
            <DialogDescription>{MESSAGES.content.reviewDialog.description}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {reviewDialogMode === "approve" ? (
              <div className="space-y-1.5">
                <Label htmlFor="review-reviewer-name">
                  {MESSAGES.content.reviewDialog.reviewerNameLabel}
                </Label>
                <Input
                  id="review-reviewer-name"
                  placeholder={MESSAGES.content.reviewDialog.reviewerNamePlaceholder}
                  value={reviewerName}
                  aria-invalid={Boolean(reviewErrors.reviewerName)}
                  aria-describedby={reviewErrors.reviewerName ? "review-name-error" : undefined}
                  onChange={(e) => {
                    setReviewerName(e.target.value);
                    setReviewErrors((prev) => ({ ...prev, reviewerName: undefined }));
                  }}
                />
                {reviewErrors.reviewerName ? (
                  <p id="review-name-error" role="alert" className="text-xs font-medium text-bad">
                    {reviewErrors.reviewerName}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="review-note-input">
                {reviewDialogMode === "approve"
                  ? MESSAGES.content.reviewDialog.noteLabelApprove
                  : MESSAGES.content.reviewDialog.noteLabelReject}
              </Label>
              <Textarea
                id="review-note-input"
                placeholder={MESSAGES.content.reviewDialog.notePlaceholder}
                value={reviewNote}
                aria-invalid={Boolean(reviewErrors.note)}
                aria-describedby={reviewErrors.note ? "review-note-error" : undefined}
                onChange={(e) => {
                  setReviewNote(e.target.value);
                  setReviewErrors((prev) => ({ ...prev, note: undefined }));
                }}
              />
              {reviewErrors.note ? (
                <p id="review-note-error" role="alert" className="text-xs font-medium text-bad">
                  {reviewErrors.note}
                </p>
              ) : null}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setReviewDialogMode(null)}>
              {MESSAGES.states.cancel}
            </Button>
            <Button
              type="button"
              variant={reviewDialogMode === "reject" ? "destructive" : "default"}
              onClick={() => void handleSubmitReviewDecision()}
            >
              {reviewDialogMode === "approve"
                ? MESSAGES.content.reviewDialog.submitApprove
                : MESSAGES.content.reviewDialog.submitReject}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Discard Draft Confirmation */}
      <Dialog open={discardDialogOpen} onOpenChange={setDiscardDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{MESSAGES.content.discardDialog.title}</DialogTitle>
            <DialogDescription>{MESSAGES.content.discardDialog.body}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDiscardDialogOpen(false)}>
              {MESSAGES.states.cancel}
            </Button>
            <Button type="button" variant="destructive" onClick={() => void handleConfirmDiscard()}>
              {MESSAGES.content.discardDialog.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Reload after Conflict Confirmation (preserves unsaved text until confirmed) */}
      <Dialog open={reloadConfirmOpen} onOpenChange={setReloadConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{MESSAGES.states.conflictTitle}</DialogTitle>
            <DialogDescription>{MESSAGES.states.reloadConfirmWarning}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setReloadConfirmOpen(false)}>
              {MESSAGES.states.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleConfirmReloadAfterConflict()}
            >
              {MESSAGES.states.reloadButton}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Rollback Confirmation */}
      <Dialog
        open={rollbackTargetVersion !== null}
        onOpenChange={(open) => {
          if (!open) setRollbackTargetVersion(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{MESSAGES.content.rollbackDialogTitle}</DialogTitle>
            <DialogDescription>
              {MESSAGES.content.rollbackDialogBody} (Target: v{rollbackTargetVersion})
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRollbackTargetVersion(null)}>
              {MESSAGES.states.cancel}
            </Button>
            <Button type="button" onClick={() => void handleConfirmRollback()}>
              {MESSAGES.content.rollbackButton}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Side-by-Side Version Comparison (Stretch) */}
      <Dialog
        open={diffComparedVersion !== null}
        onOpenChange={(open) => {
          if (!open) setDiffComparedVersion(null);
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {MESSAGES.content.diffDialogTitle}: v{diffComparedVersion?.version} vs Current v
              {published.version}
            </DialogTitle>
            <DialogDescription>Side-by-side view of items across all three parts</DialogDescription>
          </DialogHeader>

          {diffComparedVersion ? (
            <div className="space-y-4 text-xs">
              {PART_KEYS.map((pKey) => {
                const oldItems = diffComparedVersion.content.parts[pKey].items;
                const newItems = published.content.parts[pKey].items;
                return (
                  <div key={pKey} className="rounded-lg border p-3">
                    <p className="mb-2 font-display text-sm font-semibold capitalize">
                      {pKey} ({oldItems.length} items in v{diffComparedVersion.version} →{" "}
                      {newItems.length} items in v{published.version})
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1 rounded bg-muted/40 p-2">
                        <p className="font-semibold text-muted-foreground">
                          v{diffComparedVersion.version}
                        </p>
                        {oldItems.map((it) => (
                          <p key={it.id} className="truncate">
                            <span className="font-mono font-semibold">{it.id}:</span> {it.title}
                          </p>
                        ))}
                      </div>
                      <div className="space-y-1 rounded bg-teal-soft/40 p-2">
                        <p className="font-semibold text-foreground">
                          Current v{published.version}
                        </p>
                        {newItems.map((it) => (
                          <p key={it.id} className="truncate">
                            <span className="font-mono font-semibold">{it.id}:</span> {it.title}
                          </p>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDiffComparedVersion(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
