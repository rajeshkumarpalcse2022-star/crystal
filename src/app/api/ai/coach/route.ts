import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { coachFeedback, CoachError } from "@/lib/gemini";
import { validateCoachBody } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await requireRole("manager");
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const validation = validateCoachBody(body);
  if (!validation.ok) return NextResponse.json({ error: validation.error }, { status: 400 });

  try {
    const result = await coachFeedback(validation.data);
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof CoachError
        ? error.message
        : "The AI coach is unavailable right now. You can still submit the review.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
