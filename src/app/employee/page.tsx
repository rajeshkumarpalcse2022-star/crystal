import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { fetchEmployeeReviews, type Review } from "@/lib/reviews";
import AppShell from "@/components/AppShell";
import EmployeeDashboard from "@/components/EmployeeDashboard";

export const dynamic = "force-dynamic";

export const metadata = { title: "My reviews" };

export default async function EmployeePage() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role !== "employee") redirect("/manager");

  let reviews: Review[] = [];
  let loadError: string | null = null;
  try {
    reviews = await fetchEmployeeReviews(user.id);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load your reviews.";
  }

  return (
    <AppShell user={{ id: user.id, name: user.name, role: user.role }}>
      <EmployeeDashboard name={user.name} reviews={reviews} loadError={loadError} />
    </AppShell>
  );
}
