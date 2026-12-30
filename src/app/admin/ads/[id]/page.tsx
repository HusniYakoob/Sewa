/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireAdmin, isUuid } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { StateNote } from "@/components/ui/state-artwork";
import { formatLKR } from "@/lib/pricing";
import { formatDay } from "@/lib/server/money";
import { servicePhotoUrl } from "@/app/(app)/services/photo-url";
import { ReasonPicker } from "@/app/admin/reason-picker";
import { AD_CHANGES, AD_HIDE, AD_REMOVE, AD_RESTORE, AD_SHOW } from "@/app/admin/reasons";
import { ActionPanel, CardHeading, Notice, PageTitle, RowItem, SectionTitle, rowButton } from "../../ui";
import { approveAd, hideAd, removeAdByConsole, requestAdChanges, restoreAd, showAd } from "../actions";
import { AD_STATES, adStateOf } from "../state";

type Ad = {
  id: string;
  title: string;
  description: string;
  price_unit: string;
  min_hours: number | null;
  status: string;
  review_status: string;
  review_note: string | null;
  reviewed_at: string | null;
  hidden_at: string | null;
  hidden_reason: string | null;
  hidden_by: string | null;
  custom_category: string | null;
  custom_subcategory: string | null;
  location_area: string | null;
  submitted_at: string | null;
  edited_at: string | null;
  created_at: string;
  rating: number;
  total_bookings: number;
  category_id: string;
  category: { name: string; slug: string } | null;
  subcategory: { name: string } | null;
  seller: {
    id: string;
    user_id: string;
    nic_verified: boolean;
    suspended: boolean;
    profile: { full_name: string | null; avatar_url: string | null } | null;
  } | null;
  packages: { tier: string; price: number; description: string }[];
  photos: { path: string; sort_order: number }[];
  areas: { name: string; sort_order: number }[];
};

const TIER_ORDER = ["basic", "standard", "premium"];

const ACTION: Record<string, string> = {
  approved_ad: "Approved",
  checked_ad_edit: "Checked the seller's changes",
  asked_ad_changes: "Sent back for changes",
  removed_ad: "Removed",
  restored_ad: "Put back",
  hid_ad: "Hidden",
  showed_ad: "Shown again",
};

/**
 * One ad in the console: everything about it, and every way to manage it
 * (approve, send back, hide, show, remove, put back), each with its own
 * confirmation and a reason the seller or the log keeps.
 */
const SETUP_NAMES: Record<string, string> = { photo: "Photo", phone: "Phone", nic: "NIC", bank: "Bank Details" };

