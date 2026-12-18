export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const MIN_COMMENT = 5;
export const MAX_COMMENT = 1000;

export function isValidMonth(value: unknown): value is string {
  return typeof value === "string" && MONTH_RE.test(value);
}

export function isValidScore(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
}

export interface ReviewPayload {
  employee_id: string;
  month: string;
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
}

export type ValidationResult =
  | { ok: true; data: ReviewPayload }
  | { ok: false; error: string };

function fail(error: string): ValidationResult {
  return { ok: false, error };
}

/** Validates a review create/update request body. */
export function validateReviewBody(body: unknown): ValidationResult {
  if (!body || typeof body !== "object") return fail("Request body must be an object.");
  const b = body as Record<string, unknown>;

  if (typeof b.employee_id !== "string" || !b.employee_id.trim()) {
    return fail("employee_id is required.");
  }
  if (!isValidMonth(b.month)) return fail("month must be in YYYY-MM format.");
  if (!isValidScore(b.output_quality)) return fail("output_quality must be an integer from 1 to 5.");
  if (!isValidScore(b.attendance)) return fail("attendance must be an integer from 1 to 5.");
  if (!isValidScore(b.teamwork)) return fail("teamwork must be an integer from 1 to 5.");

  if (typeof b.comment !== "string") return fail("comment is required.");
  const comment = b.comment.trim();
  if (comment.length < MIN_COMMENT) {
    return fail(`comment must be at least ${MIN_COMMENT} characters.`);
  }
  if (comment.length > MAX_COMMENT) {
    return fail(`comment must be at most ${MAX_COMMENT} characters.`);
  }

  return {
    ok: true,
    data: {
      employee_id: b.employee_id.trim(),
      month: b.month,
      output_quality: b.output_quality,
      attendance: b.attendance,
      teamwork: b.teamwork,
      comment,
    },
  };
}

export interface CoachPayload {
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
}

/** Validates the AI coach request (scores + comment only; never names or ids). */
export function validateCoachBody(body: unknown): { ok: true; data: CoachPayload } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return fail("Request body must be an object.");
  const b = body as Record<string, unknown>;
  if (!isValidScore(b.output_quality)) return fail("output_quality must be an integer from 1 to 5.");
  if (!isValidScore(b.attendance)) return fail("attendance must be an integer from 1 to 5.");
  if (!isValidScore(b.teamwork)) return fail("teamwork must be an integer from 1 to 5.");
  if (typeof b.comment !== "string") return fail("comment is required.");
  const comment = b.comment.trim();
  if (comment.length < MIN_COMMENT) return fail(`comment must be at least ${MIN_COMMENT} characters.`);
  if (comment.length > MAX_COMMENT) return fail(`comment must be at most ${MAX_COMMENT} characters.`);
  return {
    ok: true,
    data: {
      output_quality: b.output_quality,
      attendance: b.attendance,
      teamwork: b.teamwork,
      comment,
    },
  };
}
