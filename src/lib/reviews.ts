import { supabaseRest } from "./supabase";

export interface Review {
  id: string;
  employee_id: string;
  month: string;
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
  created_at: string;
}

export interface ReviewInput {
  employee_id: string;
  month: string;
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
}

/** All reviews for one month, keyed by employee id. */
export async function fetchReviewsForMonth(month: string): Promise<Review[]> {
  const rows = await supabaseRest<Review[]>(
    `reviews?month=eq.${encodeURIComponent(month)}&select=*`
  );
  return rows;
}

/** One employee's review for one month (or null). */
export async function fetchReview(employeeId: string, month: string): Promise<Review | null> {
  const rows = await supabaseRest<Review[]>(
    `reviews?employee_id=eq.${encodeURIComponent(employeeId)}&month=eq.${encodeURIComponent(
      month
    )}&select=*&limit=1`
  );
  return rows[0] ?? null;
}

/** Full timeline for one employee, newest month first. */
export async function fetchEmployeeReviews(employeeId: string): Promise<Review[]> {
  const rows = await supabaseRest<Review[]>(
    `reviews?employee_id=eq.${encodeURIComponent(employeeId)}&select=*&order=month.desc`
  );
  return rows;
}

/** Insert or update (unique constraint on employee_id + month). */
export async function upsertReview(input: ReviewInput): Promise<Review> {
  const rows = await supabaseRest<Review[]>(`reviews?on_conflict=employee_id,month`, {
    method: "POST",
    body: [input],
    headers: {
      Prefer: "resolution=merge-duplicates, return=representation",
    },
  });
  if (!rows || rows.length === 0) throw new Error("Supabase returned no row after save");
  return rows[0];
}
