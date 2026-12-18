import { NextResponse } from "next/server";
import { createSessionToken, sessionCookieOptions } from "@/lib/session";
import { findUserByLogin, toPublicUser, SESSION_COOKIE } from "@/lib/users";

export const dynamic = "force-dynamic";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { login, password } = (body ?? {}) as { login?: unknown; password?: unknown };
  if (typeof login !== "string" || typeof password !== "string" || !login.trim() || !password) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }

  const user = findUserByLogin(login);
  if (!user || !safeEqual(user.password, password)) {
    await sleep(400); // slow down brute force attempts
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  const token = await createSessionToken(user);
  const response = NextResponse.json({ user: toPublicUser(user) });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return response;
}
