import Link from "next/link";
import { getCurrentProfile, getCurrentSellerProfile } from "@/lib/auth";
import { getDictionary } from "@/i18n/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { StateArtwork } from "@/components/ui/state-artwork";
import { setActiveContext } from "@/app/(app)/account/actions";

/**
 * Buying pages (browse, categories, saved, a service, booking it) are for
 * Buying mode only. A seller in Selling mode sees this instead, with one tap
 * to switch; after switching the same page opens as usual.
 */
export async function sellingModeBlock(opts?: { ownSellerId?: string | null }) {
  const profile = await getCurrentProfile();
  if (!profile || profile.active_context !== "seller") return null;
  // A seller may always look at their own ad.
  if (opts?.ownSellerId) {
    const seller = await getCurrentSellerProfile();
    if (seller && seller.id === opts.ownSellerId) return null;
  }
  return <BuyingOnly />;
}

async function BuyingOnly() {
  const t = await getDictionary();
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-sm flex-col items-center justify-center px-6 py-10 text-center">
      <StateArtwork name="marketplace" size={120} />
      <h1 className="mt-5 text-[24px]">{t.nav.buyingOnlyTitle}</h1>
      <p className="mt-2 text-muted-foreground">{t.nav.buyingOnlyBody}</p>
      <form action={setActiveContext} className="mt-6 w-full">
        <input type="hidden" name="context" value="buyer" />
        <Button
          type="submit"
          block
          confirm={{ title: t.ask.toBuying.title, body: t.ask.toBuying.body, confirmLabel: t.ask.toBuying.ok }}
        >
          {t.nav.switchToBuying}
        </Button>
      </form>
      <Link href="/home" className={buttonVariants({ variant: "secondary", block: true, className: "mt-3" })}>
        {t.nav.backToDashboard}
      </Link>
    </main>
  );
}
