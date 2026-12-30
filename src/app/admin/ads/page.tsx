/* eslint-disable @next/next/no-img-element */
import { StateNote } from "@/components/ui/state-artwork";
import { ReasonPicker } from "@/app/admin/reason-picker";
import { AD_CHANGES, AD_REMOVE } from "@/app/admin/reasons";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { formatLKR } from "@/lib/pricing";
import { formatDateTime } from "@/i18n/format";
import { cn } from "@/lib/utils";
import { servicePhotoUrl } from "@/app/(app)/services/photo-url";
import { approveAd, removeAdByConsole, requestAdChanges } from "./actions";
import { ActionPanel, AdminSearch, FilterChips, Notice, PageTitle, RowItem, rowButton } from "../ui";
import { AD_STATES, adStateOf, type AdStateKey } from "./state";

type AdRow = {
  id: string;
  title: string;
  description: string;
  price_unit: string;
  min_hours: number | null;
  status: string;
  review_status: string;
  custom_category: string | null;
  custom_subcategory: string | null;
  location_area: string | null;
  submitted_at: string | null;
  edited_at: string | null;
  category_id: string;
  category: { name: string; slug: string } | null;
  subcategory: { name: string } | null;
  seller: { nic_verified: boolean; profile: { full_name: string | null } | null } | null;
  packages: { tier: string; price: number; description: string }[];
  photos: { path: string; sort_order: number }[];
  areas: { name: string; sort_order: number }[];
};

const TIER_ORDER = ["basic", "standard", "premium"];

type ListRow = {
  id: string;
  title: string;
  status: string;
  review_status: string;
  hidden_at: string | null;
  edited_at: string | null;
  created_at: string;
  category: { name: string } | null;
  seller: { profile: { full_name: string | null } | null } | null;
  photos: { path: string; sort_order: number }[];
};

/** The filters of All Ads, in the order the chips show them. */
const FILTERS: AdStateKey[] = ["live", "review", "changes", "waiting_nic", "paused", "hidden", "removed", "draft"];

/** The query methods onlyState needs, so it works on any services query. */
interface Narrowable<T> {
  eq(column: string, value: string): T;
  neq(column: string, value: string): T;
  is(column: string, value: null): T;
  not(column: string, operator: string, value: null): T;
}

/** Narrow a services query to one state (matching adStateOf). */
function onlyState<T extends Narrowable<T>>(q: T, key: AdStateKey): T {
  switch (key) {
    case "removed":
      return q.eq("review_status", "removed");
    case "hidden":
      return q.not("hidden_at", "is", null).neq("review_status", "removed");
    case "review":
      return q.eq("review_status", "pending").is("hidden_at", null);
    case "changes":
      return q.eq("review_status", "changes_needed").is("hidden_at", null);
    case "draft":
      return q.eq("review_status", "draft").is("hidden_at", null);
    case "live":
      return q.eq("review_status", "approved").eq("status", "active").is("hidden_at", null);
    case "paused":
      return q.eq("review_status", "approved").eq("status", "paused").is("hidden_at", null);
    case "waiting_nic":
      return q.eq("review_status", "approved").eq("status", "draft").is("hidden_at", null);
  }
}

