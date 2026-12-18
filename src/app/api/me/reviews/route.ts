import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { fetchEmployeeReviews } from "@/lib/reviews";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireRole("employee");
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    // Always scoped to the session's own employee id — never takes one from the query.
    const reviews = await fetchEmployeeReviews(user.id);
    return NextResponse.json({ employee: { id: user.id, name: user.name }, reviews });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load your reviews.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
