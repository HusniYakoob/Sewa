import { createClient } from "@/lib/supabase/server";
import { getMyCompany } from "@/lib/server/company";
import { isOn } from "@/lib/server/settings";
import { getDictionary, getLocale } from "@/i18n/server";
import { dateTag, fill } from "@/i18n/format";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { createAdminClient } from "@/lib/supabase/admin";
import { CompanyApplyForm, AddMemberForm } from "./forms";
import { removeCompanyMember } from "./actions";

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
      <div className="pb-24">
        <AppHeader title={t.account.company.title} backHref="/account" />
        <div className="px-[22px] pt-2">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t.account.company.intro}
          </p>
          {enabled ? (
            <CompanyApplyForm />
          ) : (
            <p className="mt-4 text-sm font-semibold">{t.common.paused.corporate}</p>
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

  return (
    <div className="pb-24">
      <AppHeader title={company.name} backHref="/account" />
      <div className="px-[22px] pt-2">
        {company.status !== "approved" ? (
          <p className="flex items-center gap-2 rounded-xl bg-brand-tint px-3.5 py-3 text-sm">
            <Icon name="hourglass_top" className="text-brand-text" />
            {company.status === "pending"
              ? t.account.company.pending
              : `${company.status === "suspended" ? t.account.company.suspended : t.account.company.rejected}${company.rejection_reason ? ` ${company.rejection_reason}` : ""}`}
          </p>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Icon name="verified" filled className="text-brand-text" />{" "}
            {fill(t.account.company.active, { company: company.name })}
          </p>
        )}

        <h2 className="mt-6 text-[15px] font-extrabold">{t.account.company.people}</h2>
        <ul className="mt-2 flex flex-col">
          {members.map((m) => (
            <li key={m.user_id} className="flex items-center justify-between border-b border-border py-3 text-sm">
              <span>
                {nameOf.get(m.user_id) || t.account.company.member}{" "}
                <span className="capitalize text-muted-foreground">
                  · {m.role === "owner" || m.role === "admin" || m.role === "staff" ? t.account.company[m.role] : m.role}
                </span>
              </span>
              {isAdmin && m.role !== "owner" ? (
                <form action={removeCompanyMember}>
                  <input type="hidden" name="user_id" value={m.user_id} />
                  <button type="submit" className="text-xs font-extrabold text-danger">{t.account.company.remove}</button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
        {isAdmin && company.status === "approved" ? <AddMemberForm /> : null}

        {isAdmin ? (
          <>
            <div className="mt-6 flex items-center justify-between">
              <h2 className="text-[15px] font-extrabold">{t.account.company.statement}</h2>
              <form className="flex items-center gap-2">
                <input
                  type="month"
                  name="month"
                  defaultValue={month}
                  aria-label={t.account.company.month}
                  className="h-9 rounded-lg border border-border bg-surface px-2 text-sm"
                />
                <button type="submit" className="text-xs font-extrabold text-brand-text">{t.account.company.show}</button>
              </form>
            </div>
            <ul className="mt-2 flex flex-col">
              {billable.length === 0 ? (
                <li className="py-3 text-sm text-muted-foreground">{t.account.company.noBookings}</li>
              ) : (
                billable.map((b) => (
                  <li key={b.id} className="flex justify-between gap-3 border-b border-border py-3 text-sm">
                    <span>
                      {formatDay(b.scheduled_at)} · {b.service?.title ?? t.account.company.service}
                      <span className="block text-xs text-muted-foreground">
                        {fill(t.account.company.bookedBy, { name: nameOf.get(b.buyer_id) || t.account.company.aMember })} · #SW-{b.id.slice(0, 5).toUpperCase()}
                      </span>
                    </span>
                    <span className="font-bold tabular-nums">{formatLKR(Number(b.total_charged))}</span>
                  </li>
                ))
              )}
            </ul>
            <p className="mt-3 flex justify-between text-sm font-extrabold">
              <span>{t.account.company.total}</span>
              <span className="tabular-nums">{formatLKR(total)}</span>
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}
