import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import LoginClient from "./LoginClient";

export const dynamic = "force-dynamic";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string };
}) {
  const user = await getUser();
  if (user) redirect(user.role === "manager" ? "/manager" : "/employee");

  const next =
    typeof searchParams.next === "string" && searchParams.next.startsWith("/")
      ? searchParams.next
      : null;

  return <LoginClient next={next} />;
}
