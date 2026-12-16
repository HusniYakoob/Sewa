import Link from "next/link";
import { getCurrentProfile, getCurrentSellerProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/(auth)/actions";
import { AppHeader } from "@/components/nav/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ModeSwitch } from "./mode-switch";
import { getDictionary } from "@/i18n/server";
import { fill, slAddMonths, slDayKey, slDayStart } from "@/i18n/format";

type MenuKey =
  | "myBookings"
  | "saved"
  | "company"
  | "language"
  | "help"
  | "businessProfile"
  | "workingHours"
  | "serviceAds"
  | "bankDetails"
  | "verification"
  | "messages"
  | "notifications"
  | "settings";

const BUYER_MENU: { href: string; icon: string; label: MenuKey }[] = [
  { href: "/bookings", icon: "event", label: "myBookings" },
  { href: "/chats", icon: "chat", label: "messages" },
  { href: "/notifications", icon: "notifications", label: "notifications" },
  { href: "/saved", icon: "favorite", label: "saved" },
  { href: "/company", icon: "apartment", label: "company" },
  { href: "/settings/language", icon: "translate", label: "language" },
  { href: "/settings", icon: "settings", label: "settings" },
  { href: "/help", icon: "help", label: "help" },
];

const SELLER_MENU: { href: string; icon: string; label: MenuKey }[] = [
  { href: "/seller-profile", icon: "storefront", label: "businessProfile" },
  { href: "/seller-profile/hours", icon: "schedule", label: "workingHours" },
  { href: "/services", icon: "campaign", label: "serviceAds" },
  { href: "/earnings/bank", icon: "account_balance", label: "bankDetails" },
  { href: "/verify-nic", icon: "verified_user", label: "verification" },
  { href: "/chats", icon: "chat", label: "messages" },
  { href: "/notifications", icon: "notifications", label: "notifications" },
  { href: "/settings/language", icon: "translate", label: "language" },
  { href: "/settings", icon: "settings", label: "settings" },
  { href: "/help", icon: "help", label: "help" },
];

export default async function AccountPage() {
  const t = await getDictionary();
  const signOutAsk = { title: t.ask.signOut.title, body: t.ask.signOut.body, confirmLabel: t.ask.signOut.ok };
  const profile = await getCurrentProfile();
  const seller = profile?.role === "seller" || profile?.active_context === "seller"
    ? await getCurrentSellerProfile()
    : null;
  const supabase = await createClient();
  const hasSeller = Boolean(seller);
  const selling = profile?.active_context === "seller" && hasSeller;

  let monthEarnings = 0;
  if (selling && seller) {
    // The month as Sri Lanka counts it, whatever clock the server keeps.
    const monthStart = slDayStart(slAddMonths(slDayKey(), 0));
    const { data: rows } = await supabase
      .from("wallet_entries")
      .select("amount")
      .eq("seller_id", seller.id)
      .eq("type", "earning")
      .gte("created_at", monthStart.toISOString());
    monthEarnings = (rows ?? []).reduce((s, r) => s + Number(r.amount), 0);
  }

  let planName = "Starter";
  let planKey = "starter";
  if (seller?.plan_id) {
    const { data: plan } = await supabase.from("plans").select("name, key").eq("id", seller.plan_id).maybeSingle();
    planName = plan?.name ?? planName;
    planKey = plan?.key ?? planKey;
  }

  const location = seller?.service_areas?.[0];
  const menu = selling ? SELLER_MENU : BUYER_MENU;

  return (
    <div>
      <AppHeader title={t.account.home.title} backHref="/home" backLabel={t.nav.home} />

      {/* Computer: the profile card on the left, the menu on the right. */}
      <div className="px-5 pt-4 lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-10 lg:pt-8">
        <div className="lg:sticky lg:top-[100px]">
          <section className="card-texture rounded-xl border border-border p-2.5 lg:p-3.5">
            <div className="flex items-center gap-3">
              <Avatar avatarUrl={profile?.avatar_url} name={profile?.full_name} size="lg" className="texture-ring ml-1" />
              <div className="texture-plate flex min-w-0 flex-1 items-start gap-2 p-3">
              <div className="min-w-0 flex-1">
                <h2 className="flex items-center gap-1.5 text-[19px]">
                  <span className="min-w-0 break-words">{profile?.full_name || t.account.home.you}</span>
                  {selling && seller?.nic_verified ? (
                    <Icon name="verified" className="text-base text-success" />
                  ) : null}
                </h2>
                {profile?.email ? (
                  <p className="mt-1 break-all text-xs text-muted-foreground">{profile.email}</p>
                ) : null}
                <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                  <span>
                    {selling ? planName : t.account.home.buyer}
                    {location ? ` · ${location}` : ""}
                  </span>
                  {selling && seller ? (
                    <span className="inline-flex items-center gap-0.5 text-foreground">
                      <Icon name="star" filled className="text-[13px]" />
                      {seller.total_reviews > 0 ? Number(seller.rating).toFixed(1) : t.browse.card.newSeller}
                    </span>
                  ) : null}
                </p>
              </div>
              <Link
                href="/account/edit"
                aria-label={t.account.edit.title}
                title={t.account.edit.title}
                className={buttonVariants({ variant: "secondary", size: "icon", className: "self-start" })}
              >
                <Icon name="edit" className="text-[18px]" />
              </Link>
              </div>
            </div>
            {profile?.role !== "admin" ? (
              <div className="mt-2.5">
                <ModeSwitch
                  mode={selling ? "seller" : "buyer"}
                  hasSeller={hasSeller}
                  labels={{
                    group: t.account.home.mode,
                    buying: t.account.home.buying,
                    selling: t.account.home.selling,
                  }}
                />
              </div>
            ) : null}
          </section>

          {selling ? (
            <div className="mt-3 grid grid-cols-3 gap-2">
              <StatChip value={Math.round(monthEarnings).toLocaleString("en-LK")} label={t.account.home.statMonth} />
              <StatChip value={String(seller?.total_bookings ?? 0)} label={t.account.home.statJobs} />
              <StatChip
                value={seller && seller.total_reviews > 0 ? Number(seller.rating).toFixed(1) : t.browse.card.newSeller}
                label={t.account.home.statRating}
              />
            </div>
          ) : null}

          <form action={signOut} className="mt-4 hidden lg:block">
            <Button type="submit" variant="outline" block className="text-danger" confirm={signOutAsk}>
              <Icon name="logout" />
              {t.account.home.signOut}
            </Button>
          </form>
        </div>

        <nav
          aria-label={t.account.home.title}
          className="mt-4 border-t border-border lg:mt-0 lg:grid lg:grid-cols-2 lg:gap-x-8"
        >
          {!hasSeller ? (
            <MenuRow
              href="/become-seller"
              icon="handyman"
              title={t.account.home.becomeSeller}
              note={t.account.home.becomeSellerNote}
            />
          ) : (
            <MenuRow
              href="/plans"
              icon={planKey && planKey !== "starter" ? "crown" : "workspace_premium"}
              title={fill(t.account.home.plan, { plan: planName })}
              note={t.account.home.managePlan}
            />
          )}
          {menu.map((m) => (
            <MenuRow
              key={m.href}
              href={m.href}
              icon={m.icon}
              title={t.account.menu[m.label]}
              note={t.account.menuNote[m.label]}
            />
          ))}
        </nav>

        <form action={signOut} className="mt-6 lg:hidden">
          <Button type="submit" variant="outline" block className="text-danger" confirm={signOutAsk}>
            <Icon name="logout" />
            {t.account.home.signOut}
          </Button>
        </form>
      </div>
    </div>
  );
}

/** A Design V2 list row: icon tile, bold label, muted second line, chevron. */
function MenuRow({ href, icon, title, note }: { href: string; icon: string; title: string; note: string }) {
  return (
    <Link
      href={href}
      className="flex min-h-[55px] items-center gap-[11px] border-b border-border py-[11px] transition-colors hover:bg-formula"
    >
      <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
        <Icon name={icon} className="text-[17px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold leading-snug">{title}</span>
        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{note}</span>
      </span>
      <Icon name="chevron_right" className="text-[15px]" />
    </Link>
  );
}

function StatChip({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col justify-between gap-1 rounded-xl bg-surface-muted p-3">
      <p className="text-[11px] leading-snug text-muted-foreground">{label}</p>
      <p className="text-[20px] font-extrabold leading-tight tracking-tight">{value}</p>
    </div>
  );
}
