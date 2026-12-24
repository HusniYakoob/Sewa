import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile, getCurrentSellerProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Avatar } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ShareButtons } from "@/components/seller/share-card";
import { loadSellerCard } from "@/lib/server/seller-card";
import { profilePath, siteUrl } from "@/lib/seller-page";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { cn } from "@/lib/utils";
import { VisibilitySwitch } from "./share/share-forms";
import { MarqueeText } from "@/components/ui/marquee-text";
import { nowMs } from "@/lib/clock";
import { nextStep, readRankParts, shownScore } from "@/lib/ratings";

/**
 * Seller Profile: one place for everything buyers see about the seller,
 * split into small sections, each with its own edit page:
 *   Public Profile: name and photo, headline and about, areas, hours, work photos
 *   Your Services: show or hide each ad
 *   Sharing and Privacy: the profile link and card, Public or Private
 *   Private: contact details (Settings), never shown on the profile
 */
export default async function SellerProfilePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  const seller = await getCurrentSellerProfile();
  if (!seller) redirect("/account");
  const [t, card] = await Promise.all([getDictionary(), loadSellerCard({ id: seller.id })]);
  if (!card) redirect("/account");
  const h = t.sp.hub;

  const supabase = await createClient();
  const { data: ads } = await supabase
    .from("services")
    .select("status, review_status, hidden_at")
    .eq("seller_id", seller.id)
    .neq("review_status", "removed");
  const list = (ads ?? []) as { status: string; review_status: string; hidden_at: string | null }[];
  const { count: unansweredCount } = await supabase
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", seller.id)
    .is("reply", null)
    .is("hidden_at", null)
    .lte("visible_at", new Date(nowMs()).toISOString());
  const unanswered = unansweredCount ?? 0;
  const parts = readRankParts((seller as unknown as { rank_parts: unknown }).rank_parts);
  const live = list.filter((a) => a.status === "active").length;
  const hidden = list.length - live;

  const name = card.name || profile.full_name || t.browse.common.sewaPro;
  const path = profilePath(card.handle, card.id);
  const url = siteUrl() + path;
  const areasNote =
    card.areas.length === 0 ? h.rowAreasNone : card.areas.length === 1 ? h.rowAreasOne : fill(h.rowAreasMany, { count: card.areas.length });

  return (
    <div className="pb-24">
      <AppHeader title={h.title} subtitle={h.intro} backHref="/account" backLabel={t.nav.account} />

      <div className="mx-auto px-5 pt-4 lg:max-w-[720px]">
        {/* Who buyers see, with the share link */}
        <section className="card-texture rounded-xl border border-border p-2.5">
          <div className="texture-plate p-3.5">
            <div className="flex items-center gap-3.5">
              <Avatar avatarUrl={card.avatarUrl} name={name} className="photo-ring h-16 w-16 text-xl" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5">
                  <MarqueeText className="font-title text-[20px] leading-tight">{name}</MarqueeText>
                  {card.verified ? (
                    <Icon name="verified" label={t.sp.card.verified} className="flex-none text-[17px] text-success" />
                  ) : null}
                </p>
                <MarqueeText className="mt-0.5 text-[13px] text-muted-foreground">{card.headline || h.rowAboutEmpty}</MarqueeText>
                <span
                  className={cn(
                    "mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold",
                    card.isPublic ? "bg-success-bg text-success" : "bg-surface-muted text-foreground",
                  )}
                >
                  <Icon name={card.isPublic ? "visibility" : "lock"} className="text-[12px]" />
                  {card.isPublic ? h.statusPublic : h.statusPrivate}
                </span>
              </div>
              <Link
                href={path}
                aria-label={h.publicPreview}
                title={h.publicPreview}
                className={cn(buttonVariants({ variant: "secondary", size: "icon" }), "h-10 w-10 flex-none self-start")}
              >
                <Icon name="visibility" className="text-[18px]" />
              </Link>
            </div>
            <ShareButtons url={url} title={name} className="mt-3.5" />
          </div>
        </section>

        <Group title={h.groupPublic} note={h.groupPublicNote}>
          <Row href="/account/edit" icon="person" title={h.rowName} note={name} />
          <Row href="/seller-profile/about" icon="edit_note" title={h.rowAbout} note={card.headline || h.rowAboutEmpty} />
          <Row href="/seller-profile/areas" icon="location_on" title={h.rowAreas} note={areasNote} />
          <Row href="/seller-profile/hours" icon="schedule" title={h.rowHours} note={h.rowHoursNote} />
          <Row
            href="/seller-profile/photos"
            icon="photo_library"
            title={h.rowPhotos}
            note={fill(h.rowPhotosN, { count: card.photos.length, max: card.photoLimit })}
          />
        </Group>

        <Group title={t.ratings.groupReviews}>
          <Row
            href="/seller-profile/reviews"
            icon="star"
            title={t.ratings.reviewsTitle}
            note={
              unanswered === 0 ? t.ratings.allAnswered : unanswered === 1 ? t.ratings.unansweredOne : fill(t.ratings.unanswered, { count: unanswered })
            }
          />
          <Row
            href="/seller-profile/score"
            icon="trending_up"
            title={t.ratings.profileTitle}
            note={
              parts
                ? `${fill(t.ratings.scoreOf, { score: shownScore(parts) })} · ${t.ratings.steps[nextStep(parts, unanswered)]}`
                : t.ratings.steps[nextStep(null, unanswered)]
            }
          />
        </Group>

        <Group title={h.groupServices}>
          <Row
            href="/seller-profile/services"
            icon="visibility"
            title={h.rowServices}
            note={fill(h.rowServicesN, { live, hidden })}
          />
        </Group>

        <Group title={h.groupSharing}>
          <Row href="/seller-profile/share" icon="link" title={h.rowShare} note={url.replace(/^https?:\/\//, "")} />
          <VisibilitySwitch isPublic={card.isPublic} />
        </Group>

        <Group title={h.groupPrivate} note={h.groupPrivateNote}>
          <Row href="/settings/phone" icon="call" title={h.rowContact} note={h.rowContactNote} />
        </Group>
      </div>
    </div>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="text-[19px]">{title}</h2>
      {note ? <p className="mt-0.5 text-xs text-muted-foreground">{note}</p> : null}
      <div className="mt-2 border-t border-border">{children}</div>
    </section>
  );
}

function Row({ href, icon, title, note }: { href: string; icon: string; title: string; note: string }) {
  return (
    <Link
      href={href}
      className="flex min-h-[58px] items-center gap-[11px] border-b border-border py-[11px] transition-colors hover:bg-formula"
    >
      <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
        <Icon name={icon} className="text-[17px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold leading-snug">{title}</span>
        <MarqueeText className="mt-0.5 text-xs leading-snug text-muted-foreground">{note}</MarqueeText>
      </span>
      <Icon name="chevron_right" className="text-[15px]" />
    </Link>
  );
}
