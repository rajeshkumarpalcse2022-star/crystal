import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { upsertReview } from "@/lib/reviews";
import { isEmployeeId } from "@/lib/users";
import { validateReviewBody } from "@/lib/validation";

export const dynamic = "force-dynamic";

async function handle(request: Request) {
  const user = await requireRole("manager");
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const validation = validateReviewBody(body);
  if (!validation.ok) return NextResponse.json({ error: validation.error }, { status: 400 });

  const data = validation.data;
  if (!isEmployeeId(data.employee_id)) {
    return NextResponse.json({ error: "Unknown employee." }, { status: 404 });
  }

  try {
    const review = await upsertReview(data);
    return NextResponse.json({ review }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save the review.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

export async function POST(request: Request) {
  return handle(request);
}

export async function PUT(request: Request) {
  return handle(request);
}
