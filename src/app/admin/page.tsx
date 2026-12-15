import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { moneyView } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { Notice, PageTitle, RowItem, SectionTitle } from "./ui";

/** Every console area, as tiles on the home page. */
const AREAS: { href: string; label: string; icon: string; sub: string }[] = [
  { href: "/admin/money", label: "Money", icon: "account_balance", sub: "Balances, profit and statements" },
  { href: "/admin/bookings", label: "Bookings", icon: "event", sub: "Find a job, cancel or mark done" },
  { href: "/admin/payouts", label: "Payouts", icon: "payments", sub: "Pay sellers each run" },
  { href: "/admin/refunds", label: "Refunds", icon: "currency_exchange", sub: "Refunds and disputes" },
  { href: "/admin/ads", label: "Ads", icon: "campaign", sub: "Review new and edited ads" },
  { href: "/admin/categories", label: "Categories", icon: "category", sub: "Services and service types" },
  { href: "/admin/nic", label: "NIC Checks", icon: "badge", sub: "Verify seller identity" },
  { href: "/admin/sellers", label: "Sellers", icon: "storefront", sub: "Pause or ban sellers" },
  { href: "/admin/users", label: "Users", icon: "group", sub: "Find and ban accounts" },
  { href: "/admin/companies", label: "Companies", icon: "apartment", sub: "Approve company accounts" },
  { href: "/admin/prices", label: "Prices", icon: "receipt_long", sub: "Fees and price limits" },
  { href: "/admin/boosts", label: "Boosts", icon: "trending_up", sub: "Paid ad boosts" },
  { href: "/admin/words", label: "Words", icon: "block", sub: "Words the app refuses" },
  { href: "/admin/places", label: "Places", icon: "location_on", sub: "Match typed areas to places" },
  { href: "/admin/settings", label: "Switches", icon: "tune", sub: "Turn features on and off" },
  { href: "/admin/audit", label: "Log", icon: "history", sub: "Everything admins did" },
];

export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");
  const { admin } = ctx;

  const [m, nic, ads, reports] = await Promise.all([
    moneyView(admin),
    admin.from("nic_verifications").select("user_id", { count: "exact", head: true }).eq("status", "pending"),
    admin
      .from("services")
      .select("id", { count: "exact", head: true })
      .eq("review_status", "pending")
      .is("deleted_at", null),
    admin.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
  ]);

  const queues = [
    { label: "Refunds to send", count: m.refundsToSendCount, href: "/admin/refunds", icon: "payments" },
    { label: "Open disputes", count: m.disputesOpenCount, href: "/admin/refunds", icon: "flag" },
    { label: "NIC checks", count: nic.count ?? 0, href: "/admin/nic", icon: "badge" },
    { label: "Ads to review", count: ads.count ?? 0, href: "/admin/ads", icon: "campaign" },
    { label: "Open reports", count: reports.count ?? 0, href: "/admin/audit", icon: "report" },
  ];
  const waiting = queues.reduce((n, q) => n + q.count, 0);

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle
        back={null}
        sub={waiting ? `${waiting} ${waiting === 1 ? "thing needs" : "things need"} you.` : "Nothing is waiting for you."}
      >
        Admin Home
      </PageTitle>

      <Card className="px-[15px] py-1">
        <ul className="[&>li:last-child>*]:border-b-0">
          {queues.map((q) => (
            <li key={q.label}>
              <RowItem
                href={q.href}
                icon={q.icon}
                title={q.label}
                end={
                  <span
                    className={cn(
                      "inline-flex min-w-8 justify-center rounded-full px-2.5 py-1 text-[13px] font-extrabold tabular-nums",
                      q.count ? "bg-brand text-brand-foreground" : "bg-surface-muted text-muted-foreground",
                    )}
                  >
                    {q.count}
                  </span>
                }
              />
            </li>
          ))}
        </ul>
      </Card>

      <SectionTitle>Money</SectionTitle>
      <Link href="/admin/money" className="block rounded-2xl">
        <Card className="grid grid-cols-1 gap-4 p-[15px] hover:bg-formula sm:grid-cols-2">
          <div>
            <p className="text-[13px] font-bold text-muted-foreground">Profit ready to move</p>
            <p className="mt-1 font-display text-[29px] font-extrabold tabular-nums">{formatLKR(m.profitReady)}</p>
          </div>
          <div>
            <p className="text-[13px] font-bold text-muted-foreground">Owed to sellers</p>
            <p className="mt-1 font-display text-[29px] font-extrabold tabular-nums">{formatLKR(m.owedToSellers)}</p>
          </div>
          <p className="flex items-center gap-1 text-[13px] font-extrabold sm:col-span-2">
            See All Money <Icon name="chevron_right" className="text-[17px]" />
          </p>
        </Card>
      </Link>

      <SectionTitle>All Areas</SectionTitle>
      <ul className="grid grid-cols-2 gap-[9px] sm:grid-cols-3">
        {AREAS.map((a) => (
          <li key={a.href}>
            <Link
              href={a.href}
              className="flex h-full min-h-[104px] flex-col gap-2 rounded-2xl border border-border bg-card p-[13px] hover:bg-formula"
            >
              <span className="flex h-[37px] w-[37px] items-center justify-center rounded-lg bg-surface-muted">
                <Icon name={a.icon} className="text-[17px]" />
              </span>
              <span className="font-extrabold">{a.label}</span>
              <span className="text-xs leading-snug text-muted-foreground">{a.sub}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
