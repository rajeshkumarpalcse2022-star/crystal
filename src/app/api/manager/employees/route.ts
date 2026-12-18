import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { formatMonth } from "@/lib/months";
import { fetchReviewsForMonth, type Review } from "@/lib/reviews";
import { EMPLOYEES, type PublicUser } from "@/lib/users";
import { isValidMonth } from "@/lib/validation";

export const dynamic = "force-dynamic";

export interface EmployeeWithReview extends PublicUser {
  review: Review | null;
}

export async function GET(request: Request) {
  const user = await requireRole("manager");
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month");
  if (!isValidMonth(month)) {
    return NextResponse.json({ error: "month must be in YYYY-MM format." }, { status: 400 });
  }

  try {
    const reviews = await fetchReviewsForMonth(month);
    const byEmployee = new Map<string, Review>(reviews.map((r) => [r.employee_id, r]));

    const employees: EmployeeWithReview[] = EMPLOYEES.map(({ id, name, email, role }) => ({
      id,
      name,
      email,
      role,
      review: byEmployee.get(id) ?? null,
    }));

    const reviewedCount = employees.filter((e) => e.review !== null).length;

    return NextResponse.json({
      month,
      monthLabel: formatMonth(month),
      reviewedCount,
      pendingCount: employees.length - reviewedCount,
      employees,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load employees.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
