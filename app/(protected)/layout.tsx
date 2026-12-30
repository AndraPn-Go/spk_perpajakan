import type { ReactNode } from "react";
import AppShell from "@/components/AppShell";
import { requirePageUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { user } = await requirePageUser();

  return <AppShell user={user}>{children}</AppShell>;
}