export default async function AdminAdPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  const [{ id }, { msg }] = await Promise.all([params, searchParams]);
  const ctx = await requireAdmin("ads");
  if (!ctx) redirect("/home");
  if (!isUuid(id)) notFound();

  const [{ data }, { data: cats }, { data: logData }] = await Promise.all([
    ctx.admin
      .from("services")
      .select(
        "id, title, description, price_unit, min_hours, status, review_status, review_note, reviewed_at, hidden_at, hidden_reason, hidden_by, custom_category, custom_subcategory, location_area, submitted_at, edited_at, created_at, rating, total_bookings, category_id, category:categories(name, slug), subcategory:subcategories(name), seller:seller_profiles(id, user_id, nic_verified, suspended, profile:profiles(full_name, avatar_url)), packages:service_packages(tier, price, description), photos:service_photos(path, sort_order), areas:service_areas(name, sort_order)",
      )
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle(),
    ctx.admin.from("categories").select("id, name").eq("is_active", true).order("sort_order"),
    ctx.admin
      .from("audit_logs")
      .select("id, action, admin_id, note, created_at")
      .eq("entity_type", "service")
      .eq("entity_id", id)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  const ad = data as unknown as Ad | null;
  if (!ad) notFound();
  const categories = (cats ?? []) as { id: string; name: string }[];
  const log = (logData ?? []) as { id: string; action: string; admin_id: string | null; note: string | null; created_at: string }[];
  const adminIds = [...new Set([...log.map((l) => l.admin_id), ad.hidden_by].filter((v): v is string => Boolean(v)))];
  const { data: names } = adminIds.length
    ? await ctx.admin.from("profiles").select("id, full_name").in("id", adminIds)
    : { data: [] };
  const nameOf = new Map(((names ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name ?? "Admin"]));
  // Setup steps the seller still has to do before an approved ad can be live.
  const { data: missingData } = ad.seller
    ? await ctx.admin.rpc("seller_setup_missing_raw", { p_seller: ad.seller.id })
    : { data: null };
  const missing = (missingData as string[] | null) ?? [];
  const ready = Boolean(ad.seller && !ad.seller.suspended && missing.length === 0);

  const key = adStateOf(ad);
  const state = AD_STATES[key];
  const here = `/admin/ads/${ad.id}`;
  const photos = [...ad.photos].sort((a, b) => a.sort_order - b.sort_order);
  const areas = [...ad.areas].sort((a, b) => a.sort_order - b.sort_order);
  const packages = [...ad.packages].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
  const removed = key === "removed";
  const hidden = key === "hidden";
  const canApprove = !removed && (ad.review_status === "pending" || ad.review_status === "changes_needed" || Boolean(ad.edited_at));
  const canSendBack = !removed && ad.review_status !== "draft" && ad.review_status !== "changes_needed";
  const sellerName = ad.seller?.profile?.full_name ?? "Seller";
  const keep = (
    <>
      <input type="hidden" name="id" value={ad.id} />
      <input type="hidden" name="return_to" value={here} />
    </>
  );

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle back={{ href: "/admin/ads?view=all", label: "All Ads" }} sub={`Created ${formatDay(ad.created_at)}`}>
        {ad.title}
      </PageTitle>

      <Card className="p-[15px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={state.variant}>{state.label}</Badge>
          {ad.edited_at && ad.review_status === "approved" ? <Badge variant="warning">Edited, Not Checked</Badge> : null}
          <Badge variant={ad.seller?.nic_verified ? "success" : "warning"}>
            {ad.seller?.nic_verified ? "NIC Verified" : "NIC Not Verified"}
          </Badge>
          <Badge variant={missing.length === 0 ? "success" : "warning"}>
            {missing.length === 0 ? "Setup Done" : `Setup: ${missing.map((m) => SETUP_NAMES[m] ?? m).join(", ")} to Do`}
          </Badge>
          {ad.seller?.suspended ? <Badge variant="danger">Seller Paused</Badge> : null}
        </div>

        {hidden ? (
          <p className="mt-3 flex items-start gap-2 rounded-lg bg-danger-bg px-3 py-2.5 text-[13px] leading-relaxed text-danger">
            <Icon name="visibility_off" className="mt-px flex-none text-[16px]" />
            <span className="min-w-0 break-words">
              <b>Hidden{ad.hidden_at ? ` on ${formatDay(ad.hidden_at)}` : ""}</b>
              {ad.hidden_by ? ` by ${nameOf.get(ad.hidden_by) ?? "Admin"}` : ""}. Buyers cannot see it and the seller cannot put
              it back live. Reason: {ad.hidden_reason}
            </span>
          </p>
        ) : null}
        {removed || ad.review_status === "changes_needed" ? (
          <p
            className={`mt-3 flex items-start gap-2 rounded-lg px-3 py-2.5 text-[13px] leading-relaxed ${removed ? "bg-danger-bg text-danger" : "bg-warning-bg text-warning"}`}
          >
            <Icon name={removed ? "delete" : "edit_note"} className="mt-px flex-none text-[16px]" />
            <span className="min-w-0 break-words">
              <b>{removed ? "Removed" : "Sent back"}{ad.reviewed_at ? ` on ${formatDay(ad.reviewed_at)}` : ""}.</b> Note to the
              seller: {ad.review_note ?? "None"}
            </span>
          </p>
        ) : null}

        <div className="mt-3 border-t border-border">
          <RowItem
            icon="storefront"
            image={ad.seller?.profile?.avatar_url}
            title={sellerName}
            meta="Seller. Open their page"
            href={ad.seller ? `/admin/users/${ad.seller.user_id}` : undefined}
          />
          {key === "live" ? (
            <RowItem icon="visibility" title="See It as Buyers Do" meta="Opens the public ad page" href={`/service/${ad.id}`} />
          ) : null}
        </div>

        <dl className="mt-3 grid grid-cols-[88px_1fr] gap-x-3 gap-y-2 text-[13px] sm:grid-cols-[140px_1fr] sm:gap-x-4">
          <dt className="font-bold text-muted-foreground">Category</dt>
          <dd className="break-words">
            {ad.category?.name ?? "Unknown"}
            {ad.custom_category ? (
              <span className="ml-1.5 rounded bg-warning-bg px-1.5 py-0.5 text-xs font-bold text-warning">Seller wrote: {ad.custom_category}</span>
            ) : null}
          </dd>
          <dt className="font-bold text-muted-foreground">Type</dt>
          <dd className="break-words">
            {ad.custom_subcategory ? (
              <span className="rounded bg-warning-bg px-1.5 py-0.5 text-xs font-bold text-warning">Other: {ad.custom_subcategory}</span>
            ) : (
              (ad.subcategory?.name ?? "Not chosen")
            )}
          </dd>
          <dt className="font-bold text-muted-foreground">Areas</dt>
          <dd className="break-words">{areas.length ? areas.map((a) => a.name).join(", ") : (ad.location_area ?? "None")}</dd>
          <dt className="font-bold text-muted-foreground">Charges</dt>
          <dd>{ad.price_unit === "hour" ? `By the hour, at least ${Number(ad.min_hours ?? 1)} h` : "By the job"}</dd>
          <dt className="font-bold text-muted-foreground">Bookings</dt>
          <dd className="tabular-nums">
            {ad.total_bookings}
            {Number(ad.rating) > 0 ? ` · Rated ${Number(ad.rating).toFixed(1)}` : ""}
          </dd>
          {ad.submitted_at ? (
            <>
              <dt className="font-bold text-muted-foreground">Sent</dt>
              <dd>{formatDay(ad.submitted_at)}</dd>
            </>
          ) : null}
          <dt className="font-bold text-muted-foreground">Description</dt>
          <dd className="whitespace-pre-line break-words">{ad.description || "None"}</dd>
        </dl>

        <ul className="mt-3 border-t border-border">
          {packages.map((p) => (
            <li key={p.tier} className="flex items-start gap-3 border-b border-border py-2.5 text-[13px]">
              <b className="w-20 flex-none capitalize">{p.tier}</b>
              <span className="min-w-0 flex-1 break-words text-muted-foreground">{p.description || "No details"}</span>
              <b className="flex-none whitespace-nowrap">
                {formatLKR(Number(p.price))}
                {ad.price_unit === "hour" ? " / h" : ""}
              </b>
            </li>
          ))}
        </ul>

        {photos.length ? (
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {photos.map((p, i) => (
              <li key={p.path}>
                <a
                  href={servicePhotoUrl(p.path)}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="block aspect-square overflow-hidden rounded-lg border border-border bg-surface-muted"
                >
                  <img src={servicePhotoUrl(p.path)} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <StateNote artwork="photos" size={44}>
            <p>No photos.</p>
          </StateNote>
        )}
      </Card>

      <SectionTitle>Manage This Ad</SectionTitle>
      <div className="flex flex-col gap-[9px]">
        {canApprove ? (
          <form action={approveAd} className="flex flex-col gap-[9px] sm:flex-row sm:items-center">
            {keep}
            {ad.review_status !== "approved" ? (
              <Select name="category_id" defaultValue={ad.category_id} aria-label="Category" className="min-h-11 sm:w-64">
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id === ad.category_id ? `${c.name} (as sent)` : `Move to ${c.name}`}
                  </option>
                ))}
              </Select>
            ) : null}
            <Button
              size="sm"
              type="submit"
              className={rowButton}
              confirm={{
                title: ad.review_status === "approved" ? "Keep These Changes Live?" : "Approve and Publish This Ad?",
                body: hidden
                  ? "It is approved but stays hidden until you show it again."
                  : ad.review_status === "approved"
                    ? "The edited ad stays as it is, and it leaves the Edited list."
                    : ready
                      ? "It goes live for buyers straight away, in the category chosen."
                      : "It goes live as soon as the seller finishes their setup steps.",
                confirmLabel: ad.review_status === "approved" ? "Looks Fine" : "Approve and Publish",
              }}
            >
              <Icon name="verified" filled /> {ad.review_status === "approved" ? "Looks Fine" : "Approve and Publish"}
            </Button>
          </form>
        ) : null}

        {removed ? (
          <ActionPanel icon="undo" label="Put the Ad Back" hint="Approve it again after a mistake or an appeal">
            <form action={restoreAd} className="flex flex-col gap-[9px]">
              {keep}
              <ReasonPicker reasons={AD_RESTORE} required minLength={5} label="Why it is put back" placeholder="Or type the reason for the log" />
              <Button
                size="sm"
                type="submit"
                className={rowButton}
                confirm={{
                  level: 2,
                  title: "Put This Ad Back?",
                  body: ready
                    ? "It is approved again and goes live for buyers straight away."
                    : "It is approved again and goes live once the seller finishes their setup steps.",
                  sureBody: "The seller is told their ad is back.",
                  confirmLabel: "Put Ad Back",
                }}
              >
                <Icon name="undo" /> Put Ad Back
              </Button>
            </form>
          </ActionPanel>
        ) : null}

        {hidden ? (
          <ActionPanel icon="visibility" label="Show the Ad Again" hint="End the hide. It goes back to how it was">
            <form action={showAd} className="flex flex-col gap-[9px]">
              {keep}
              <ReasonPicker reasons={AD_SHOW} required minLength={5} label="Why it is shown again" placeholder="Or type the reason for the log" />
              <Button
                size="sm"
                type="submit"
                className={rowButton}
                confirm={{
                  level: 2,
                  title: "Show This Ad Again?",
                  body:
                    ad.review_status === "approved"
                      ? ready
                        ? "Buyers can see and book it again straight away."
                        : "It goes live once the seller finishes their setup steps."
                      : "It goes back to the review list as it was.",
                  sureBody: "The seller is told their ad is back.",
                  confirmLabel: "Show Ad",
                }}
              >
                <Icon name="visibility" /> Show Ad
              </Button>
            </form>
          </ActionPanel>
        ) : null}

        {canSendBack ? (
          <ActionPanel icon="edit_note" label="Ask for Changes" hint="Send it back to the seller with a note">
            <form action={requestAdChanges} className="flex flex-col gap-[9px]">
              {keep}
              <ReasonPicker reasons={AD_CHANGES} required minLength={5} label="What should the seller change?" placeholder="Or type what the seller should change" />
              <Button
                size="sm"
                variant="outline"
                type="submit"
                className={rowButton}
                confirm={{
                  title: "Send the Ad Back for Changes?",
                  body: "The seller sees your note. The ad stays offline until they fix it and send it again.",
                  confirmLabel: "Send Back",
                }}
              >
                <Icon name="edit_note" /> Send Back for Changes
              </Button>
            </form>
          </ActionPanel>
        ) : null}

        {!removed && !hidden ? (
          <ActionPanel icon="visibility_off" tone="danger" label="Hide Ad" hint="Take it offline while you look into it">
            <form action={hideAd} className="flex flex-col gap-[9px]">
              {keep}
              <ReasonPicker reasons={AD_HIDE} required minLength={5} label="Why the ad is hidden" placeholder="Or type the reason shown to the seller" />
              <Button
                size="sm"
                variant="destructive"
                type="submit"
                className={rowButton}
                confirm={{
                  level: 2,
                  tone: "danger",
                  title: "Hide This Ad?",
                  body: "Buyers stop seeing it at once and the seller sees your reason. They cannot put it back live.",
                  sureBody: "Bookings already made stay as they are. You can show it again at any time.",
                  confirmLabel: "Hide Ad",
                }}
              >
                <Icon name="visibility_off" /> Hide Ad
              </Button>
            </form>
          </ActionPanel>
        ) : null}

        {!removed ? (
          <ActionPanel icon="delete" tone="danger" label="Remove Ad" hint="Take it off Sewa for breaking the rules">
            <form action={removeAdByConsole} className="flex flex-col gap-[9px]">
              {keep}
              <ReasonPicker reasons={AD_REMOVE} required minLength={5} label="Why the ad is removed" placeholder="Or type the reason shown to the seller" />
              <Button
                size="sm"
                variant="destructive"
                type="submit"
                className={rowButton}
                confirm={{
                  level: 3,
                  word: "REMOVE",
                  tone: "danger",
                  title: "Remove This Ad?",
                  body: "It is taken off Sewa and the seller sees your reason. They cannot send this ad again.",
                  sureBody: "Bookings already made stay as they are. Only the console can put it back.",
                  confirmLabel: "Remove Ad",
                }}
              >
                <Icon name="delete" /> Remove Ad
              </Button>
            </form>
          </ActionPanel>
        ) : null}
      </div>

      <SectionTitle>Console Log</SectionTitle>
      <Card className="px-[15px]">
        <CardHeading sub="What the console has done with this ad">History</CardHeading>
        {log.length === 0 ? (
          <p className="pb-4 text-[13px] text-muted-foreground">Nothing yet.</p>
        ) : (
          <ul>
            {log.map((l) => (
              <li key={l.id} className="border-b border-border py-2.5 text-[13px] last:border-b-0">
                <p className="font-extrabold">{ACTION[l.action] ?? l.action.replace(/_/g, " ")}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {formatDay(l.created_at)} · {(l.admin_id && nameOf.get(l.admin_id)) || "Sewa"}
                </p>
                {l.note ? <p className="mt-1 break-words text-xs">{l.note}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <p className="mt-4 text-xs text-muted-foreground">
        <Link href="/admin/ads?view=all" className="font-extrabold underline-offset-2 hover:underline">
          Back to All Ads
        </Link>
      </p>
    </div>
  );
}
