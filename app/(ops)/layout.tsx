import { redirect } from "next/navigation";
import { getSession } from "@/lib/server/auth";
import { Shell } from "@/components/ops/shell";

export default async function OpsLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role === "volunteer") redirect("/volunteer");
  return <Shell user={user}>{children}</Shell>;
}
