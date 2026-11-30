import { redirect } from "next/navigation";
import { getSession } from "@/lib/server/auth";

export default async function ResponderLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role === "volunteer") redirect("/volunteer");
  if (user.role === "reporter") redirect("/user");
  return <>{children}</>;
}
