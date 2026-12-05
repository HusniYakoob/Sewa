import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSellerProfile } from "@/lib/auth";
import { isOn } from "@/lib/server/settings";
import { formatDay } from "@/lib/server/money";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { startBoost } from "../actions";

export default async function BoostPage({ params }: { params: Promise<{ serviceId: string }> }) {
  const { serviceId } = await params;
  if (!(await isOn("boosts"))) redirect("/services");
  const seller = await getCurrentSellerProfile();
  const supabase = await createClient();
  const [{ data: service }, { data: options }, { data: live }] = await Promise.all([
    supabase.from("services").select("id, title, seller_id, status").eq("id", serviceId).maybeSingle(),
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

  return (
    <div className="pb-24">
      <AppHeader title="Boost Your Ad" backHref="/services" />
      <div className="px-[22px] pt-2">
        <p className="text-[15px] font-extrabold">{service.title}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          A boosted ad shows near the top of its category and on Home, marked Sponsored. Boosting
          does not change your rating or badges; those are earned from real jobs.
        </p>
        {live?.ends_at ? (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-brand-tint px-3.5 py-3 text-xs">
            <Icon name="campaign" className="text-base text-brand-text" />
            Boosted until {formatDay(live.ends_at)}. A new boost starts when this one ends.
          </p>
        ) : null}
        <div className="mt-4 flex flex-col gap-2.5">
          {(options ?? []).map((o) => (
            <form key={o.id} action={startBoost}>
              <input type="hidden" name="service_id" value={service.id} />
              <input type="hidden" name="option_id" value={o.id} />
              <button
                type="submit"
                disabled={service.status !== "active"}
                className="flex w-full items-center justify-between rounded-2xl border-[1.5px] border-border bg-surface p-4 text-left disabled:opacity-50"
              >
                <span className="text-[14px] font-extrabold">{o.days} Days</span>
                <span className="text-sm font-extrabold text-brand-text">{formatLKR(Number(o.price_lkr))}</span>
              </button>
            </form>
          ))}
        </div>
      </div>
    </div>
  );
}
