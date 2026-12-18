#!/usr/bin/env node
/**
 * Seeds the `reviews` table with 3 months of sample check-ins.
 *
 * Usage:
 *   node scripts/seed.mjs
 *
 * Reads SUPABASE_URL and SUPABASE_SECRET_KEY from .env.local (or the environment).
 * Safe to re-run: rows are upserted on the unique (employee_id, month) constraint.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnvFile() {
  const file = resolve(ROOT, ".env.local");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnvFile();

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY || "";

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || SUPABASE_URL.includes("YOUR-PROJECT-REF")) {
  console.error(
    "✗ SUPABASE_URL / SUPABASE_SECRET_KEY are missing or still placeholders.\n" +
      "  Fill them in .env.local (see .env.example), then run: node scripts/seed.mjs"
  );
  process.exit(1);
}

const EMPLOYEE_COUNT = 20;

function monthOffset(offset) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - offset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

// Newest first: current month, previous, two months ago
const MONTHS = [monthOffset(0), monthOffset(1), monthOffset(2)];

const COMMENTS = [
  "Consistently delivers clean work on time. Leads stand-ups well and unblocks teammates quickly — keep documenting edge cases so reviews stay fast.",
  "Strong month overall. Output quality improved after the checklist was introduced; occasional late replies in chat slowed one hand-off, worth tightening.",
  "Reliable attendance and positive team attitude. Would like to see more written updates before demo day so stakeholders are never surprised.",
  "Solid contributor. Code reviews are thoughtful, but the last two tickets missed acceptance criteria — please re-read the brief before starting.",
  "Great collaboration during the release week and helped two colleagues debug production issues. Next step: share that debugging approach in a short team note.",
  "Attendance is steady and deadlines are met. Feedback from peers is consistently positive; pushing estimates earlier would help us plan sprints better.",
  "Work quality is good but varied. Focused effort on estimation and asking questions earlier will make the output more predictable next month.",
  "Helpful and calm under pressure. One deliverable slipped by three days without an early heads-up — flag risks as soon as you see them.",
  "Exceeds expectations on delivery and quality. Consider mentoring a newer teammate next month to spread the knowledge further.",
  "Meets expectations across the board. A little more proactive communication in the shared channel would make hand-offs smoother for everyone.",
];

const EMPLOYEE_NAMES = [
  "Aarav Sharma", "Priya Nair", "Rohan Gupta", "Ananya Iyer", "Karthik Reddy",
  "Sneha Patil", "Aditya Joshi", "Divya Krishnan", "Rahul Verma", "Meera Chatterjee",
  "Siddharth Rao", "Kavya Menon", "Arjun Desai", "Neha Bhatt", "Vishal Kulkarni",
  "Ritika Sinha", "Manish Pandey", "Shreya Dutta", "Imran Sheikh", "Tanvi Malhotra",
];

function clamp(n) {
  return Math.max(1, Math.min(5, n));
}

function buildRows() {
  const rows = [];
  for (let i = 1; i <= EMPLOYEE_COUNT; i += 1) {
    const employeeId = `EMP-${String(i).padStart(2, "0")}`;

    // Employees 1-15: reviewed in all three months
    // Employees 16-18: reviewed in the two older months only (pending now)
    // Employees 19-20: no reviews yet (empty state demo)
    let monthList;
    if (i <= 15) monthList = MONTHS;
    else if (i <= 18) monthList = [MONTHS[1], MONTHS[2]];
    else monthList = [];

    const base = 3 + ((i * 7) % 3); // 3, 4 or 5
    const drift = i % 3 === 0 ? -1 : i % 4 === 0 ? 1 : 0;

    monthList.forEach((month, idx) => {
      const wobble = ((i + idx) % 3) - 1; // -1, 0, 1
      rows.push({
        employee_id: employeeId,
        month,
        output_quality: clamp(base + drift + wobble),
        attendance: clamp(4 + (((i + idx) % 2) === 0 ? 0 : -1)),
        teamwork: clamp(3 + ((i + idx * 2) % 3)),
        comment: COMMENTS[(i + idx) % COMMENTS.length],
      });
    });
  }
  return rows;
}

async function upsert(rows) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/reviews?on_conflict=employee_id,month`, {
    method: "POST",
    signal: AbortSignal.timeout(30_000),
    headers: {
      apikey: SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase responded ${res.status}: ${text.slice(0, 400)}`);
  }
}

const rows = buildRows();
console.log(`Seeding ${rows.length} reviews for months: ${MONTHS.join(", ")}`);

try {
  await upsert(rows);
} catch (error) {
  console.error(`✗ Seed failed — ${error.message}`);
  console.error("  Check that the `reviews` table exists and the keys in .env.local are valid.");
  process.exit(1);
}

const perMonth = {};
for (const row of rows) perMonth[row.month] = (perMonth[row.month] || 0) + 1;
console.log("✓ Done. Reviews per month:");
for (const month of Object.keys(perMonth).sort().reverse()) {
  console.log(`   ${month}: ${perMonth[month]}`);
}
console.log(`   pending this month: ${EMPLOYEE_COUNT - (perMonth[MONTHS[0]] || 0)} employees`);
console.log("Demo logins: vikram.shetty@crystal.in / priya.nair@crystal.in — password demo1234");
