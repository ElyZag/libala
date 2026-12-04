import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { SignOut } from "@/components/auth-form";
import { requireUser } from "@/lib/auth";
import "./admin.css";

export const metadata: Metadata = { title: "Espace des mariés", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return <div className="admin"><header className="admin-header wrap"><Brand /><nav aria-label="Espace privé">
    <Link href="/espace">Mes mariages</Link><SignOut />
  </nav></header>{children}</div>;
}
