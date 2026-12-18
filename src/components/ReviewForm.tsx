"use client";

import { useMemo, useState } from "react";
import { formatMonth } from "@/lib/months";
import type { Review } from "@/lib/reviews";
import { MAX_COMMENT, MIN_COMMENT } from "@/lib/validation";

interface ReviewFormProps {
  employee: { id: string; name: string };
  month: string;
  existing: Review | null;
  onSaved: (review: Review) => void;
  onCancel: () => void;
}

interface CoachIssue {
  type: string;
  severity: "low" | "medium" | "high";
  message: string;
}

interface CoachResult {
  issues: CoachIssue[];
  improved_comment: string;
}

const DIMENSIONS = [
  { key: "output_quality", label: "Output quality", hint: "Accuracy, completeness and depth of work" },
  { key: "attendance", label: "Attendance", hint: "Reliability, punctuality and presence" },
  { key: "teamwork", label: "Teamwork", hint: "Collaboration, communication and support" },
] as const;

type DimensionKey = (typeof DIMENSIONS)[number]["key"];

const SEVERITY_STYLES: Record<CoachIssue["severity"], string> = {
  high: "bg-red-100 text-red-800 border-red-200",
  medium: "bg-amber-100 text-amber-800 border-amber-200",
  low: "bg-navy-100 text-navy-700 border-navy-200",
};

