import { notFound, redirect } from "next/navigation";
import { ReasonPicker } from "@/app/admin/reason-picker";
import { BAN, SELLER_PAUSE } from "@/app/admin/reasons";
import { requireAdmin, isUuid } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Select } from "@/components/ui/input";
import { banUser, removeStrike, setSellerPlan, setSellerSuspended, unbanUser } from "../../actions";
import { CardHeading, Notice, PageTitle, SectionTitle, rowButton } from "../../ui";

const PLAN_KEYS = ["starter", "pro", "business"] as const;

type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: string;
  created_at: string;
  banned_at: string | null;
  banned_reason: string | null;
  banned_reason_public: boolean | null;
};

type Seller = {
  id: string;
  nic_verified: boolean;
  suspended: boolean;
  suspended_reason: string | null;
  strikes: number;
  total_bookings: number;
  rating: number;
  plan: { key: string } | null;
};

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-bold text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words font-extrabold">{children}</dd>
    </div>
  );
}

/**
 * One person in the console: who they are, their seller standing, and at
 * the bottom, set apart, the Danger Zone where an account can be banned.
 */
export default async function AdminUserPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  const [{ id }, { msg }] = await Promise.all([params, searchParams]);
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");
  if (!isUuid(id)) notFound();

  const [{ data: profileData }, { data: sellerData }, { data: nicData }] = await Promise.all([
    ctx.admin
      .from("profiles")
      .select("id, full_name, email, phone, role, created_at, banned_at, banned_reason, banned_reason_public")
      .eq("id", id)
      .maybeSingle(),
    ctx.admin
      .from("seller_profiles")
      .select("id, nic_verified, suspended, suspended_reason, strikes, total_bookings, rating, plan:plans(key)")
      .eq("user_id", id)
      .maybeSingle(),
    ctx.admin.from("nic_verifications").select("status").eq("user_id", id).maybeSingle(),
  ]);
  const u = profileData as Profile | null;
  if (!u) notFound();
  const seller = sellerData as unknown as Seller | null;
  const { data: strikeData } = seller
    ? await ctx.admin
        .from("seller_strikes")
        .select("id, reason, created_at")
        .eq("seller_id", seller.id)
        .is("removed_at", null)
        .order("created_at", { ascending: false })
    : { data: [] };
  const strikes = (strikeData ?? []) as { id: string; reason: string; created_at: string }[];

  const isSelf = u.id === ctx.adminId;
  const canBan = u.role !== "admin" && !isSelf;
  const here = `/admin/users/${u.id}`;
  const hasNic = Boolean(nicData);

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle back={{ href: "/admin/users", label: "All Users" }} sub={`Joined ${formatDay(u.created_at)}`}>
        {u.full_name || "No name"}
      </PageTitle>

      <Card className="p-[15px] text-[13px]">
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="neutral" className="capitalize">{u.role}</Badge>
          {u.banned_at ? <Badge variant="danger">Banned</Badge> : <Badge variant="success">Active</Badge>}
          {seller?.suspended ? <Badge variant="warning">Seller Paused</Badge> : null}
          {seller?.nic_verified ? <Badge variant="success">NIC Verified</Badge> : null}
        </div>
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Fact label="Phone">{u.phone || "Not added"}</Fact>
          <Fact label="Email">{u.email || "Not added"}</Fact>
        </dl>
        {u.banned_at ? (
          <div className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-danger">
            <p className="font-bold">Banned {formatDay(u.banned_at)}</p>
            {u.banned_reason ? <p className="mt-0.5">{u.banned_reason}</p> : null}
            <p className="mt-0.5 text-xs">
              {u.banned_reason_public ? "The reason is shown to the person." : "The reason is not shown to the person."}
            </p>
          </div>
        ) : null}
      </Card>

      {seller ? (
        <>
          <SectionTitle>Seller</SectionTitle>
          <Card className="p-[15px] text-[13px]">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Fact label="Jobs">{seller.total_bookings}</Fact>
              <Fact label="Rating">{Number(seller.rating).toFixed(1)}</Fact>
              <Fact label="Plan">
                <span className="capitalize">{seller.plan?.key ?? "starter"}</span>
              </Fact>
              <Fact label="Strikes">{seller.strikes}</Fact>
            </dl>
            {seller.suspended && seller.suspended_reason ? (
              <p className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-danger">Paused: {seller.suspended_reason}</p>
            ) : null}
          </Card>

          <Card className="mt-3 p-[15px]">
            <CardHeading sub="Changes the commission straight away. For support cases only.">Plan</CardHeading>
            <form action={setSellerPlan} className="mt-4 flex flex-col gap-[9px] sm:flex-row sm:items-center">
              <input type="hidden" name="seller_id" value={seller.id} />
              <input type="hidden" name="return_to" value={here} />
              <Select
                name="plan_key"
                defaultValue={seller.plan?.key ?? "starter"}
                aria-label="Plan"
                className="w-full capitalize sm:w-48"
              >
                {PLAN_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </Select>
              <Button
                size="sm"
                variant="secondary"
                type="submit"
                className={rowButton}
                confirm={{
                  level: 2,
                  title: "Change This Seller's Plan?",
                  body: "Their commission changes straight away for new jobs. They are not charged for a plan set here.",
                  sureBody: "Use this for support cases only, such as fixing a plan that did not start after payment.",
                  confirmLabel: "Set Plan",
                }}
              >
                Set Plan
              </Button>
            </form>
          </Card>

          <Card className="mt-3 p-[15px]">
            <CardHeading
              sub={
                seller.suspended
                  ? "Their ads are hidden and they cannot take jobs until you restore them."
                  : "Hides their ads and stops new jobs. They are told, and can ask Support why."
              }
            >
              {seller.suspended ? "Restore Seller" : "Pause Seller"}
            </CardHeading>
            <form action={setSellerSuspended} className="mt-4 flex flex-col gap-[9px]">
              <input type="hidden" name="seller_id" value={seller.id} />
              <input type="hidden" name="return_to" value={here} />
              <input type="hidden" name="suspend" value={seller.suspended ? "0" : "1"} />
              {!seller.suspended ? (
                <ReasonPicker reasons={SELLER_PAUSE} maxLength={300} label="Pause reason" />
              ) : null}
              <Button
                size="sm"
                variant="secondary"
                type="submit"
                className={rowButton}
                confirm={
                  seller.suspended
                    ? {
                        title: "Restore This Seller?",
                        body: "Their ads show again and they can take new jobs.",
                        confirmLabel: "Restore",
                      }
                    : {
                        level: 2,
                        tone: "danger",
                        title: "Pause This Seller?",
                        body: "Their ads are hidden and they cannot take new jobs. They are told, with the reason you chose.",
                        sureBody: "Jobs already confirmed stay as they are, so check them in Bookings.",
                        confirmLabel: "Pause Seller",
                      }
                }
              >
                {seller.suspended ? "Restore" : "Pause"}
              </Button>
            </form>
          </Card>

          {strikes.length ? (
            <Card className="mt-3 p-[15px]">
              <CardHeading sub="3 in 90 days pause a seller. Remove one only if it was given in error.">
                Strikes
              </CardHeading>
              <ul className="mt-3">
                {strikes.map((k) => (
                  <li
                    key={k.id}
                    className="flex flex-col gap-2 border-b border-border py-2.5 text-[13px] last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span>
                      <span className="font-bold">{formatDay(k.created_at)}</span>
                      <span className="text-muted-foreground"> · {k.reason}</span>
                    </span>
                    <form action={removeStrike}>
                      <input type="hidden" name="strike_id" value={k.id} />
                      <input type="hidden" name="return_to" value={here} />
                      <Button
                        size="sm"
                        variant="outline"
                        type="submit"
                        className={rowButton}
                        confirm={{
                          title: "Remove This Strike?",
                          body: "Only if it was given in error. Their strike count goes down by one, which can lift an automatic pause.",
                          confirmLabel: "Remove Strike",
                        }}
                      >
                        Remove Strike
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </>
      ) : null}

      <SectionTitle>Danger Zone</SectionTitle>
      {!canBan ? (
        <p className="text-[13px] text-muted-foreground">
          {isSelf ? "This is your account." : "Admin accounts cannot be banned here."}
        </p>
      ) : u.banned_at ? (
        <Card className="p-[15px]">
          <CardHeading sub="They can sign in again. A seller pause that came with the ban is lifted too.">
            Lift Ban
          </CardHeading>
          <form action={unbanUser} className="mt-4">
            <input type="hidden" name="user_id" value={u.id} />
            <input type="hidden" name="return_to" value={here} />
            <Button
              size="sm"
              variant="secondary"
              type="submit"
              className={rowButton}
              confirm={{
                level: 2,
                title: "Lift the Ban?",
                body: "They can sign in again, and a seller pause that came with the ban is lifted.",
                sureBody: "A blocked NIC stays blocked. Check the reason for the ban before you lift it.",
                confirmLabel: "Lift Ban",
              }}
            >
              Lift Ban
            </Button>
          </form>
        </Card>
      ) : (
        <Card className="border-danger/40 p-[15px]">
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
              <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-danger-bg text-danger">
                <Icon name="block" className="text-[17px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold">Ban This Account</span>
                <span className="block text-xs text-muted-foreground">
                  Signs them out everywhere and blocks sign-in. A seller&apos;s ads are hidden.
                </span>
              </span>
              <Icon name="expand_more" className="flex-none text-[20px] transition-transform group-open:rotate-180" />
            </summary>
            <form action={banUser} className="mt-4 flex flex-col gap-2.5 border-t border-border pt-4">
              <input type="hidden" name="user_id" value={u.id} />
              <input type="hidden" name="return_to" value={here} />
              <ReasonPicker
                reasons={BAN}
                required
                maxLength={300}
                label="Ban reason"
                placeholder="Or type a reason (kept in the log)"
              />
              <label className="flex min-h-11 items-center gap-2.5 text-[13px] font-bold">
                <input type="checkbox" name="show_reason" value="1" className="h-[18px] w-[18px] flex-none accent-current" />
                Show the reason to the person on their Suspended screen
              </label>
              {hasNic ? (
                <label className="flex min-h-11 items-center gap-2.5 text-[13px] font-bold">
                  <input type="checkbox" name="block_nic" value="1" className="h-[18px] w-[18px] flex-none accent-current" />
                  Also block their NIC, so it cannot be used on Sewa again
                </label>
              ) : null}
              <Button
                size="sm"
                variant="destructive"
                type="submit"
                className={rowButton}
                confirm={{
                  level: 3,
                  word: "BAN",
                  tone: "danger",
                  title: `Ban ${u.full_name || "This Account"}?`,
                  body: "They are signed out everywhere and cannot sign in. A seller's ads are hidden. If you ticked it, their NIC is blocked for good.",
                  sureBody: "Bookings in progress are not cancelled by a ban. Check them in Bookings.",
                  confirmLabel: "Ban Account",
                }}
              >
                Ban Account
              </Button>
            </form>
          </details>
        </Card>
      )}
    </div>
  );
}
