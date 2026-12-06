import Link from "next/link";
import { AdminNav } from "./admin-nav";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { signOut } from "@/app/(auth)/actions";
import { Icon } from "@/components/ui/icon";
import { Logo } from "@/components/brand/logo";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "admin") redirect("/home");

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex min-h-[68px] max-w-[1000px] items-center gap-3 px-5 sm:px-6">
          <Link href="/admin" aria-label="Sewa Admin Home" className="inline-flex min-h-11 items-center">
            <Logo size={26} />
          </Link>
          <span className="rounded-[5px] bg-surface-muted px-[7px] py-[3px] text-[11px] font-extrabold uppercase">
            Admin
          </span>
          <form action={signOut} className="ml-auto">
            <button
              type="submit"
              aria-label="Sign out"
              className="inline-flex h-11 w-11 items-center justify-center rounded-[9px] bg-surface-muted hover:bg-hover"
            >
              <Icon name="logout" className="text-lg" />
            </button>
          </form>
        </div>
        <nav aria-label="Admin" className="mx-auto max-w-[1000px] px-5 pb-3 sm:px-6">
          <AdminNav />
        </nav>
      </header>
      <main className="mx-auto max-w-[1000px] px-5 pb-16 pt-6 sm:px-6 sm:pt-8">{children}</main>
    </div>
  );
}