export default async function AdminAdsPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string; view?: string; state?: string; q?: string }>;
}) {
  const { msg, view: rawView, state: rawState, q: rawQ } = await searchParams;
  const view = rawView === "edited" ? "edited" : rawView === "all" ? "all" : "waiting";
  const ctx = await requireAdmin("ads");
  if (!ctx) redirect("/home");
  if (view === "all") {
    const key = FILTERS.find((f) => f === rawState);
    const q = (rawQ ?? "").replace(/[^\p{L}\p{N} '-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
    return <AllAds ctx={ctx} msg={msg} filter={key} q={q} />;
  }

  const select =
    "id, title, description, price_unit, min_hours, status, review_status, custom_category, custom_subcategory, location_area, submitted_at, edited_at, category_id, category:categories(name, slug), subcategory:subcategories(name), seller:seller_profiles(nic_verified, profile:profiles(full_name)), packages:service_packages(tier, price, description), photos:service_photos(path, sort_order), areas:service_areas(name, sort_order)";
  const base = () => ctx.admin.from("services").select(select).is("deleted_at", null);
  const [{ data }, { count: waiting }, { count: edited }, { data: cats }] = await Promise.all([
    view === "edited"
      ? base().eq("review_status", "approved").not("edited_at", "is", null).order("edited_at").limit(20)
      : base().eq("review_status", "pending").order("submitted_at").limit(20),
    ctx.admin.from("services").select("id", { count: "exact", head: true }).eq("review_status", "pending").is("deleted_at", null),
    ctx.admin
      .from("services")
      .select("id", { count: "exact", head: true })
      .eq("review_status", "approved")
      .not("edited_at", "is", null)
      .is("deleted_at", null),
    ctx.admin.from("categories").select("id, name, slug").eq("is_active", true).order("sort_order"),
  ]);
  const ads = (data ?? []) as unknown as AdRow[];
  const categories = (cats ?? []) as { id: string; name: string; slug: string }[];

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle
        sub="Every new ad waits here before it goes live. Check the words, photos, prices and category, then approve it or send it back with a note."
      >
        Ads
      </PageTitle>

      <AdTabs view={view} waiting={waiting ?? 0} edited={edited ?? 0} />

      {ads.length === 0 ? (
        <EmptyState
          icon="task_alt"
          artwork="listings"
          title={view === "edited" ? "No edited ads to check" : "No ads waiting for review"}
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {ads.map((ad) => {
            const photos = [...ad.photos].sort((a, b) => a.sort_order - b.sort_order);
            const areas = [...ad.areas].sort((a, b) => a.sort_order - b.sort_order);
            const packages = [...ad.packages].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
            const other = ad.category?.slug === "other";
            const when = view === "edited" ? ad.edited_at : ad.submitted_at;
            return (
              <li key={ad.id}>
                <Card className="p-[15px]">
                  <div className="flex flex-wrap items-start gap-[11px]">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/admin/ads/${ad.id}`}
                        className="break-words text-[17px] font-extrabold underline-offset-2 hover:underline"
                      >
                        {ad.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {ad.seller?.profile?.full_name ?? "Seller"}
                        {when ? ` · ${view === "edited" ? "Edited" : "Sent"} ${formatDateTime(when, "en")}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {view === "edited" ? (
                        <Badge variant={ad.status === "active" ? "success" : "neutral"}>
                          {ad.status === "active" ? "Live" : ad.status === "paused" ? "Paused" : "Waiting for NIC"}
                        </Badge>
                      ) : null}
                      <Badge variant={ad.seller?.nic_verified ? "success" : "warning"}>
                        {ad.seller?.nic_verified ? "NIC Verified" : "NIC Not Verified"}
                      </Badge>
                    </div>
                  </div>

                  <dl className="mt-3 grid grid-cols-[88px_1fr] gap-x-3 gap-y-2 text-[13px] sm:grid-cols-[140px_1fr] sm:gap-x-4">
                    <dt className="font-bold text-muted-foreground">Category</dt>
                    <dd className="break-words">
                      {ad.category?.name ?? "Unknown"}
                      {ad.custom_category ? (
                        <span className="ml-1.5 rounded bg-warning-bg px-1.5 py-0.5 text-xs font-bold text-warning">
                          Seller wrote: {ad.custom_category}
                        </span>
                      ) : null}
                    </dd>
                    <dt className="font-bold text-muted-foreground">Type</dt>
                    <dd className="break-words">
                      {ad.custom_subcategory ? (
                        <span className="rounded bg-warning-bg px-1.5 py-0.5 text-xs font-bold text-warning">
                          Other: {ad.custom_subcategory}
                        </span>
                      ) : (
                        (ad.subcategory?.name ?? "Not chosen")
                      )}
                    </dd>
                    <dt className="font-bold text-muted-foreground">Areas</dt>
                    <dd className="break-words">{areas.length ? areas.map((a) => a.name).join(", ") : (ad.location_area ?? "None")}</dd>
                    <dt className="font-bold text-muted-foreground">Charges</dt>
                    <dd>
                      {ad.price_unit === "hour" ? `By the hour, at least ${Number(ad.min_hours ?? 1)} h` : "By the job"}
                    </dd>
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
                    <StateNote artwork="photos" size={44}><p>No photos.</p></StateNote>
                  )}

                  <div className="mt-4 flex flex-col gap-[9px] border-t border-border pt-4">
                    <form action={approveAd} className="flex flex-col gap-[9px] sm:flex-row sm:items-center">
                      <input type="hidden" name="id" value={ad.id} />
                      <input type="hidden" name="view" value={view} />
                      {other || view === "waiting" ? (
                        <Select
                          name="category_id"
                          defaultValue={ad.category_id}
                          aria-label="Category"
                          className="min-h-11 sm:w-64"
                        >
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
                          title: view === "edited" ? "Keep These Changes Live?" : "Approve This Ad?",
                          body:
                            view === "edited"
                              ? "The edited ad stays as it is, and it leaves this list."
                              : "It goes live for buyers straight away, in the category chosen above.",
                          confirmLabel: view === "edited" ? "Looks Fine" : "Approve Ad",
                        }}
                      >
                        <Icon name="verified" filled /> {view === "edited" ? "Looks Fine" : "Approve"}
                      </Button>
                    </form>
                    <ActionPanel icon="edit_note" label="Ask for Changes" hint="Send it back to the seller with a note">
                    <form action={requestAdChanges} className="flex flex-col gap-[9px]">
                      <input type="hidden" name="id" value={ad.id} />
                      <input type="hidden" name="view" value={view} />
                      <ReasonPicker reasons={AD_CHANGES} required minLength={5} label="What should the seller change?" placeholder="Or type what the seller should change" />
                      <Button
                        size="sm"
                        variant="outline"
                        type="submit"
                        className={rowButton}
                        confirm={{
                          title: "Send the Ad Back for Changes?",
                          body: "The seller sees your note. The ad stays hidden until they fix it and send it again.",
                          confirmLabel: "Send Back",
                        }}
                      >
                        <Icon name="edit_note" /> Send Back for Changes
                      </Button>
                    </form>
                    </ActionPanel>
                    <ActionPanel icon="delete" tone="danger" label="Remove Ad" hint="Take it off Sewa for good">
                    <form action={removeAdByConsole} className="flex flex-col gap-[9px]">
                      <input type="hidden" name="id" value={ad.id} />
                      <input type="hidden" name="view" value={view} />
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
                          sureBody: "Bookings already made stay as they are. Removing cannot be undone.",
                          confirmLabel: "Remove Ad",
                        }}
                      >
                        <Icon name="delete" /> Remove Ad
                      </Button>
                    </form>
                    </ActionPanel>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Waiting, Edited and All Ads, as tabs. */
function AdTabs({ view, waiting, edited }: { view: string; waiting: number; edited: number }) {
  return (
    <nav aria-label="Ad lists" className="mb-5 flex flex-wrap gap-2">
      {(
        [
          ["waiting", "Waiting", waiting, "/admin/ads"],
          ["edited", "Edited", edited, "/admin/ads?view=edited"],
          ["all", "All Ads", null, "/admin/ads?view=all"],
        ] as const
      ).map(([key, label, count, href]) => (
        <Link
          key={key}
          href={href}
          aria-current={view === key ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[13px] font-extrabold",
            view === key ? "bg-control text-control-foreground" : "bg-surface-muted hover:bg-hover",
          )}
        >
          {label}
          {count !== null ? (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] tabular-nums",
                view === key ? "bg-control-foreground text-control" : "bg-surface",
              )}
            >
              {count}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}

type Ctx = NonNullable<Awaited<ReturnType<typeof requireAdmin>>>;

/**
 * Every ad on Sewa, whatever its state, newest first: search by title or
 * seller, filter by state, and open one to manage it.
 */
async function AllAds({ ctx, msg, filter, q }: { ctx: Ctx; msg?: string; filter?: AdStateKey; q: string }) {
  const count = () => ctx.admin.from("services").select("id", { count: "exact", head: true }).is("deleted_at", null);
  let sellerIds: string[] = [];
  if (q) {
    const { data: people } = await ctx.admin.from("profiles").select("id").ilike("full_name", `%${q}%`).limit(50);
    const userIds = ((people ?? []) as { id: string }[]).map((p) => p.id);
    if (userIds.length) {
      const { data: sellers } = await ctx.admin.from("seller_profiles").select("id").in("user_id", userIds);
      sellerIds = ((sellers ?? []) as { id: string }[]).map((r) => r.id);
    }
  }
  let list = ctx.admin
    .from("services")
    .select(
      "id, title, status, review_status, hidden_at, edited_at, created_at, category:categories(name), seller:seller_profiles(profile:profiles(full_name)), photos:service_photos(path, sort_order)",
    )
    .is("deleted_at", null);
  if (filter) list = onlyState(list, filter);
  if (q) list = list.or([`title.ilike.*${q}*`, ...(sellerIds.length ? [`seller_id.in.(${sellerIds.join(",")})`] : [])].join(","));
  const [{ data }, { count: total }, { count: waiting }, { count: edited }, ...counts] = await Promise.all([
    list.order("created_at", { ascending: false }).limit(60),
    count(),
    count().eq("review_status", "pending"),
    count().eq("review_status", "approved").not("edited_at", "is", null),
    ...FILTERS.map((f) => onlyState(count(), f)),
  ]);
  const ads = (data ?? []) as unknown as ListRow[];
  const keep = (state?: AdStateKey) => {
    const p = new URLSearchParams({ view: "all" });
    if (state) p.set("state", state);
    if (q) p.set("q", q);
    return `/admin/ads?${p.toString()}`;
  };

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="Every ad on Sewa. Open one to approve, send back, hide, show, remove or put it back.">Ads</PageTitle>
      <AdTabs view="all" waiting={waiting ?? 0} edited={edited ?? 0} />
      <AdminSearch value={q} label="Search by ad title or seller name" keep={{ view: "all", state: filter }} />
      <FilterChips
        items={[
          { label: "All", count: total ?? 0, href: keep(), current: !filter },
          ...FILTERS.map((f, i) => ({
            label: AD_STATES[f].label,
            count: counts[i]?.count ?? 0,
            href: keep(f),
            current: filter === f,
          })),
        ]}
      />
      {ads.length === 0 ? (
        <EmptyState
          icon="campaign"
          artwork="listings"
          title={q ? "No ads match your search" : "No ads here"}
          description={q ? "Try another word, or clear the search." : undefined}
        />
      ) : (
        <Card className="px-[15px]">
          <ul>
            {ads.map((ad) => {
              const photo = [...(ad.photos ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0];
              const st = AD_STATES[adStateOf(ad)];
              return (
                <li key={ad.id} className="[&:last-child>*]:border-b-0">
                  <RowItem
                    icon="campaign"
                    thumb={photo ? servicePhotoUrl(photo.path) : null}
                    title={<span className="break-words">{ad.title}</span>}
                    meta={`${ad.seller?.profile?.full_name ?? "Seller"} · ${ad.category?.name ?? "No category"}`}
                    href={`/admin/ads/${ad.id}`}
                  >
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge variant={st.variant}>{st.label}</Badge>
                      {ad.edited_at && ad.review_status === "approved" ? <Badge variant="warning">Edited</Badge> : null}
                    </span>
                  </RowItem>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {ads.length === 60 ? (
        <p className="mt-3 text-xs text-muted-foreground">Showing the newest 60. Search or pick a filter to find others.</p>
      ) : null}
    </div>
  );
}
