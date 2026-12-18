/**
 * Minimal Supabase PostgREST client built on fetch.
 * Keeps the runtime dependency-free; secrets are read only on the server.
 */

function serverEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Add it to .env.local (see .env.example).`);
  return value;
}

export function supabaseUrl(): string {
  return serverEnv("SUPABASE_URL").replace(/\/$/, "");
}

export function supabaseKey(): string {
  return serverEnv("SUPABASE_SECRET_KEY");
}

export class SupabaseError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "SupabaseError";
    this.status = status;
  }
}

export async function supabaseRest<T>(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}
): Promise<T> {
  const url = `${supabaseUrl()}/rest/v1/${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method ?? "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
      headers: {
        apikey: supabaseKey(),
        Authorization: `Bearer ${supabaseKey()}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new SupabaseError(
        504,
        "Supabase did not respond within 15s. Check SUPABASE_URL in .env.local."
      );
    }
    throw new SupabaseError(
      0,
      `Could not reach Supabase (${error instanceof Error ? error.message : "network error"}).`
    );
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new SupabaseError(res.status, `Supabase request failed (${res.status}): ${text.slice(0, 300)}`);
  }

  const text = await res.text();
  if (!text) return null as T;
  return JSON.parse(text) as T;
}
