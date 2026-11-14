import type { DraftStatus, ReviewDecision } from "../contracts";

export type WorkflowAction =
  | "start_draft"
  | "save_draft"
  | "submit_for_review"
  | "approve"
  | "reject"
  | "publish"
  | "discard_draft"
  | "rollback";

export interface AllowedActionsOptions {
  /** True when the draft content has any validation errors. */
  hasValidationErrors?: boolean;
  /** True when there is at least one older published version to roll back to. */
  hasOlderVersion?: boolean;
}

/**
 * Pure function that decides which workflow actions are allowed for a given draft status.
 * The buttons in the Content workflow bar come directly from this function.
 */
export function allowedActions(
  status: DraftStatus | null,
  options: AllowedActionsOptions = {},
): WorkflowAction[] {
  const { hasValidationErrors = false, hasOlderVersion = false } = options;

  if (status === null) {
    const actions: WorkflowAction[] = ["start_draft"];
    if (hasOlderVersion) {
      actions.push("rollback");
    }
    return actions;
  }

  if (status === "draft") {
    const actions: WorkflowAction[] = ["save_draft"];
    if (!hasValidationErrors) {
      actions.push("submit_for_review");
    }
    actions.push("discard_draft");
    return actions;
  }

  if (status === "in_review") {
    return ["approve", "reject", "discard_draft"];
  }

  if (status === "approved") {
    return ["save_draft", "publish", "discard_draft"];
  }

  return [];
}

export interface ReviewValidationResult {
  valid: boolean;
  errors: Partial<Record<"reviewerName" | "note", string>>;
}

/**
 * Validates the super admin's recorded review decision according to RULES.md section 5:
 * - approve: reviewerName must be 3 to 80 characters after trimming.
 * - reject: note must be 5 to 300 characters after trimming.
 */
export function validateReviewDecision(decision: ReviewDecision): ReviewValidationResult {
  const errors: ReviewValidationResult["errors"] = {};
  const reviewerName = decision.reviewerName.trim();
  const note = decision.note.trim();

  if (decision.decision === "approve") {
    if (reviewerName.length < 3 || reviewerName.length > 80) {
      errors.reviewerName = "Reviewer name must be between 3 and 80 characters.";
    }
  } else {
    if (note.length < 5 || note.length > 300) {
      errors.note = "Rejection note must be between 5 and 300 characters.";
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
