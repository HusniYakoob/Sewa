import { StateNote } from "@/components/ui/state-artwork";
import { createClient } from "@/lib/supabase/server";
import { getMyCompany } from "@/lib/server/company";
import { isOn } from "@/lib/server/settings";
import { getDictionary, getLocale } from "@/i18n/server";
import { dateTag, fill } from "@/i18n/format";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { createAdminClient } from "@/lib/supabase/admin";
import { CompanyApplyForm, AddMemberForm } from "./forms";
import { removeCompanyMember } from "./actions";
import { FieldLabel, Input } from "@/components/ui/input";

/**
 * Company accounts: a business applies once, Sewa checks the registration,
 * then its admins add staff. Staff can mark bookings as company bookings, and
 * company admins see every company booking and a monthly statement.
 */
export default async function CompanyPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month: monthParam } = await searchParams;
  const [locale, t] = await Promise.all([getLocale(), getDictionary()]);
  const formatDay = (d: string) =>
    new Date(d).toLocaleDateString(dateTag(locale), {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Colombo",
    });
  const company = await getMyCompany();
  const enabled = await isOn("corporate");

  if (!company) {
    return (
      <div>
        <AppHeader
          title={t.account.company.title}
          subtitle={t.account.company.intro}
          backHref="/account"
          backLabel={t.nav.account}
        />
        <div className="px-5 pt-2">
          {enabled ? (
            <CompanyApplyForm />
          ) : (
            <p className="mt-4 rounded-xl bg-surface-muted p-3.5 text-sm font-semibold">
              {t.common.paused.corporate}
            </p>
          )}
        </div>
      </div>
    );
  }

  const isAdmin = company.myRole === "owner" || company.myRole === "admin";
  const month = /^\d{4}-\d{2}$/.test(monthParam ?? "") ? (monthParam as string) : new Date().toISOString().slice(0, 7);
  const start = new Date(`${month}-01T00:00:00+05:30`);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);

  const supabase = await createClient();
  const [{ data: memberRows }, { data: bookingRows }] = await Promise.all([
    supabase.from("company_members").select("user_id, role").eq("company_id", company.id),
    isAdmin
      ? supabase
          .from("bookings")
          .select("id, status, scheduled_at, total_charged, buyer_id, service:services(title)")
          .eq("company_id", company.id)
          .gte("scheduled_at", start.toISOString())
          .lt("scheduled_at", end.toISOString())
          .order("scheduled_at")
      : Promise.resolve({ data: [] }),
  ]);
  const members = (memberRows ?? []) as { user_id: string; role: string }[];
  // Member names come from the server (people outside a booking cannot read each other's profiles).
  const { data: names } = members.length
    ? await createAdminClient().from("profiles").select("id, full_name").in("id", members.map((m) => m.user_id))
    : { data: [] };
  const nameOf = new Map((names ?? []).map((n) => [n.id as string, n.full_name as string]));
  const bookings = (bookingRows ?? []) as unknown as {
    id: string;
    status: string;
    scheduled_at: string;
    total_charged: number;
    buyer_id: string;
    service: { title: string } | null;
  }[];
  const billable = bookings.filter((b) => ["accepted", "arrived", "in_progress", "completed", "disputed"].includes(b.status));
  const total = billable.reduce((t, b) => t + Number(b.total_charged), 0);

  const statusBadge = {
    approved: { variant: "success", label: t.account.company.badgeApproved },
    pending: { variant: "warning", label: t.account.company.badgePending },
    rejected: { variant: "danger", label: t.account.company.badgeRejected },
    suspended: { variant: "danger", label: t.account.company.badgeSuspended },
  } as const;
  const badge = statusBadge[company.status as keyof typeof statusBadge];
  const monthLabel = start.toLocaleDateString(dateTag(locale), {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Colombo",
  });
  const roleLabel = (role: string) =>
    role === "owner" || role === "admin" || role === "staff" ? t.account.company[role] : role;

  return (
    <div>
      <AppHeader title={t.account.company.title} backHref="/account" backLabel={t.nav.account} />
      <div className="px-5 pt-4">
        <section className="rounded-xl border border-border bg-surface p-3.5">
          <h2 className="text-[19px]">{company.name}</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            {company.status === "approved"
              ? fill(t.account.company.active, { company: company.name })
              : company.status === "pending"
                ? t.account.company.pending
                : `${company.status === "suspended" ? t.account.company.suspended : t.account.company.rejected}${company.rejection_reason ? ` ${company.rejection_reason}` : ""}`}
          </p>
          {badge ? (
            <Badge variant={badge.variant} className="mt-2.5">
              {badge.label}
            </Badge>
          ) : null}
        </section>

        <div className={isAdmin ? "mt-3 grid grid-cols-2 gap-2" : "mt-3 grid grid-cols-1 gap-2"}>
          <div className="rounded-xl bg-surface-muted p-3">
            <p className="text-[11px] text-muted-foreground">{t.account.company.people}</p>
            <p className="mt-0.5 text-[22px] font-extrabold tracking-tight">{members.length}</p>
          </div>
          {isAdmin ? (
            <div className="rounded-xl bg-surface-muted p-3">
              <p className="text-[11px] text-muted-foreground">{monthLabel}</p>
              <p className="mt-0.5 text-[22px] font-extrabold tracking-tight">{formatLKR(total)}</p>
            </div>
          ) : null}
        </div>

        <h2 className="mt-7 text-[23px]">{t.account.company.people}</h2>
        <ul className="mt-3 border-t border-border">
          {members.map((m) => (
            <li key={m.user_id} className="flex min-h-[55px] items-center gap-[11px] border-b border-border py-[11px]">
              <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                <Icon name="person" className="text-[17px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold leading-snug">
                  {nameOf.get(m.user_id) || t.account.company.member}
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{roleLabel(m.role)}</span>
              </span>
              {isAdmin && m.role !== "owner" ? (
                <form action={removeCompanyMember}>
                  <input type="hidden" name="user_id" value={m.user_id} />
                  <Button
                    type="submit"
                    variant="ghost"
                    size="sm"
                    className="min-h-11 text-danger"
                    confirm={{
                      level: 2,
                      tone: "danger",
                      title: t.ask.companyRemove.title,
                      body: `${nameOf.get(m.user_id) || t.account.company.member}. ${t.ask.companyRemove.body}`,
                      sureBody: t.ask.companyRemove.sure,
                      confirmLabel: t.account.company.remove,
                    }}
                  >
                    {t.account.company.remove}
                  </Button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
        {isAdmin && company.status === "approved" ? <AddMemberForm /> : null}

        {isAdmin ? (
          <>
            <h2 className="mt-7 text-[23px]">{t.account.company.statement}</h2>
            <form className="mt-3 flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <FieldLabel htmlFor="company-month">
                  {t.account.company.month}
                </FieldLabel>
                <Input id="company-month" type="month" name="month" defaultValue={month} />
              </div>
              <Button type="submit" variant="secondary">
                {t.account.company.show}
              </Button>
            </form>

            <ul className="mt-4 border-t border-border">
              {billable.length === 0 ? (
                <li className="border-b border-border">
                  <StateNote artwork="activity"><p>{t.account.company.noBookings}</p></StateNote>
                </li>
              ) : (
                billable.map((b) => (
                  <li key={b.id} className="flex min-h-[55px] items-center gap-[11px] border-b border-border py-[11px]">
                    <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                      <Icon name="work" className="text-[17px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-extrabold leading-snug">
                        {b.service?.title ?? t.account.company.service}
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                        {formatDay(b.scheduled_at)} ·{" "}
                        {fill(t.account.company.bookedBy, { name: nameOf.get(b.buyer_id) || t.account.company.aMember })} · #SW-
                        {b.id.slice(0, 5).toUpperCase()}
                      </span>
                    </span>
                    <span className="flex-none text-right text-xs font-extrabold tabular-nums">
                      {formatLKR(Number(b.total_charged))}
                    </span>
                  </li>
                ))
              )}
            </ul>
            <p className="mt-3 flex items-baseline justify-between gap-3">
              <span className="text-[16px] font-extrabold">{t.account.company.total}</span>
              <span className="text-[23px] font-extrabold tracking-tight tabular-nums">{formatLKR(total)}</span>
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}