export default function ReviewForm({
  employee,
  month,
  existing,
  onSaved,
  onCancel,
}: ReviewFormProps) {
  const [scores, setScores] = useState<Record<DimensionKey, number | null>>({
    output_quality: existing?.output_quality ?? null,
    attendance: existing?.attendance ?? null,
    teamwork: existing?.teamwork ?? null,
  });
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [coachLoading, setCoachLoading] = useState(false);
  const [coachResult, setCoachResult] = useState<CoachResult | null>(null);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [coachDismissed, setCoachDismissed] = useState(false);

  const scoresComplete = useMemo(
    () => DIMENSIONS.every((d) => scores[d.key] !== null),
    [scores]
  );

  function validate(): boolean {
    const next: Record<string, string> = {};
    for (const dim of DIMENSIONS) {
      if (scores[dim.key] === null) next[dim.key] = `Pick a score for ${dim.label.toLowerCase()}.`;
    }
    const trimmed = comment.trim();
    if (trimmed.length < MIN_COMMENT) {
      next.comment = `Write at least ${MIN_COMMENT} characters so the feedback is useful.`;
    } else if (trimmed.length > MAX_COMMENT) {
      next.comment = `Keep the comment under ${MAX_COMMENT} characters.`;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSaved(false);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        employee_id: employee.id,
        month,
        output_quality: scores.output_quality,
        attendance: scores.attendance,
        teamwork: scores.teamwork,
        comment: comment.trim(),
      };
      const res = await fetch("/api/reviews", {
        method: existing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; review?: Review };
      if (!res.ok || !body.review) {
        setSubmitError(body.error ?? "Could not save the review. Please try again.");
        return;
      }
      setSaved(true);
      onSaved(body.review);
    } catch {
      setSubmitError("Network error — the review was not saved. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function runCoach() {
    if (coachLoading) return;
    setCoachError(null);
    setCoachDismissed(false);
    setCoachResult(null);

    const trimmed = comment.trim();
    if (trimmed.length < MIN_COMMENT) {
      setCoachError("Write the comment first, then ask the coach to check it.");
      return;
    }
    if (!scoresComplete) {
      setCoachError("Pick all three scores first so the coach can check consistency.");
      return;
    }

    setCoachLoading(true);
    try {
      const res = await fetch("/api/ai/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          output_quality: scores.output_quality,
          attendance: scores.attendance,
          teamwork: scores.teamwork,
          comment: trimmed,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as CoachResult & { error?: string };
      if (!res.ok) {
        setCoachError(body.error ?? "The AI coach is unavailable right now.");
        return;
      }
      setCoachResult({ issues: body.issues ?? [], improved_comment: body.improved_comment ?? trimmed });
    } catch {
      setCoachError("Network error — the AI coach is unavailable. You can still submit.");
    } finally {
      setCoachLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card p-5 sm:p-6" noValidate>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">
            {existing ? "Edit review" : "New review"}
          </p>
          <h2 id="form-heading" className="mt-1 text-lg font-bold text-navy-900">
            {employee.name}
          </h2>
          <p className="text-sm text-navy-600">{formatMonth(month)}</p>
        </div>
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Close
        </button>
      </div>

      <div className="mt-5 space-y-5">
        {saved && (
          <div
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-800"
          >
            Review saved successfully.
          </div>
        )}
        {submitError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700"
          >
            {submitError}
          </div>
        )}

        {DIMENSIONS.map((dim) => (
          <fieldset key={dim.key}>
            <legend className="label">{dim.label}</legend>
            <p className="mb-2 text-xs text-navy-500">{dim.hint}</p>
            <div className="flex gap-2" role="radiogroup" aria-label={dim.label}>
              {[1, 2, 3, 4, 5].map((value) => (
                <label key={value} className="cursor-pointer">
                  <input
                    type="radio"
                    name={dim.key}
                    value={value}
                    className="peer sr-only"
                    checked={scores[dim.key] === value}
                    onChange={() => {
                      setScores((s) => ({ ...s, [dim.key]: value }));
                      setErrors((e) => ({ ...e, [dim.key]: "" }));
                      setSaved(false);
                    }}
                  />
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-navy-200 bg-white text-sm font-semibold text-navy-700 transition hover:border-navy-400 peer-checked:border-brand-500 peer-checked:bg-brand-500 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500/50">
                    {value}
                  </span>
                </label>
              ))}
              <span className="ml-auto self-center text-xs text-navy-400">1 = poor · 5 = outstanding</span>
            </div>
            {errors[dim.key] && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{errors[dim.key]}</p>
            )}
          </fieldset>
        ))}

        <div>
          <label htmlFor="comment" className="label">
            Manager comment
          </label>
          <textarea
            id="comment"
            rows={5}
            value={comment}
            onChange={(e) => {
              setComment(e.target.value);
              setErrors((er) => ({ ...er, comment: "" }));
              setSaved(false);
            }}
            placeholder="What went well, what to improve, and one concrete next step…"
            className={`input resize-y ${errors.comment ? "border-red-300" : ""}`}
            aria-describedby={errors.comment ? "comment-error" : "comment-help"}
          />
          <div className="mt-1.5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              {errors.comment ? (
                <p id="comment-error" className="text-xs font-medium text-red-600">
                  {errors.comment}
                </p>
              ) : (
                <p id="comment-help" className="text-xs text-navy-500">
                  Be specific: behaviour, impact, next step. Avoid personal remarks.
                </p>
              )}
            </div>
            <span
              className={`shrink-0 text-xs ${
                comment.length > MAX_COMMENT ? "font-medium text-red-600" : "text-navy-400"
              }`}
            >
              {comment.length}/{MAX_COMMENT}
            </span>
          </div>
        </div>

        {/* AI Feedback Coach */}
        <div className="rounded-xl border border-navy-100 bg-navy-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-navy-900">Feedback coach</p>
              <p className="text-xs text-navy-600">
                Checks for vague, biased, harsh or score-inconsistent wording. Scores are never changed.
              </p>
            </div>
            <button
              type="button"
              onClick={runCoach}
              disabled={coachLoading}
              className="btn-secondary shrink-0"
            >
              {coachLoading ? (
                <>
                  <span
                    aria-hidden
                    className="h-4 w-4 animate-spin rounded-full border-2 border-navy-300 border-t-navy-700"
                  />
                  Checking…
                </>
              ) : (
                <>✨ Check my feedback</>
              )}
            </button>
          </div>

          {coachError && (
            <p role="status" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              {coachError} — you can still submit the review.
            </p>
          )}

          {coachResult && !coachDismissed && (
            <div className="mt-3 space-y-3">
              {coachResult.issues.length === 0 ? (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  No issues found — the comment reads clearly and matches the scores.
                </p>
              ) : (
                <ul className="space-y-2">
                  {coachResult.issues.map((issue, index) => (
                    <li
                      key={`${issue.type}-${index}`}
                      className={`rounded-lg border px-3 py-2 text-xs ${SEVERITY_STYLES[issue.severity]}`}
                    >
                      <span className="font-semibold uppercase">{issue.type}</span> — {issue.message}
                    </li>
                  ))}
                </ul>
              )}

              <div className="rounded-lg border border-navy-200 bg-white p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-navy-500">
                  Suggested rewrite
                </p>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-navy-800">
                  {coachResult.improved_comment}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-primary px-3 py-2 text-xs"
                    onClick={() => {
                      setComment(coachResult.improved_comment);
                      setErrors((e) => ({ ...e, comment: "" }));
                      setSaved(false);
                    }}
                  >
                    Use this comment
                  </button>
                  <button
                    type="button"
                    className="btn-secondary px-3 py-2 text-xs"
                    onClick={() => setCoachDismissed(true)}
                  >
                    Ignore
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-navy-500">
                Suggestion only — your scores are untouched and nothing is saved until you submit.
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-between">
          <button type="submit" disabled={submitting} className="btn-primary w-full sm:w-auto">
            {submitting ? (
              <>
                <span
                  aria-hidden
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                />
                Saving…
              </>
            ) : existing ? (
              "Update review"
            ) : (
              "Submit review"
            )}
          </button>
          <button type="button" className="btn-ghost w-full sm:w-auto" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </form>
  );
}
