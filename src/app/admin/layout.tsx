import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { signOut } from "@/app/(auth)/actions";
import { Icon } from "@/components/ui/icon";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "admin") redirect("/home");

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b border-border bg-surface px-4">
        <span className="font-bold tracking-tight">Sewa Admin</span>
        <nav className="flex items-center gap-4 overflow-x-auto text-sm">
          {[
            ["/admin", "Money"],
            ["/admin/payouts", "Payouts"],
            ["/admin/refunds", "Refunds"],
            ["/admin/nic", "NIC"],
            ["/admin/sellers", "Sellers"],
            ["/admin/companies", "Companies"],
            ["/admin/prices", "Prices"],
            ["/admin/boosts", "Boosts"],
            ["/admin/settings", "Switches"],
            ["/admin/audit", "Log"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="whitespace-nowrap text-muted-foreground hover:text-foreground">
              {label}
            </Link>
          ))}
        </nav>
        <form action={signOut} className="ml-auto">
          <button
            type="submit"
            aria-label="Sign out"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-surface-muted"
          >
            <Icon name="logout" />
          </button>
        </form>
      </header>
      <main className="mx-auto max-w-4xl p-4">{children}</main>
    </div>
  );
}
