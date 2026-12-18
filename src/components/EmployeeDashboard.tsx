import { formatMonth } from "@/lib/months";
import type { Review } from "@/lib/reviews";
import TrendChart from "./TrendChart";

interface EmployeeDashboardProps {
  name: string;
  reviews: Review[];
  loadError: string | null;
}

const DIMENSIONS = [
  { key: "output_quality", label: "Output quality", short: "Quality" },
  { key: "attendance", label: "Attendance", short: "Attendance" },
  { key: "teamwork", label: "Teamwork", short: "Teamwork" },
] as const;

function averageOf(review: Review): number {
  return (review.output_quality + review.attendance + review.teamwork) / 3;
}

function scoreTone(score: number): string {
  if (score >= 4) return "bg-emerald-100 text-emerald-800";
  if (score >= 3) return "bg-navy-100 text-navy-800";
  if (score >= 2) return "bg-amber-100 text-amber-800";
  return "bg-red-100 text-red-800";
}

export default function EmployeeDashboard({ name, reviews, loadError }: EmployeeDashboardProps) {
  const firstName = name.split(" ")[0];
  const latest = reviews[0] ?? null;
  const chronological = [...reviews].reverse();
  const trend = chronological.map((r) => ({ month: r.month, average: averageOf(r) }));

  if (loadError) {
    return (
      <div className="space-y-4">
        <PageHeading firstName={firstName} />
        <div role="alert" className="card border-red-200 bg-red-50 p-6 text-sm font-medium text-red-700">
          {loadError}
        </div>
      </div>
    );
  }

  if (!latest) {
    return (
      <div className="space-y-4">
        <PageHeading firstName={firstName} />
        <div className="card flex flex-col items-center px-6 py-14 text-center">
          <span
            aria-hidden
            className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 text-3xl"
          >
            🌱
          </span>
          <h2 className="mt-5 text-lg font-bold text-navy-900">No reviews yet</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-navy-600">
            Your manager has not submitted a check-in for you yet. Once a monthly review is
            published, it will appear here with your scores, comment and trend.
          </p>
          <p className="mt-4 rounded-full bg-navy-50 px-4 py-1.5 text-xs font-medium text-navy-600">
            Nothing to do — just keep doing great work.
          </p>
        </div>
      </div>
    );
  }

  const latestAvg = averageOf(latest);

  return (
    <div className="space-y-5">
      <PageHeading firstName={firstName} subtitle={`${reviews.length} monthly review${reviews.length === 1 ? "" : "s"} on record`} />

      <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <section className="card p-5 sm:p-6" aria-labelledby="latest-heading">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Latest average</p>
          <p className="mt-2 flex items-end gap-2">
            <span className="text-5xl font-bold tracking-tight text-navy-900">
              {latestAvg.toFixed(1)}
            </span>
            <span className="mb-1.5 text-sm font-medium text-navy-500">/ 5</span>
          </p>
          <p className="mt-1 text-sm text-navy-600">{formatMonth(latest.month)}</p>

          <div className="mt-5 space-y-3">
            {DIMENSIONS.map((dim) => {
              const score = latest[dim.key];
              return (
                <div key={dim.key}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-navy-700">{dim.label}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${scoreTone(score)}`}
                    >
                      {score} / 5
                    </span>
                  </div>
                  <div
                    className="mt-1.5 h-2 overflow-hidden rounded-full bg-navy-100"
                    role="img"
                    aria-label={`${dim.label}: ${score} out of 5`}
                  >
                    <div
                      className="h-full rounded-full bg-brand-500 transition-all"
                      style={{ width: `${(score / 5) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card p-5 sm:p-6" aria-labelledby="trend-heading">
          <div className="flex items-center justify-between gap-3">
            <h2 id="trend-heading" className="text-base font-semibold text-navy-900">
              Score trend
            </h2>
            <span className="text-xs font-medium text-navy-500">Monthly average</span>
          </div>
          <div className="mt-3">
            {trend.length > 1 ? (
              <TrendChart points={trend} />
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl bg-navy-50/70 px-4 py-8 text-center">
                <p className="text-sm font-medium text-navy-700">Your trend starts next month</p>
                <p className="mt-1 text-xs text-navy-500">
                  A line chart appears once you have two or more reviews.
                </p>
                <p className="mt-3 text-3xl font-bold text-navy-900">
                  {trend[0].average.toFixed(1)}
                  <span className="text-sm font-medium text-navy-500"> / 5 average</span>
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      <section aria-labelledby="timeline-heading">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 id="timeline-heading" className="text-base font-semibold text-navy-900">
            Review timeline
          </h2>
          <span className="text-xs font-medium text-navy-500">Newest first</span>
        </div>

        <ol className="relative space-y-4 border-l-2 border-navy-100 pl-5 sm:pl-6">
          {reviews.map((review) => (
            <li key={review.id} className="relative">
              <span
                aria-hidden
                className="absolute -left-[27px] top-6 h-3 w-3 rounded-full border-2 border-white bg-brand-500 ring-2 ring-navy-100 sm:-left-[31px]"
              />
              <article className="card p-4 sm:p-5">
                <header className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-navy-900">{formatMonth(review.month)}</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {DIMENSIONS.map((dim) => (
                      <span
                        key={dim.key}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${scoreTone(
                          review[dim.key]
                        )}`}
                        title={`${dim.label}: ${review[dim.key]} of 5`}
                      >
                        {dim.short} {review[dim.key]}
                      </span>
                    ))}
                    <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      Avg {averageOf(review).toFixed(1)}
                    </span>
                  </div>
                </header>
                <p className="mt-3 whitespace-pre-wrap border-l-2 border-brand-200 pl-3 text-sm leading-relaxed text-navy-700">
                  {review.comment}
                </p>
              </article>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function PageHeading({ firstName, subtitle }: { firstName: string; subtitle?: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
        Hi {firstName} 👋
      </h1>
      <p className="mt-1 text-sm text-navy-600">
        {subtitle ?? "Here is your performance history, one month at a time."}
      </p>
    </div>
  );
}
