"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginClient({ next }: { next: string | null }) {
  const router = useRouter();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  async function copyValue(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
    } catch {
      // Clipboard unavailable (e.g. insecure context) — ignore silently.
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; user?: { role?: string } };
      if (!res.ok) {
        setError(data.error ?? "Sign in failed. Please try again.");
        return;
      }
      const fallback = data.user?.role === "manager" ? "/manager" : "/employee";
      router.push(next ?? fallback);
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-2">
      <section className="flex flex-col justify-between bg-navy-900 px-6 py-10 text-white sm:px-10 lg:px-14 lg:py-14">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-sm font-bold"
          >
            CP
          </span>
          <span className="text-base font-semibold tracking-tight">Crystal People</span>
        </div>

        <div className="my-10 max-w-md">
          <p className="mb-3 inline-flex rounded-full bg-brand-500/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-400">
            Lite edition
          </p>
          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            Monthly performance check-ins that people actually read.
          </h1>
          <ul className="mt-6 space-y-3 text-sm text-navy-100">
            <li className="flex gap-3">
              <span aria-hidden className="mt-0.5 text-brand-400">●</span>
              Three simple scores: output quality, attendance and teamwork.
            </li>
            <li className="flex gap-3">
              <span aria-hidden className="mt-0.5 text-brand-400">●</span>
              Clear manager comments with an AI feedback coach.
            </li>
            <li className="flex gap-3">
              <span aria-hidden className="mt-0.5 text-brand-400">●</span>
              Employees see their own timeline and trends — nothing else.
            </li>
          </ul>
        </div>

        <p className="text-xs text-navy-300">
          1 manager · 20 employees · private by design
        </p>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <h2 className="text-2xl font-bold tracking-tight text-navy-900">Sign in</h2>
          <p className="mt-1.5 text-sm text-navy-600">
            Use your work email. Every demo account uses the same password.
          </p>

          <form onSubmit={onSubmit} className="card mt-6 space-y-4 p-5 sm:p-6" noValidate>
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700"
              >
                {error}
              </div>
            )}

            <div>
              <label htmlFor="login" className="label">
                Email address
              </label>
              <input
                id="login"
                name="login"
                type="email"
                autoComplete="username"
                required
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="you@crystal.in"
                className="input"
              />
            </div>

            <div>
              <label htmlFor="password" className="label">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input"
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? (
                <>
                  <span
                    aria-hidden
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                  />
                  Signing in…
                </>
              ) : (
                "Sign in"
              )}
            </button>
          </form>

          <div className="mt-4 rounded-xl border border-navy-100 bg-navy-50/60 p-4 text-xs leading-relaxed text-navy-700">
            <p className="font-semibold text-navy-900">Demo logins</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p>
                Manager: <span className="font-medium">vikram.shetty@crystal.in</span>
              </p>
              <button
                type="button"
                onClick={() => copyValue("manager", "vikram.shetty@crystal.in")}
                className="shrink-0 rounded-md border border-navy-200 bg-white px-2 py-0.5 font-medium text-navy-700 transition hover:bg-navy-100"
              >
                {copied === "manager" ? "Copied!" : "Copy"}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <p>
                Employee: <span className="font-medium">priya.nair@crystal.in</span>
              </p>
              <button
                type="button"
                onClick={() => copyValue("employee", "priya.nair@crystal.in")}
                className="shrink-0 rounded-md border border-navy-200 bg-white px-2 py-0.5 font-medium text-navy-700 transition hover:bg-navy-100"
              >
                {copied === "employee" ? "Copied!" : "Copy"}
              </button>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="text-navy-600">Password for all accounts: demo1234</p>
              <button
                type="button"
                onClick={() => copyValue("password", "demo1234")}
                className="shrink-0 rounded-md border border-navy-200 bg-white px-2 py-0.5 font-medium text-navy-700 transition hover:bg-navy-100"
              >
                {copied === "password" ? "Copied!" : "Copy"}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
