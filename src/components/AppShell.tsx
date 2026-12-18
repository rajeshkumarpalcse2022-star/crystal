"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

interface AppShellProps {
  user: { id: string; name: string; role: "manager" | "employee" };
  children: React.ReactNode;
}

const NAV = {
  manager: [{ href: "/manager", label: "Reviews" }],
  employee: [{ href: "/employee", label: "My reviews" }],
} as const;

export default function AppShell({ user, children }: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setLoggingOut(false);
      router.push("/login");
      router.refresh();
    }
  }

  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-navy-800/60 bg-navy-900 text-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400">
              <span
                aria-hidden
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-sm font-bold text-white"
              >
                CP
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-sm font-semibold tracking-tight sm:text-base">
                  Crystal People
                </span>
                <span className="text-[11px] text-navy-200">Monthly check-ins</span>
              </span>
            </Link>
            <nav aria-label="Main" className="ml-2 hidden gap-1 sm:flex">
              {NAV[user.role].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    pathname.startsWith(item.href)
                      ? "bg-white/10 text-white"
                      : "text-navy-100 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden text-right leading-tight sm:block">
              <p className="text-sm font-medium">{user.name}</p>
              <p className="text-[11px] capitalize text-navy-200">{user.role}</p>
            </div>
            <span
              aria-hidden
              className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-700 text-xs font-semibold text-brand-400 ring-1 ring-white/10"
            >
              {initials}
            </span>
            <button
              type="button"
              onClick={logout}
              disabled={loggingOut}
              className="rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-white transition hover:bg-white/10 disabled:opacity-60"
            >
              {loggingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
        <nav aria-label="Main (mobile)" className="flex gap-1 border-t border-white/10 px-4 py-2 sm:hidden">
          {NAV[user.role].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 rounded-lg px-3 py-2 text-center text-sm font-medium transition ${
                pathname.startsWith(item.href)
                  ? "bg-white/10 text-white"
                  : "text-navy-100 hover:bg-white/5"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>

      <footer className="border-t border-navy-100 bg-white/70 py-4 text-center text-xs text-navy-500">
        Crystal People (Lite) · performance check-ins
      </footer>
    </div>
  );
}
