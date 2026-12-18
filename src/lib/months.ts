import { MONTH_RE } from "./validation";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function currentMonth(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/** Last `count` months (including the current one), newest first. */
export function recentMonths(count: number, from: Date = new Date()): string[] {
  const months: string[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  for (let i = 0; i < count; i += 1) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, "0");
    months.push(`${y}-${m}`);
    cursor.setMonth(cursor.getMonth() - 1);
  }
  return months;
}

export function formatMonth(month: string): string {
  if (!MONTH_RE.test(month)) return month;
  const [y, m] = month.split("-");
  return `${MONTH_NAMES[Number(m) - 1]} ${y}`;
}

export function shortMonth(month: string): string {
  if (!MONTH_RE.test(month)) return month;
  const [, m] = month.split("-");
  return MONTH_NAMES[Number(m) - 1].slice(0, 3);
}
