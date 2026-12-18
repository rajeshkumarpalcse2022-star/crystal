import type { CoachPayload } from "./validation";

export type IssueSeverity = "low" | "medium" | "high";

export interface CoachIssue {
  type: string;
  severity: IssueSeverity;
  message: string;
}

export interface CoachResult {
  issues: CoachIssue[];
  improved_comment: string;
}

export class CoachError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CoachError";
  }
}

const VALID_SEVERITIES: IssueSeverity[] = ["low", "medium", "high"];
const VALID_TYPES = ["vague", "biased", "harsh", "inconsistent"];

/** Maps free-form model labels onto the four contract categories. */
function normalizeType(type: string, message: string): string {
  const haystack = `${type} ${message}`.toLowerCase();
  if (VALID_TYPES.some((t) => haystack.includes(t))) {
    return VALID_TYPES.find((t) => haystack.includes(t))!;
  }
  if (/absolute|extreme|dismissive|insult|aggress|tone/.test(haystack)) return "harsh";
  if (/subjective|generic|specific|example|constructive|actionable|detail/.test(haystack)) return "vague";
  if (/conflict|contradict|mismatch|doesn't match|does not match/.test(haystack)) return "inconsistent";
  if (/gender|age|appearance|personal|protected|stereotype|bias/.test(haystack)) return "biased";
  return "vague";
}

/** Ignores empty values and copy-paste placeholders from .env.example. */
function isConfigured(value: string | undefined): value is string {
  if (!value) return false;
  const v = value.trim();
  if (!v) return false;
  return !/^(YOUR-|replace-with|xxx)/i.test(v);
}

function buildPrompt(data: CoachPayload): string {
  return [
    "You are a workplace feedback coach for a performance review tool.",
    "You will receive three 1-5 scores and the manager's draft comment.",
    "",
    "Score meaning: 1 = poor, 2 = needs improvement, 3 = meets expectations, 4 = exceeds expectations, 5 = outstanding.",
    "",
    "Identify problems in the COMMENT ONLY (never the scores):",
    "- vague: too generic to act on (e.g. \"good job\", \"needs work\")",
    "- biased: personal, gendered, age, appearance or other protected-trait judgments",
    "- harsh: humiliating, insulting or aggressively negative wording",
    "- inconsistent: the wording clearly contradicts the scores (e.g. glowing words with score 1, or harsh words with score 5)",
    "",
    "Strict rules:",
    "- Do NOT change, suggest or mention different scores.",
    "- Do NOT invent facts about the employee. Only reuse what is in the comment.",
    "- Keep every factual claim exactly as strong as the original — do not soften, exaggerate or add new facts.",
    "- Do NOT ask for or include names, ids or any personal identifiers.",
    "- improved_comment must be a rewritten version of the SAME comment: professional, specific and consistent with the scores, similar length, in the same language as the original.",
    "- If the comment is already fine, return an empty issues array and repeat the original comment unchanged as improved_comment.",
    "",
    `Scores: output_quality=${data.output_quality}, attendance=${data.attendance}, teamwork=${data.teamwork}`,
    `Comment: """${data.comment}"""`,
    "",
    "Respond with JSON only, matching exactly this shape:",
    '{"issues":[{"type":"vague|biased|harsh|inconsistent","severity":"low|medium|high","message":"..."}],"improved_comment":"..."}',
  ].join("\n");
}

const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    issues: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          type: { type: "STRING" },
          severity: { type: "STRING" },
          message: { type: "STRING" },
        },
        required: ["type", "severity", "message"],
      },
    },
    improved_comment: { type: "STRING" },
  },
  required: ["issues", "improved_comment"],
};

function extractJson(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new CoachError("AI returned malformed JSON.");
  }
}

