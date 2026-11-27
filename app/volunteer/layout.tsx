import { redirect } from "next/navigation";
import { getSession } from "@/lib/server/auth";

export default async function VolunteerLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== "volunteer") redirect("/command-center");
  return <>{children}</>;
}
