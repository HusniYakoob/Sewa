/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { AppHeader } from "@/components/nav/app-header";
import { CAMPAIGN_ART } from "@/lib/category-art";
import { getDictionary } from "@/i18n/server";
import { becomeSeller } from "./actions";
import { artImg } from "@/lib/art-image";

export default async function BecomeSellerPage() {
  const t = await getDictionary();
  const words = t.auth.becomeSeller;
  const BENEFITS = [
    { icon: "schedule", title: words.scheduleTitle, description: words.scheduleBody },
    { icon: "account_balance", title: words.paidTitle, description: words.paidBody },
    { icon: "trending_up", title: words.growTitle, description: words.growBody },
  ];

  return (
    <div>
      <AppHeader backHref="/account" title={words.title} subtitle={words.intro} />

      <div className="px-5 pt-4">
        <Badge variant="brand">
          <Icon name="bolt" className="text-[13px]" />
          {words.badge}
        </Badge>

        <img
          {...artImg(CAMPAIGN_ART.seller, "(min-width: 1024px) 800px, 100vw")}
          alt=""
          className="mt-3 block h-auto w-full rounded-xl"
        />

        <div className="mt-3 rounded-xl bg-accent p-3.5 text-accent-foreground">
          <p className="text-[11px] font-extrabold uppercase">{words.avgLabel}</p>
          <p className="mt-1 text-[31px] font-extrabold leading-none tracking-tight">
            {"90%"}
            <span className="text-sm font-bold">{words.perMonth}</span>
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold">
            <Icon name="account_balance" className="text-base" />
            {words.topEarners}
          </p>
        </div>

        <div className="mt-3 border-t border-border">
          {BENEFITS.map((b) => (
            <div key={b.title} className="flex min-h-[59px] items-center gap-3 border-b border-border py-2.5">
              <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                <Icon name={b.icon} className="text-[17px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold leading-snug">{b.title}</p>
                <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{b.description}</p>
              </div>
            </div>
          ))}
        </div>

        <form action={becomeSeller} className="mt-6">
          <Button
            type="submit"
            block
            confirm={{ title: t.ask.becomeSeller.title, body: t.ask.becomeSeller.body, confirmLabel: t.ask.becomeSeller.ok }}
          >
            <Icon name="storefront" />
            {words.startSelling}
          </Button>
        </form>
        <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">{words.startNote}</p>
        <Link href="/plans" className={buttonVariants({ variant: "secondary", block: true, className: "mt-4" })}>
          {words.seePlans}
        </Link>
      </div>
    </div>
  );
}
