import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { BottomNav } from "@/components/nav/bottom-nav";
import { TopBar } from "@/components/nav/top-bar";
import { PageTransition } from "@/components/nav/page-transition";
import { Icon } from "@/components/ui/icon";
import { maintenanceMessage } from "@/lib/server/settings";
import { getDictionary } from "@/i18n/server";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Fetched together, not one after another (each trip to the database counts).
  const [profile, paused, t] = await Promise.all([
    getCurrentProfile(),
    maintenanceMessage(),
    getDictionary(),
  ]);
  if (!profile) redirect("/welcome");
  if (profile.role === "admin") redirect("/admin");
  if (!profile.onboarding_completed) redirect("/choose-role");

  // Maintenance mode (console switch): every screen shows this instead.
  if (paused) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-8 text-center">
        <Icon name="construction" className="text-4xl text-foreground" />
        <h1 className="mt-4 text-[28px]">{t.maintenance.title}</h1>
        <p className="mt-2 max-w-[300px] text-sm leading-relaxed text-muted-foreground">
          {t.maintenance.body}
        </p>
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background pt-[env(safe-area-inset-top)] sm:pt-0">
      <TopBar context={profile.active_context} />
      <div className="mx-auto w-full max-w-md flex-1 pb-[calc(76px+max(12px,env(safe-area-inset-bottom))+20px)] sm:max-w-xl">
        <PageTransition>{children}</PageTransition>
      </div>
      <BottomNav context={profile.active_context} words={t.nav} />
    </div>
  );
}
