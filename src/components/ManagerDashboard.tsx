"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { currentMonth, formatMonth, recentMonths } from "@/lib/months";
import type { Review } from "@/lib/reviews";
import ReviewForm from "./ReviewForm";

interface EmployeeRow {
  id: string;
  name: string;
  email: string;
  review: Review | null;
}

interface Overview {
  month: string;
  monthLabel: string;
  reviewedCount: number;
  pendingCount: number;
  employees: EmployeeRow[];
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function ManagerDashboard() {
  const [month, setMonth] = useState(() => currentMonth());
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const months = useMemo(() => recentMonths(12), []);

  const load = useCallback(async (targetMonth: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/manager/employees?month=${encodeURIComponent(targetMonth)}`, {
        cache: "no-store",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Failed to load employees.");
      setData(body as Overview);
      setSelectedId((current) => {
        if (!current) return null;
        const exists = (body.employees as EmployeeRow[]).some((e) => e.id === current);
        return exists ? current : null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load employees.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(month);
  }, [month, load]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.employees;
    return data.employees.filter(
      (e) => e.name.toLowerCase().includes(q) || e.email.toLowerCase().includes(q) || e.id.toLowerCase().includes(q)
    );
  }, [data, search]);

  const selected = data?.employees.find((e) => e.id === selectedId) ?? null;

  function handleSaved(review: Review) {
    setData((prev) => {
      if (!prev) return prev;
      const employees = prev.employees.map((e) =>
        e.id === review.employee_id ? { ...e, review } : e
      );
      const reviewedCount = employees.filter((e) => e.review).length;
      return {
        ...prev,
        employees,
        reviewedCount,
        pendingCount: employees.length - reviewedCount,
      };
    });
    const employee = data?.employees.find((e) => e.id === review.employee_id);
    setFlash(
      `Review saved for ${employee?.name ?? "employee"} · ${formatMonth(review.month)}`
    );
    window.setTimeout(() => setFlash(null), 4000);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
            Review your team
          </h1>
          <p className="mt-1 text-sm text-navy-600">
            Search an employee, pick a month and write the monthly check-in.
          </p>
        </div>
        <div className="w-full sm:w-56">
          <label htmlFor="month" className="label">
            Review month
          </label>
          <select
            id="month"
            className="input"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {formatMonth(m)}
                {m === currentMonth() ? " (current)" : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {flash && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {flash}
        </div>
      )}

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatCard label="Reviewed" value={data?.reviewedCount ?? "—"} tone="brand" />
        <StatCard label="Pending" value={data?.pendingCount ?? "—"} tone="navy" />
        <StatCard label="Employees" value={data?.employees.length ?? 20} tone="navy" />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {error}{" "}
          <button type="button" className="underline" onClick={() => load(month)}>
            Retry
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section className="card overflow-hidden" aria-labelledby="team-heading">
          <div className="border-b border-navy-100 px-4 py-4 sm:px-5">
            <div className="flex items-center justify-between gap-3">
              <h2 id="team-heading" className="text-base font-semibold text-navy-900">
                Employees
              </h2>
              <span className="text-xs font-medium text-navy-500">
                {data
                  ? `${formatMonth(data.month)} · ${filtered.length} shown`
                  : error
                    ? "Unavailable"
                    : "Loading…"}
              </span>
            </div>
            <div className="mt-3">
              <label htmlFor="search" className="sr-only">
                Search employees by name, email or id
              </label>
              <input
                id="search"
                type="search"
                className="input"
                placeholder="Search name, email or id…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading && !data ? (
            <div className="space-y-3 p-4 sm:p-5" aria-busy="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-lg bg-navy-50" />
              ))}
            </div>
          ) : !data && error ? (
            <div className="px-4 py-10 text-center sm:px-5">
              <p className="text-sm font-medium text-navy-600">
                The employee list could not be loaded.
              </p>
              <p className="mt-1 text-xs text-navy-500">
                Fix the error above, then press <span className="font-semibold">Retry</span>.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-4 py-10 text-center sm:px-5">
              <p className="font-medium text-navy-800">No employees match “{search}”.</p>
              <button type="button" className="btn-ghost mt-2" onClick={() => setSearch("")}>
                Clear search
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-navy-100">
              {filtered.map((employee) => {
                const active = employee.id === selectedId;
                const scores = employee.review
                  ? [
                      employee.review.output_quality,
                      employee.review.attendance,
                      employee.review.teamwork,
                    ]
                  : null;
                const avg = scores
                  ? (scores[0] + scores[1] + scores[2]) / 3
                  : null;
                return (
                  <li key={employee.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(active ? null : employee.id)}
                      aria-pressed={active}
                      className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition sm:px-5 ${
                        active ? "bg-brand-50/70" : "hover:bg-navy-50/70"
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          active ? "bg-brand-500 text-white" : "bg-navy-100 text-navy-700"
                        }`}
                      >
                        {initials(employee.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-navy-900">
                            {employee.name}
                          </span>
                        </span>
                        <span className="block truncate text-xs text-navy-500">
                          {employee.email}
                        </span>
                      </span>
                      <span className="hidden shrink-0 text-right sm:block">
                        {scores ? (
                          <span className="block text-xs font-medium text-navy-600">
                            avg {avg?.toFixed(1)} · Q {scores[0]} · A {scores[1]} · T {scores[2]}
                          </span>
                        ) : null}
                        <span
                          className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            employee.review
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {employee.review ? "Reviewed" : "Pending"}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold sm:hidden ${
                          employee.review
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {employee.review ? "Done" : "Pending"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="form-heading" className="lg:sticky lg:top-24 lg:self-start">
          {selected ? (
            <ReviewForm
              key={`${selected.id}-${month}`}
              employee={{ id: selected.id, name: selected.name }}
              month={month}
              existing={selected.review}
              onSaved={handleSaved}
              onCancel={() => setSelectedId(null)}
            />
          ) : (
            <div className="card flex flex-col items-center justify-center px-6 py-12 text-center">
              <span
                aria-hidden
                className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-100 text-xl"
              >
                ✍️
              </span>
              <h2 id="form-heading" className="mt-4 text-base font-semibold text-navy-900">
                Select an employee
              </h2>
              <p className="mt-1.5 max-w-xs text-sm text-navy-600">
                Pick a name on the left to write or edit their {formatMonth(month)} review.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone: "brand" | "navy";
}) {
  return (
    <div className="card px-4 py-3.5 sm:px-5 sm:py-4">
      <p className="text-xs font-medium uppercase tracking-wide text-navy-500">{label}</p>
      <p
        className={`mt-1 text-2xl font-bold tracking-tight sm:text-3xl ${
          tone === "brand" ? "text-brand-600" : "text-navy-900"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
