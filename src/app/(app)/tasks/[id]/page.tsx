/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/nav/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Notice, Panel } from "@/app/(app)/booking/[id]/booking-ui";
import { TaskActions } from "@/components/tasks/task-actions";
import { getAuthUser } from "@/lib/auth";
import { isUuid } from "@/lib/server/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatLKR } from "@/lib/pricing";
import { TASK_BADGE, TASK_MAX_DAYS, offerTotal, taskPhotoUrl, type TaskStatus } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate, formatDateTime, slAddDays, slDayKey } from "@/i18n/format";
import type { Dictionary, Locale } from "@/i18n/dictionaries";
import { taskStateLabel, taskWhenLabel } from "../labels";
import {
  AcceptOffer,
  AnswerForm,
  AskForm,
  OfferForm,
  TaskPhotos,
  WithdrawOfferButton,
  type OfferAd,
} from "./parts";
import { MarqueeText } from "@/components/ui/marquee-text";

type Task = {
  id: string;
  buyer_id: string;
  category_id: string;
  title: string;
  details: string;
  area_name: string;
  district: string | null;
  when_type: string;
  when_date: string | null;
  time_of_day: string;
  budget: number | null;
  budget_unit: "job" | "hour";
  status: TaskStatus;
  review_note: string | null;
  expires_at: string | null;
  booking_id: string | null;
  created_at: string;
  category: { name: string } | null;
  subcategory: { name: string } | null;
  buyer: { full_name: string | null } | null;
  photos: { id: string; path: string; sort_order: number }[];
};

type Offer = {
  id: string;
  seller_id: string;
  service_id: string;
  price_unit: "job" | "hour";
  amount: number;
  hours: number | null;
  message: string;
  start_at: string;
  status: string;
  low_price: boolean;
  created_at: string;
  seller: {
    nic_verified: boolean;
    rating: number;
    total_reviews: number;
    total_bookings: number;
    profile: { full_name: string | null; avatar_url: string | null } | null;
  } | null;
  service: { title: string } | null;
};

type Question = {
  id: string;
  seller_id: string;
  question: string;
  answer: string | null;
  created_at: string;
  seller: { profile: { full_name: string | null } | null } | null;
};

const OFFER_SELECT =
  "id, seller_id, service_id, price_unit, amount, hours, message, start_at, status, low_price, created_at, seller:seller_profiles(nic_verified, rating, total_reviews, total_bookings, profile:profiles(full_name, avatar_url)), service:services(title)";

function firstName(name: string | null | undefined): string {
  return (name ?? "").trim().split(/\s+/)[0] ?? "";
}

/** A higher score shows first under Best Match: trust and track record, then price. */
function matchScore(o: Offer): number {
  const s = o.seller;
  if (!s) return 0;
  const rating = s.total_reviews > 0 ? Number(s.rating) : 3.5;
  return (s.nic_verified ? 2 : 0) + rating + Math.log10(1 + Number(s.total_bookings)) - (o.low_price ? 1 : 0);
}

function slClock(at: string): string {
  return new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Colombo" });
}

