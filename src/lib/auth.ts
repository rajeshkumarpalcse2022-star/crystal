import { cookies } from "next/headers";
import { SESSION_COOKIE, resolveUser, verifySessionToken } from "./session";
import type { AppUser, Role } from "./users";

/** Reads and verifies the signed session cookie. Returns null when absent/invalid. */
export async function getUser(): Promise<AppUser | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  const payload = await verifySessionToken(token);
  return resolveUser(payload);
}

/** Server-side guard for API routes: returns the user or null (401/403 handled by caller). */
export async function requireUser(): Promise<AppUser | null> {
  return getUser();
}

export async function requireRole(role: Role): Promise<AppUser | null> {
  const user = await getUser();
  if (!user || user.role !== role) return null;
  return user;
}
