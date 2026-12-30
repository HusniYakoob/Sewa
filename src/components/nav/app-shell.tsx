import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { BottomNav } from "@/components/nav/bottom-nav";
import { TopBar } from "@/components/nav/top-bar";
import { PageFrame } from "@/components/nav/page-frame";
import { ViewerProvider } from "@/components/nav/viewer";
import { GuestBar, GuestProvider } from "@/components/nav/guest";
import { Icon } from "@/components/ui/icon";
import { maintenanceMessage } from "@/lib/server/settings";
import { getDictionary } from "@/i18n/server";
import { PushSetup } from "@/components/push-setup";

/**
 * The app around every signed-in page: the computer logo bar, the page
 * column and the tab bar, after the account checks (suspended, console
 * team, unfinished sign-up) and the console's maintenance switch.
 *
 * With allowGuests (public service and seller pages), a visitor with no
 * account sees the page too, under a bar with Sign In and Sign Up.
 */
export async function AppShell({ children, allowGuests = false }: { children: React.ReactNode; allowGuests?: boolean }) {
  // Fetched together, not one after another (each trip to the database counts).
  const [profile, paused, t] = await Promise.all([getCurrentProfile(), maintenanceMessage(), getDictionary()]);
  if (!profile && !allowGuests) redirect("/welcome");
  if (profile) {
    // A suspended account (console, Users) sees only the Suspended screen.
    if ((profile as { banned_at?: string | null }).banned_at) redirect("/banned");
    if (profile.role === "admin") redirect("/admin");
    if (!profile.onboarding_completed) redirect("/choose-role");
  }

  // Maintenance mode (console switch): every screen shows this instead.
  if (paused) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-8 text-center">
        <Icon name="construction" className="text-4xl text-foreground" />
        <h1 className="mt-4 text-[28px]">{t.maintenance.title}</h1>
        <p className="mt-2 max-w-[300px] text-sm leading-relaxed text-muted-foreground">{t.maintenance.body}</p>
      </main>
    );
  }

  if (!profile) {
    return (
      <div className="flex min-h-dvh flex-col bg-background">
        <GuestBar />
        <GuestProvider>
          <PageFrame noTabBar>{children}</PageFrame>
        </GuestProvider>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background pt-[env(safe-area-inset-top)] sm:pt-0">
      <TopBar context={profile.active_context} name={profile.full_name} avatarUrl={profile.avatar_url} />
      <ViewerProvider value={{ name: profile.full_name, avatarUrl: profile.avatar_url }}>
        <PageFrame>{children}</PageFrame>
      </ViewerProvider>
      <BottomNav context={profile.active_context} words={t.nav} />
      <PushSetup />
    </div>
  );
}