function normalize(raw: unknown): CoachResult {
  if (!raw || typeof raw !== "object") throw new CoachError("AI returned an unexpected payload.");
  const obj = raw as Record<string, unknown>;
  const rawIssues = Array.isArray(obj.issues) ? obj.issues : [];
  const issues: CoachIssue[] = rawIssues
    .filter((i): i is Record<string, unknown> => !!i && typeof i === "object")
    .map((i) => {
      const message =
        typeof i.message === "string" && i.message.trim()
          ? i.message.trim()
          : "The comment could be clearer.";
      const rawType = typeof i.type === "string" && i.type.trim() ? i.type : "";
      return {
        type: normalizeType(rawType, message),
        severity: VALID_SEVERITIES.includes(i.severity as IssueSeverity)
          ? (i.severity as IssueSeverity)
          : "medium",
        message,
      };
    })
    .slice(0, 8);

  const improved =
    typeof obj.improved_comment === "string" && obj.improved_comment.trim()
      ? obj.improved_comment.trim()
      : "";

  if (!improved) throw new CoachError("AI did not return an improved comment.");
  return { issues, improved_comment: improved };
}

async function callGemini(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!isConfigured(apiKey)) throw new CoachError("GEMINI_API_KEY is not configured.");

  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 1024,
          responseMimeType: "application/json",
          responseSchema: GEMINI_RESPONSE_SCHEMA,
        },
      }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "network error";
    throw new CoachError(`Could not reach the Gemini API (${message}).`);
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new CoachError(`Gemini responded with ${res.status}. ${text.slice(0, 200)}`);
  }

  const payload = (await res.json().catch(() => null)) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  } | null;
  const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new CoachError("Gemini returned no content.");
  return text;
}

async function callOpenRouter(prompt: string): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!isConfigured(apiKey)) throw new CoachError("OPENROUTER_API_KEY is not configured.");

  const model = process.env.OPENROUTER_MODEL || "nvidia/nemotron-3.5-lightning:free";

  let res: Response | undefined;
  let lastError = "";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 1500 * attempt));
    try {
      res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          "HTTP-Referer": "https://crystal-people.local",
          "X-Title": "Crystal People Feedback Coach",
        },
        signal: AbortSignal.timeout(40_000),
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 2000,
          reasoning: { enabled: false }, // reasoning models waste the token budget on thinking
          messages: [{ role: "user", content: prompt }],
        }),
      });
    } catch (error) {
      lastError = error instanceof Error ? error.message : "network error";
      continue;
    }

    if (res.status === 429 || res.status >= 500) {
      lastError = `HTTP ${res.status}`;
      await res.text().catch(() => "");
      continue;
    }
    break;
  }

  if (!res || !res.ok) {
    const text = res ? await res.text().catch(() => "") : "";
    throw new CoachError(
      `OpenRouter is unavailable${lastError ? ` (${lastError})` : ""}. ${text.slice(0, 200)}`
    );
  }

  const payload = (await res.json().catch(() => null)) as {
    choices?: Array<{
      message?: { content?: string | null };
      finish_reason?: string | null;
    }>;
    error?: { message?: string };
  } | null;
  const choice = payload?.choices?.[0];
  const content = choice?.message?.content;
  if (!content) {
    if (choice?.finish_reason === "length") {
      throw new CoachError("The AI response was cut short. Please try again.");
    }
    throw new CoachError(payload?.error?.message ?? "OpenRouter returned no content.");
  }
  return content;
}

/**
 * Reviews a draft comment with the configured AI provider.
 * Order: Google Gemini (GEMINI_API_KEY) → OpenRouter (OPENROUTER_API_KEY).
 * Only scores and the comment are sent — never names, ids or months.
 */
export async function coachFeedback(data: CoachPayload): Promise<CoachResult> {
  const prompt = buildPrompt(data);
  let text: string;

  if (isConfigured(process.env.GEMINI_API_KEY)) {
    text = await callGemini(prompt);
  } else if (isConfigured(process.env.OPENROUTER_API_KEY)) {
    text = await callOpenRouter(prompt);
  } else {
    throw new CoachError(
      "No AI key configured. Set GEMINI_API_KEY or OPENROUTER_API_KEY in .env.local."
    );
  }

  try {
    return normalize(extractJson(text));
  } catch (error) {
    if (error instanceof CoachError) throw error;
    throw new CoachError("AI returned malformed JSON.");
  }
}
