import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Avatar } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ServiceCard } from "@/components/service-card";
import { Notice } from "@/app/(app)/booking/[id]/booking-ui";
import { coverPhotos } from "@/lib/server/service-covers";
import { listingArt } from "@/lib/subcategory-art";
import { isUuid } from "@/lib/server/guards";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate } from "@/i18n/format";

const CARD_SELECT =
  "id, title, price, price_unit, location_area, custom_subcategory, category:categories(name, slug), subcategory:subcategories(*), seller:seller_profiles(id, rating, total_reviews, nic_verified, plan:plans(key), profile:profiles(full_name, avatar_url))";

type Card = {
  id: string;
  title: string;
  price: number;
  price_unit: string;
  location_area: string | null;
  custom_subcategory: string | null;
  category: { name: string; slug: string } | null;
  subcategory: { name: string; slug: string; image_url?: string | null } | null;
  seller: {
    id: string;
    rating: number;
    total_reviews: number;
    nic_verified: boolean;
    plan: { key: string } | null;
    profile: { full_name: string; avatar_url: string | null } | null;
  } | null;
};

/**
 * Where a Remind Me notice opens: book the same service again, or, when it
 * is no longer offered or the provider is away, three like it nearby.
 */
export default async function ReminderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [t, locale] = await Promise.all([getDictionary(), getLocale()]);
  const c = t.credit;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/reminders/${id}`);

  const { data: rem } = await supabase
    .from("reminders")
    .select("id, booking_id, months, booking:bookings(id, service_id, completed_at, scheduled_at, seller_id)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  const r = rem as unknown as {
    id: string;
    booking_id: string;
    months: number;
    booking: { id: string; service_id: string; completed_at: string | null; scheduled_at: string; seller_id: string } | null;
  } | null;
  if (!r?.booking) notFound();

  const { data: svcRow } = await supabase
    .from("services")
    .select(`status, category_id, ${CARD_SELECT}`)
    .eq("id", r.booking.service_id)
    .maybeSingle();
  const svc = svcRow as unknown as (Card & { status: string; category_id: string }) | null;
  const bookable = svc?.status === "active";

  let similar: Card[] = [];
  if (!bookable && svc?.category_id) {
    const { data: rows } = await supabase
      .from("services")
      .select(CARD_SELECT)
      .eq("status", "active")
      .eq("category_id", svc.category_id)
      .neq("id", r.booking.service_id)
      .order("rank_score", { ascending: false })
      .limit(3);
    similar = (rows ?? []) as unknown as Card[];
  }
  const covers = await coverPhotos(supabase, similar.map((s) => s.id));
  const labels = { ...t.browse.card, sponsored: t.browse.common.sponsored };
  const title = svc?.title ?? t.booking.form.service;
  const seller = svc?.seller?.profile?.full_name ?? t.browse.common.sewaPro;
  const lastDone = r.booking.completed_at ?? r.booking.scheduled_at;
  const lastDay = formatDate(lastDone, locale, { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="pb-24">
      <AppHeader title={c.againTitle} backHref="/reminders" backLabel={c.remindersTitle} />
      <div className="mx-auto flex flex-col gap-3 px-5 pt-4 lg:max-w-[720px]">
        <section className="card-texture rounded-[22px] border border-border p-2.5">
          <div className="texture-plate rounded-[16px] p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
              {fill(c.lastJob, { date: lastDay })}
            </p>
            <div className="mt-2.5 flex items-center gap-3">
              <Avatar name={seller} avatarUrl={svc?.seller?.profile?.avatar_url} size="sm" className="h-11 w-11" />
              <div className="min-w-0 flex-1">
                <b className="block text-[15px] font-extrabold leading-snug [overflow-wrap:anywhere]">{title}</b>
                <span className="block text-xs text-muted-foreground">{seller}</span>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{fill(c.againBody, { service: title, name: seller.split(" ")[0] })}</p>
            {bookable ? (
              <Link href={`/service/${r.booking.service_id}`} className={buttonVariants({ block: true, className: "mt-3.5" })}>
                <Icon name="repeat" /> {c.bookAgain}
              </Link>
            ) : null}
          </div>
        </section>

        {!bookable ? (
          <>
            <Notice icon="info" title={fill(c.busyTitle, { name: seller.split(" ")[0] })}>
              {c.busyBody}
            </Notice>
            <h2 className="mt-2 text-[19px]">{c.similar}</h2>
            {similar.length === 0 ? (
              <p className="text-sm text-muted-foreground">{c.noSimilar}</p>
            ) : (
              <div className="grid grid-cols-1 gap-[13px] sm:grid-cols-2 lg:grid-cols-3">
                {similar.map((g) => (
                  <ServiceCard
                    key={g.id}
                    id={g.id}
                    title={g.title}
                    subtitle={g.category?.name}
                    price={g.price}
                    perHour={g.price_unit === "hour"}
                    rating={g.seller?.rating}
                    reviews={g.seller?.total_reviews}
                    sellerName={g.seller?.profile?.full_name ?? t.browse.common.sewaPro}
                    sellerArea={g.location_area}
                    sellerAvatar={g.seller?.profile?.avatar_url}
                    verified={Boolean(g.seller?.nic_verified)}
                    pro={Boolean(g.seller?.plan?.key && g.seller.plan.key !== "starter")}
                    art={covers.get(g.id) ?? listingArt(g)}
                    labels={labels}
                  />
                ))}
              </div>
            )}
            {svc?.category?.slug ? (
              <Link
                href={`/browse?category=${svc.category.slug}`}
                className={buttonVariants({ variant: "secondary", block: true })}
              >
                {fill(c.browseCategory, { category: svc.category.name })}
              </Link>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
