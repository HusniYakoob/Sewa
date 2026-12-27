import Link from "next/link";
import { getCurrentProfile, getCurrentSellerProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/(auth)/actions";
import { AppHeader } from "@/components/nav/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { ModeSwitch } from "./mode-switch";
import { getDictionary } from "@/i18n/server";
import { fill, slAddMonths, slDayKey, slDayStart } from "@/i18n/format";
import type { Dictionary } from "@/i18n/dictionaries";
import { MarqueeText } from "@/components/ui/marquee-text";
import { formatLKR } from "@/lib/pricing";

type MenuKey =
  | "myBookings"
  | "myTasks"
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

type Row = {
  href: string;
  icon: string;
  label: (t: Dictionary) => string;
  note?: (t: Dictionary) => string;
};
type Group = { title: (t: Dictionary) => string; rows: Row[] };

const menu = (key: MenuKey) => ({
  label: (t: Dictionary) => t.account.menu[key],
  note: (t: Dictionary) => t.account.menuNote[key],
});

/** Support and the policies, the same for buyers and sellers. */
const SUPPORT: Group = {
  title: (t) => t.account.home.groupSupport,
  rows: [
    { href: "/help", icon: "help", ...menu("help") },
    { href: "/privacy", icon: "lock", label: (t) => t.account.help.privacy },
    { href: "/terms", icon: "gavel", label: (t) => t.account.help.terms },
    {
      href: "/refund-policy",
      icon: "payments",
      label: (t) => t.account.help.refundPolicy,
    },
  ],
};

const PREFERENCES: Group = {
  title: (t) => t.account.home.groupPreferences,
  rows: [
    { href: "/notifications", icon: "notifications", ...menu("notifications") },
    { href: "/settings/language", icon: "translate", ...menu("language") },
    { href: "/settings", icon: "settings", ...menu("settings") },
  ],
};

/** Buying: what you booked and posted first, then the account, then the rest (as Crossed groups Profile). */
function buyerGroups(hasSeller: boolean, credit: number): Group[] {
  return [
    {
      title: (t) => t.account.home.groupActivity,
      rows: [
        { href: "/bookings", icon: "event", ...menu("myBookings") },
        { href: "/tasks", icon: "task_alt", ...menu("myTasks") },
        { href: "/chats", icon: "chat", ...menu("messages") },
        { href: "/saved", icon: "favorite", ...menu("saved") },
        {
          href: "/reminders",
          icon: "repeat",
          label: (t: Dictionary) => t.credit.menuReminders,
          note: (t: Dictionary) => t.credit.menuRemindersNote,
        },
      ],
    },
    {
      title: (t) => t.account.home.groupAccount,
      rows: [
        ...(hasSeller
          ? []
          : [
              {
                href: "/become-seller",
                icon: "handyman",
                label: (t: Dictionary) => t.account.home.becomeSeller,
                note: (t: Dictionary) => t.account.home.becomeSellerNote,
              },
            ]),
        {
          href: "/credit",
          icon: "wallet",
          label: (t: Dictionary) => t.credit.menuCredit,
          note: (t: Dictionary) =>
            credit > 0 ? fill(t.credit.menuCreditNote, { amount: formatLKR(credit) }) : t.credit.menuCreditNone,
        },
        {
          href: "/invite",
          icon: "redeem",
          label: (t: Dictionary) => t.credit.menuInvite,
          note: (t: Dictionary) => t.credit.menuInviteNote,
        },
        { href: "/company", icon: "apartment", ...menu("company") },
      ],
    },
    PREFERENCES,
    SUPPORT,
  ];
}

/** Selling: the business first, then messages, preferences and support. */
function sellerGroups(planTitle: string, premium: boolean): Group[] {
  return [
    {
      title: (t) => t.account.home.groupBusiness,
      rows: [
        {
          href: "/seller-profile",
          icon: "storefront",
          ...menu("businessProfile"),
        },
        { href: "/services", icon: "campaign", ...menu("serviceAds") },
        {
          href: "/plans",
          icon: premium ? "crown" : "workspace_premium",
          label: () => planTitle,
          note: (t) => t.account.home.managePlan,
        },
        {
          href: "/earnings/bank",
          icon: "account_balance",
          ...menu("bankDetails"),
        },
        { href: "/verify-nic", icon: "verified_user", ...menu("verification") },
      ],
    },
    {
      title: (t) => t.account.home.groupActivity,
      rows: [{ href: "/chats", icon: "chat", ...menu("messages") }],
    },
    PREFERENCES,
    SUPPORT,
  ];
}

export default async function AccountPage() {
  const t = await getDictionary();
  const signOutAsk = {
    title: t.ask.signOut.title,
    body: t.ask.signOut.body,
    confirmLabel: t.ask.signOut.ok,
  };
  const profile = await getCurrentProfile();
  const seller =
    profile?.role === "seller" || profile?.active_context === "seller"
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
    const { data: plan } = await supabase
      .from("plans")
      .select("name, key")
      .eq("id", seller.plan_id)
      .maybeSingle();
    planName = plan?.name ?? planName;
    planKey = plan?.key ?? planKey;
  }

  const location = seller?.service_areas?.[0];
  const groups = selling
    ? sellerGroups(
        fill(t.account.home.plan, { plan: planName }),
        Boolean(planKey && planKey !== "starter"),
      )
    : buyerGroups(hasSeller, Number((await supabase.rpc("my_credit")).data ?? 0));

  return (
    <div>
      <AppHeader
        title={t.account.home.title}
        backHref="/home"
        backLabel={t.nav.home}
      />

      {/* Computer: the profile card on the left, the menu on the right. */}
      <div className="px-5 pt-4 lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-10 lg:pt-8">
        <div className="lg:sticky lg:top-[100px]">
          <section className="card-texture rounded-xl border border-border p-2.5 lg:p-3.5">
            <div className="texture-plate plate-cut flex items-center gap-3 py-3 pl-3 pr-[14px] [--cut-r:26px] [--cut-x:36px]">
              <Avatar
                avatarUrl={profile?.avatar_url}
                name={profile?.full_name}
                size="lg"
                className="photo-ring"
              />
              <div className="min-w-0 flex-1">
                <h2 className="flex items-center gap-1.5 text-[19px]">
                  <span className="min-w-0 break-words">
                    {profile?.full_name || t.account.home.you}
                  </span>
                  {selling && seller?.nic_verified ? (
                    <Icon name="verified" className="text-base text-success" />
                  ) : null}
                </h2>
                {profile?.email ? (
                  <p className="mt-1 break-all text-xs text-muted-foreground">
                    {profile.email}
                  </p>
                ) : null}
                <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                  <span>
                    {selling ? planName : t.account.home.buyer}
                    {location ? ` · ${location}` : ""}
                  </span>
                  {selling && seller ? (
                    <span className="inline-flex items-center gap-0.5 text-foreground">
                      <Icon name="star" filled className="star-on text-[13px]" />
                      {seller.total_reviews > 0
                        ? Number(seller.rating).toFixed(1)
                        : t.browse.card.newSeller}
                    </span>
                  ) : null}
                </p>
              </div>
              <Link
                href="/account/edit"
                aria-label={t.account.edit.title}
                title={t.account.edit.title}
                className={cn(
                  buttonVariants({ variant: "secondary", size: "icon" }),
                  "border-2 bg-surface",
                )}
              >
                <Icon name="edit" className="text-[18px]" />
              </Link>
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
              <StatChip
                value={Math.round(monthEarnings).toLocaleString("en-LK")}
                label={t.account.home.statMonth}
              />
              <StatChip
                value={String(seller?.total_bookings ?? 0)}
                label={t.account.home.statJobs}
              />
              <StatChip
                value={
                  seller && seller.total_reviews > 0
                    ? Number(seller.rating).toFixed(1)
                    : t.browse.card.newSeller
                }
                label={t.account.home.statRating}
              />
            </div>
          ) : null}

          <form action={signOut} className="mt-4 hidden lg:block">
            <Button
              type="submit"
              variant="outline"
              block
              className="text-danger"
              confirm={signOutAsk}
            >
              <Icon name="logout" />
              {t.account.home.signOut}
            </Button>
          </form>
        </div>

        <nav
          aria-label={t.account.home.title}
          className="mt-6 flex flex-col gap-5 lg:mt-0"
        >
          {groups.map((g) => (
            <section key={g.title(t)}>
              <h2 className="px-1 text-[11px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
                {g.title(t)}
              </h2>
              <div className="mt-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
                {g.rows.map((r) => (
                  <MenuRow
                    key={r.href}
                    href={r.href}
                    icon={r.icon}
                    title={r.label(t)}
                    note={r.note?.(t)}
                  />
                ))}
              </div>
            </section>
          ))}
        </nav>

        <form action={signOut} className="mt-6 pb-6 lg:hidden">
          <Button
            type="submit"
            variant="outline"
            block
            className="text-danger"
            confirm={signOutAsk}
          >
            <Icon name="logout" />
            {t.account.home.signOut}
          </Button>
        </form>
      </div>
    </div>
  );
}

/** One row in a group: icon tile, bold label, an optional muted line, chevron. */
function MenuRow({
  href,
  icon,
  title,
  note,
}: {
  href: string;
  icon: string;
  title: string;
  note?: string;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-[56px] items-center gap-[11px] px-3.5 py-2.5 transition-colors hover:bg-hover"
    >
      <span className="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-lg bg-surface-muted">
        <Icon name={icon} className="text-[16px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-extrabold leading-snug">
          {title}
        </span>
        {note ? (
          <MarqueeText className="mt-0.5 text-xs leading-snug text-muted-foreground">
            {note}
          </MarqueeText>
        ) : null}
      </span>
      <Icon
        name="chevron_right"
        className="text-[15px] text-muted-foreground"
      />
    </Link>
  );
}

function StatChip({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col justify-between gap-1 rounded-xl bg-surface-muted p-3">
      <p className="text-[11px] leading-snug text-muted-foreground">{label}</p>
      <p className="text-[20px] font-extrabold leading-tight tracking-tight">
        {value}
      </p>
    </div>
  );
}
