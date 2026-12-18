import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, resolveUser, verifySessionToken } from "./lib/session";

const PUBLIC_PAGES = ["/login"];
const PUBLIC_API_PREFIXES = ["/api/auth/"];

const MANAGER_PREFIXES = ["/manager", "/api/manager", "/api/reviews", "/api/ai"];
const EMPLOYEE_PREFIXES = ["/employee", "/api/me"];

function isPublic(pathname: string): boolean {
  if (PUBLIC_PAGES.includes(pathname)) return true;
  return PUBLIC_API_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function hasPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`) || pathname.startsWith(`${p}?`));
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user = resolveUser(await verifySessionToken(token));
  const isApi = pathname.startsWith("/api");

  if (isPublic(pathname)) {
    if (user && pathname === "/login") {
      const dest = user.role === "manager" ? "/manager" : "/employee";
      return NextResponse.redirect(new URL(dest, req.url));
    }
    return NextResponse.next();
  }

  if (!user) {
    if (isApi) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (hasPrefix(pathname, MANAGER_PREFIXES) && user.role !== "manager") {
    if (isApi) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.redirect(new URL("/employee", req.url));
  }

  if (hasPrefix(pathname, EMPLOYEE_PREFIXES) && user.role !== "employee") {
    if (isApi) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.redirect(new URL("/manager", req.url));
  }

  if (pathname === "/") {
    const dest = user.role === "manager" ? "/manager" : "/employee";
    return NextResponse.redirect(new URL(dest, req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
