import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";

/**
 * Server-side RBAC guard for the whole /admin section.
 * The API routes enforce ADMIN independently - this is UX, not security.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/admin");
  if ((session.user as { role?: string }).role !== "ADMIN") redirect("/dashboard");
  return <>{children}</>;
}