export default async function TaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ done?: string; sort?: string; photos?: string }>;
}) {
  const { id } = await params;
  const { done, sort, photos: photoNote } = await searchParams;
  if (!isUuid(id)) notFound();
  const user = await getAuthUser();
  if (!user) notFound();
  const t = await getDictionary();
  const w = t.tasks;
  const locale = await getLocale();
  const admin = createAdminClient();

  const { data } = await admin
    .from("tasks")
    .select(
      "id, buyer_id, category_id, title, details, area_name, district, when_type, when_date, time_of_day, budget, budget_unit, status, review_note, expires_at, booking_id, created_at, category:categories(name), subcategory:subcategories(name), buyer:profiles!tasks_buyer_id_fkey(full_name), photos:task_photos(id, path, sort_order)",
    )
    .eq("id", id)
    .maybeSingle();
  const task = data as unknown as Task | null;
  if (!task) notFound();
  const isBuyer = task.buyer_id === user.id;

  const { data: sellerRow } = isBuyer
    ? { data: null }
    : await admin
        .from("seller_profiles")
        .select("id, nic_verified, suspended, commission_rate, profile_public")
        .eq("user_id", user.id)
        .maybeSingle();
  const seller = sellerRow as { id: string; nic_verified: boolean; suspended: boolean; commission_rate: number; profile_public: boolean } | null;

  // The provider's own offers on this task, newest first.
  const { data: mineData } = seller
    ? await admin.from("task_offers").select(OFFER_SELECT).eq("task_id", task.id).eq("seller_id", seller.id).order("created_at", { ascending: false })
    : { data: [] };
  const mine = (mineData ?? []) as unknown as Offer[];

  // Others see a task only while it is open, or once they have offered on it.
  if (!isBuyer && task.status !== "open" && mine.length === 0) notFound();

  const { data: qData } = await admin
    .from("task_questions")
    .select("id, seller_id, question, answer, created_at, seller:seller_profiles(profile:profiles(full_name))")
    .eq("task_id", task.id)
    .is("hidden_at", null)
    .order("created_at");
  const questions = (qData ?? []) as unknown as Question[];

  const photos = [...task.photos].sort((a, b) => a.sort_order - b.sort_order).map((p) => ({ id: p.id, url: taskPhotoUrl(p.path) }));
  const day = (d: string) => formatDate(`${d}T12:00:00+05:30`, locale);
  const budget = task.budget
    ? fill(task.budget_unit === "hour" ? w.budgetHour : w.budgetJob, { amount: formatLKR(task.budget) })
    : w.noBudget;
  const editable = isBuyer && (task.status === "review" || task.status === "changes");
  const doneText = { posted: w.donePosted, saved: w.doneSaved, closed: w.doneClosed }[done ?? ""];

  return (
    <div className="pb-24">
      <AppHeader
        title={task.title}
        backHref={isBuyer ? "/tasks" : "/tasks/near"}
        backLabel={isBuyer ? w.myTitle : w.nearTitle}
      />
      <div className="flex flex-col gap-4 px-5 pt-3 lg:max-w-[720px]">
        {doneText ? (
          <Notice tone="success" icon="check_circle">
            {doneText}
          </Notice>
        ) : null}
        {photoNote === "missed" && isBuyer ? (
          <Notice tone="warning" icon="warning">
            {w.photosMissed}
          </Notice>
        ) : null}

        {isBuyer ? <BuyerStatus task={task} w={w} locale={locale} /> : <ProviderStatus task={task} mine={mine[0] ?? null} w={w} locale={locale} />}

        <Panel>
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <Badge variant={TASK_BADGE[task.status]}>{taskStateLabel(task.status, w)}</Badge>
              <span className="text-[11px] font-semibold text-muted-foreground">
                {fill(w.postedAgo, { date: formatDate(task.created_at, locale) })}
              </span>
            </span>
            {isBuyer ? <TaskActions taskId={task.id} title={task.title} status={task.status} className="-my-1 h-10 w-10" /> : null}
          </div>
          <h2 className="mt-3 text-lg font-extrabold leading-snug tracking-tight [overflow-wrap:anywhere]">{task.title}</h2>
          <ul className="mt-3 flex flex-col gap-2 text-[13px]">
            <li className="flex items-center gap-2">
              <Icon name="briefcase" className="text-[1.05rem] text-muted-foreground" />
              {[task.category?.name, task.subcategory?.name].filter(Boolean).join(" · ")}
            </li>
            <li className="flex items-center gap-2">
              <Icon name="location_on" className="text-[1.05rem] text-muted-foreground" />
              {[task.area_name, task.district].filter(Boolean).join(", ")}
            </li>
            <li className="flex items-center gap-2">
              <Icon name="calendar_month" className="text-[1.05rem] text-muted-foreground" />
              {taskWhenLabel(task, w, day)}
            </li>
            <li className="flex items-center gap-2">
              <Icon name="payments" className="text-[1.05rem] text-muted-foreground" />
              {budget}
            </li>
            {!isBuyer && task.buyer?.full_name ? (
              <li className="flex items-center gap-2">
                <Icon name="person" className="text-[1.05rem] text-muted-foreground" />
                {fill(w.postedBy, { name: firstName(task.buyer.full_name) })}
              </li>
            ) : null}
          </ul>
          <p className="mt-4 text-[11px] font-extrabold uppercase text-muted-foreground">{w.details}</p>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed [overflow-wrap:anywhere]">{task.details}</p>
        </Panel>

        {editable ? (
          <Panel title={w.photos}>
            <p className="-mt-1 mb-3 text-xs leading-relaxed text-muted-foreground">{w.photosHint}</p>
            <TaskPhotos taskId={task.id} initial={photos} />
          </Panel>
        ) : photos.length > 0 ? (
          <Panel title={w.photos}>
            <ul className="grid grid-cols-3 gap-2">
              {photos.map((p, i) => (
                <li key={p.id} className="aspect-square overflow-hidden rounded-lg bg-surface-muted">
                  <a href={p.url} target="_blank" rel="noreferrer" className="block h-full w-full">
                    <img src={p.url} alt={fill(t.seller.photos.photoN, { n: i + 1 })} className="h-full w-full object-cover" />
                  </a>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}

        {task.status !== "review" && task.status !== "changes" ? (
          <Panel title={w.questions}>
            {questions.length === 0 ? (
              <p className="mt-1 text-[13px] text-muted-foreground">{w.questionsNone}</p>
            ) : (
              <ul className="mt-2 flex flex-col divide-y divide-border">
                {questions.map((q) => (
                  <li key={q.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-[11px] font-extrabold text-muted-foreground">
                      {firstName(q.seller?.profile?.full_name)} · {formatDate(q.created_at, locale)}
                    </p>
                    <p className="mt-1 text-sm font-semibold leading-relaxed [overflow-wrap:anywhere]">{q.question}</p>
                    {q.answer ? (
                      <p className="mt-2 rounded-lg bg-surface-muted p-2.5 text-[13px] leading-relaxed [overflow-wrap:anywhere]">
                        <b className="mr-1">{w.answered}:</b>
                        {q.answer}
                      </p>
                    ) : isBuyer && task.status === "open" ? (
                      <AnswerForm questionId={q.id} />
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground">{w.waitingAnswer}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {!isBuyer && task.status === "open" && seller?.nic_verified && !seller.suspended && seller.profile_public !== false ? (
              <div className="mt-4 border-t border-border pt-4">
                <AskForm taskId={task.id} />
              </div>
            ) : null}
          </Panel>
        ) : null}

        {isBuyer && !editable && task.status !== "removed" ? (
          <BuyerOffers task={task} sort={sort === "price" ? "price" : "match"} t={t} locale={locale} />
        ) : null}

        {!isBuyer ? <ProviderOffer task={task} seller={seller} mine={mine} t={t} locale={locale} /> : null}
      </div>
    </div>
  );
}

function BuyerStatus({ task, w, locale }: { task: Task; w: Dictionary["tasks"]; locale: Locale }) {
  switch (task.status) {
    case "review":
      return <Notice icon="clock">{w.noteReview}</Notice>;
    case "changes":
      return (
        <Notice tone="warning" icon="edit">
          {fill(w.noteChanges, { note: task.review_note ?? "" })}
        </Notice>
      );
    case "open":
      return (
        <Notice tone="success" icon="check_circle">
          {fill(w.noteOpen, { date: task.expires_at ? formatDateTime(task.expires_at, locale) : "" })}
        </Notice>
      );
    case "assigned":
      return (
        <Notice tone="success" icon="check_circle">
          {w.noteAssigned}
          {task.booking_id ? (
            <Link href={`/booking/${task.booking_id}`} className="mt-2 block font-extrabold underline underline-offset-2">
              {w.viewBooking}
            </Link>
          ) : null}
        </Notice>
      );
    case "closed":
      return <Notice icon="info">{w.noteClosed}</Notice>;
    case "expired":
      return (
        <Notice icon="info">
          {w.noteExpired}
          <Link href="/tasks/new" className="mt-2 block font-extrabold underline underline-offset-2">
            {w.postAgain}
          </Link>
        </Notice>
      );
    case "removed":
      return (
        <Notice tone="danger" icon="alert">
          {fill(w.noteRemoved, { note: task.review_note ?? "" })}
        </Notice>
      );
  }
}

function ProviderStatus({
  task,
  mine,
  w,
  locale,
}: {
  task: Task;
  mine: Offer | null;
  w: Dictionary["tasks"];
  locale: Locale;
}) {
  if (mine?.status === "accepted") {
    return (
      <Notice tone="success" icon="check_circle">
        {w.wonNote}
        {task.booking_id ? (
          <Link href={`/booking/${task.booking_id}`} className="mt-2 block font-extrabold underline underline-offset-2">
            {w.viewJob}
          </Link>
        ) : null}
      </Notice>
    );
  }
  if (task.status === "assigned") return <Notice icon="info">{w.takenNote}</Notice>;
  if (task.status !== "open") return <Notice icon="info">{w.closedNote}</Notice>;
  return (
    <Notice icon="clock">{fill(w.noteOpen, { date: task.expires_at ? formatDateTime(task.expires_at, locale) : "" })}</Notice>
  );
}

function OfferPriceLine({ o, w }: { o: Offer; w: Dictionary["tasks"] }) {
  const hours = Number(o.hours ?? 1);
  return (
    <>
      <span className="text-[17px] font-extrabold tabular-nums">
        {o.price_unit === "hour"
          ? fill(w.priceHour, { amount: formatLKR(o.amount), hours: `${hours} h` })
          : fill(w.priceJob, { amount: formatLKR(o.amount) })}
      </span>
      {o.price_unit === "hour" ? (
        <span className="block text-xs text-muted-foreground">{fill(w.totalFor, { amount: formatLKR(offerTotal(o)) })}</span>
      ) : null}
    </>
  );
}

async function BuyerOffers({
  task,
  sort,
  t,
  locale,
}: {
  task: Task;
  sort: "match" | "price";
  t: Dictionary;
  locale: Locale;
}) {
  const w = t.tasks;
  const admin = createAdminClient();
  const { data } = await admin.from("task_offers").select(OFFER_SELECT).eq("task_id", task.id).in("status", ["active", "accepted"]);
  const offers = ((data ?? []) as unknown as Offer[]).sort((a, b) =>
    a.status === "accepted"
      ? -1
      : b.status === "accepted"
        ? 1
        : sort === "price"
          ? offerTotal(a) - offerTotal(b)
          : matchScore(b) - matchScore(a) || offerTotal(a) - offerTotal(b),
  );

  return (
    <Panel
      title={`${w.offers}${offers.length ? ` (${offers.length})` : ""}`}
      action={
        offers.length > 1 ? (
          <span className="flex gap-1 text-xs font-extrabold">
            {(["match", "price"] as const).map((s) => (
              <Link
                key={s}
                href={s === "match" ? `/tasks/${task.id}` : `/tasks/${task.id}?sort=price`}
                aria-current={sort === s ? "true" : undefined}
                className={cn(
                  "rounded-full px-2.5 py-1.5",
                  sort === s ? "bg-foreground text-background" : "text-muted-foreground hover:bg-hover",
                )}
              >
                {s === "match" ? w.sortMatch : w.sortPrice}
              </Link>
            ))}
          </span>
        ) : undefined
      }
    >
      {offers.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">{task.status === "open" ? w.offersNone : w.noOffers}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {offers.map((o) => {
            const s = o.seller;
            const name = s?.profile?.full_name ?? "";
            const start = fill(w.startsAt, { date: formatDateTime(o.start_at, locale) });
            return (
              <li key={o.id} className={cn("rounded-xl border p-3.5", o.status === "accepted" ? "border-success" : "border-border")}>
                <div className="flex items-center gap-3">
                  <Avatar avatarUrl={s?.profile?.avatar_url} name={name} />
                  <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 items-center gap-1 text-[15px] font-extrabold">
                      <MarqueeText className="min-w-0">{name}</MarqueeText>
                      {s?.nic_verified ? (
                        <Icon name="verified" label={t.browse.card.verified} className="flex-none text-[15px] text-success" />
                      ) : null}
                    </p>
                    <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      {s?.total_reviews ? (
                        <span className="flex items-center gap-0.5">
                          <Icon name="star" filled className="star-on text-[0.9rem]" />
                          {Number(s.rating).toFixed(1)} ({s.total_reviews})
                        </span>
                      ) : null}
                      <span>{s?.total_bookings ? fill(w.jobsDone, { count: s.total_bookings }) : w.newProvider}</span>
                    </p>
                  </div>
                  {o.status === "accepted" ? <Badge variant="success">{w.offerStatusAccepted}</Badge> : null}
                </div>
                {o.low_price ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Badge variant="warning">
                      <Icon name="info" /> {w.lowPrice}
                    </Badge>
                  </div>
                ) : null}
                <div className="mt-3">
                  <OfferPriceLine o={o} w={w} />
                </div>
                <p className="mt-1 text-xs font-semibold text-muted-foreground">{start}</p>
                {o.service?.title ? <p className="mt-0.5 text-xs text-muted-foreground">{o.service.title}</p> : null}
                <p className="mt-2.5 whitespace-pre-line text-[13px] leading-relaxed [overflow-wrap:anywhere]">{o.message}</p>
                {task.status === "open" && o.status === "active" ? (
                  <AcceptOffer
                    offer={{ id: o.id, sellerName: name, price_unit: o.price_unit, amount: Number(o.amount), hours: o.hours, start_at: o.start_at }}
                    priceLabel={w.offerPrice}
                    startLabel={start}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

async function ProviderOffer({
  task,
  seller,
  mine,
  t,
  locale,
}: {
  task: Task;
  seller: { id: string; nic_verified: boolean; suspended: boolean; commission_rate: number; profile_public: boolean } | null;
  mine: Offer[];
  t: Dictionary;
  locale: Locale;
}) {
  const w = t.tasks;
  const active = mine.find((o) => o.status === "active") ?? null;
  const last = mine[0] ?? null;

  if (task.status !== "open") {
    if (!last) return null;
    return (
      <Panel title={w.youOffered}>
        <OfferPriceLine o={last} w={w} />
        <p className="mt-1 text-xs text-muted-foreground">{fill(w.startsAt, { date: formatDateTime(last.start_at, locale) })}</p>
      </Panel>
    );
  }
  if (!seller || !seller.nic_verified || seller.suspended) {
    return (
      <Panel title={w.yourOffer}>
        <p className="text-[13px] leading-relaxed text-muted-foreground">{w.nearNic}</p>
        {seller && !seller.suspended ? (
          <Link href="/verify-nic" className={cn(buttonVariants({ variant: "secondary", block: true }), "mt-3")}>
            <Icon name="verified" /> {t.seller.services.verifyNic}
          </Link>
        ) : null}
      </Panel>
    );
  }

  if (seller.profile_public === false) {
    return (
      <Panel title={w.yourOffer}>
        <p className="text-[13px] leading-relaxed text-muted-foreground">{w.errPrivate}</p>
        <Link href="/seller-profile" className={cn(buttonVariants({ variant: "secondary", block: true }), "mt-3")}>
          <Icon name="visibility" /> {t.sp.hub.title}
        </Link>
      </Panel>
    );
  }

  const admin = createAdminClient();
  const { data } = await admin
    .from("services")
    .select("id, title, price_unit")
    .eq("seller_id", seller.id)
    .eq("category_id", task.category_id)
    .eq("status", "active")
    .is("deleted_at", null)
    .order("created_at");
  const ads = (data ?? []) as OfferAd[];
  if (ads.length === 0) {
    return (
      <Panel title={w.yourOffer}>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          {fill(w.noAdInCategory, { category: task.category?.name ?? "" })}
        </p>
      </Panel>
    );
  }

  const today = slDayKey();
  return (
    <Panel title={w.yourOffer}>
      <OfferForm
        taskId={task.id}
        ads={ads}
        commissionRate={Number(seller.commission_rate ?? 0.1)}
        minDate={today}
        maxDate={slAddDays(today, TASK_MAX_DAYS)}
        existing={
          active
            ? {
                id: active.id,
                sellerName: "",
                service_id: active.service_id,
                price_unit: active.price_unit,
                amount: Number(active.amount),
                hours: active.hours,
                start_at: active.start_at,
                message: active.message,
                date: slDayKey(active.start_at),
                time: slClock(active.start_at),
              }
            : null
        }
      />
      {active ? (
        <div className="mt-2">
          <WithdrawOfferButton offerId={active.id} />
        </div>
      ) : null}
    </Panel>
  );
}
