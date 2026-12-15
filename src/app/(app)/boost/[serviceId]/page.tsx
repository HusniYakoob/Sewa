/* eslint-disable @next/next/no-img-element */
import { artImg } from "@/lib/art-image";
import { StateNote } from "@/components/ui/state-artwork";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSellerProfile } from "@/lib/auth";
import { isOn } from "@/lib/server/settings";
import { AppHeader } from "@/components/nav/app-header";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { listingArt, type ListingArtworkSource } from "@/lib/subcategory-art";
import { startBoost } from "../actions";
import { getDictionary, getLocale } from "@/i18n/server";
import { dateTag, fill } from "@/i18n/format";

export default async function BoostPage({ params }: { params: Promise<{ serviceId: string }> }) {
  const { serviceId } = await params;
  if (!(await isOn("boosts"))) redirect("/services");
  const seller = await getCurrentSellerProfile();
  const supabase = await createClient();
  const [{ data: service }, { data: options }, { data: live }] = await Promise.all([
    supabase
      .from("services")
      .select("id, title, seller_id, status, custom_subcategory, category:categories(name, slug), subcategory:subcategories(*)")
      .eq("id", serviceId)
      .maybeSingle(),
    supabase.from("boost_options").select("id, days, price_lkr").eq("active", true).order("days"),
    supabase
      .from("boosts")
      .select("ends_at")
      .eq("service_id", serviceId)
      .eq("status", "active")
      .gt("ends_at", new Date().toISOString())
      .order("ends_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (!service || service.seller_id !== seller?.id) notFound();
  const t = await getDictionary();
  const b = t.seller.boost;
  const locale = await getLocale();
  const formatDay = (d: string) =>
    new Date(d).toLocaleDateString(dateTag(locale), {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Colombo",
    });
  const cover = listingArt(service as unknown as ListingArtworkSource);
  const active = service.status === "active";
  const list = options ?? [];

  return (
    <div className="pb-24">
      <AppHeader
        title={b.title}
        subtitle={service.title}
        backHref="/services"
        backLabel={t.seller.services.title}
      />
      <div className="px-5 pt-4">
        <div className="overflow-hidden rounded-xl bg-surface-muted">
          {cover ? (
            <img {...artImg(cover, "(min-width: 1024px) 480px, (min-width: 640px) 536px, 94vw")} alt="" className="block h-auto w-full" />
          ) : (
            <span className="flex aspect-video w-full items-center justify-center">
              <Icon name="campaign" className="text-[30px] text-muted-foreground" />
            </span>
          )}
        </div>

        <section className="mt-2.5 rounded-xl border border-border bg-surface-muted p-3.5">
          <h3 className="text-[17px]">{b.howItAppears}</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{b.intro}</p>
        </section>

        {live?.ends_at ? (
          <p className="mt-2.5 flex items-start gap-2 rounded-xl bg-info-bg p-3.5 text-xs font-bold text-info">
            <Icon name="campaign" className="mt-px text-base" />
            {fill(b.boostedUntil, { date: formatDay(live.ends_at) })}
          </p>
        ) : null}

        {!active ? (
          <p className="mt-2.5 flex items-start gap-2 rounded-xl bg-warning-bg p-3.5 text-xs font-bold text-warning">
            <Icon name="info" className="mt-px text-base" />
            {b.notActive}
          </p>
        ) : null}

        {list.length === 0 ? (
          <StateNote artwork="listings"><p>{b.noOptions}</p></StateNote>
        ) : (
          <form action={startBoost} className="mt-4">
            <input type="hidden" name="service_id" value={service.id} />
            <fieldset disabled={!active}>
              <legend className="mb-1.5 text-[13px] font-extrabold">{b.duration}</legend>
              <div className="flex flex-col gap-2">
                {list.map((o, i) => (
                  <label
                    key={o.id}
                    className="flex min-h-[55px] cursor-pointer items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-2.5 transition-colors hover:bg-formula has-[:checked]:border-accent has-[:checked]:bg-accent has-[:checked]:text-accent-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
                  >
                    <input
                      type="radio"
                      name="option_id"
                      value={o.id}
                      defaultChecked={i === 0}
                      className="h-[18px] w-[18px] flex-none accent-current focus-visible:outline-none"
                    />
                    <span className="min-w-0 flex-1 font-extrabold">
                      {o.days === 1 ? b.dayOne : fill(b.dayMany, { count: o.days })}
                    </span>
                    <span className="whitespace-nowrap text-sm font-extrabold">
                      {formatLKR(Number(o.price_lkr))}
                    </span>
                  </label>
                ))}
              </div>
              <Button type="submit" block className="mt-4">
                {b.continuePayment}
              </Button>
            </fieldset>
          </form>
        )}
      </div>
    </div>
  );
}
