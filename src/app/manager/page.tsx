import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import ManagerDashboard from "@/components/ManagerDashboard";

export const dynamic = "force-dynamic";

export const metadata = { title: "Manager dashboard" };

export default async function ManagerPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role !== "manager") redirect("/employee");

  return (
    <AppShell user={{ id: user.id, name: user.name, role: user.role }}>
      <ManagerDashboard />
    </AppShell>
  );
}
