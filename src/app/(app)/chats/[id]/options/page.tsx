import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { blockOtherParticipant } from "../actions";
import { getDictionary } from "@/i18n/server";
import { ButtonBase } from "@/components/ui/button-base";

export default async function ChatOptionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const t = await getDictionary();
  const supabase = await createClient();
  const { data: convo } = await supabase
    .from("conversations")
    .select("id, booking_id")
    .eq("id", id)
    .maybeSingle();
  if (!convo) notFound();

  async function block() {
    "use server";
    await blockOtherParticipant(id);
    redirect("/chats");
  }

  const row =
    "flex min-h-[55px] w-full items-center gap-[11px] border-b border-border py-[11px] text-left transition-colors hover:bg-formula";
  const tile = "flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg";

  return (
    <div>
      <AppHeader title={t.account.chat.optionsTitle} backHref={`/chats/${id}`} />

      <div className="px-5 pt-4">
        <div className="border-t border-border">
          {convo.booking_id ? (
            <Link href={`/booking/${convo.booking_id}`} className={row}>
              <span className={`${tile} bg-surface-muted`}>
                <Icon name="event" className="text-[17px]" />
              </span>
              <span className="min-w-0 flex-1 font-extrabold">{t.account.chat.viewBooking}</span>
              <Icon name="chevron_right" className="text-[15px]" />
            </Link>
          ) : null}
          <Link href={`/help/report?booking=${convo.booking_id ?? ""}`} className={row}>
            <span className={`${tile} bg-surface-muted`}>
              <Icon name="flag" className="text-[17px]" />
            </span>
            <span className="min-w-0 flex-1 font-extrabold">{t.account.chat.reportUser}</span>
            <Icon name="chevron_right" className="text-[15px]" />
          </Link>
          <form action={block}>
            <ButtonBase
              type="submit"
              className={row}
              confirm={{
                level: 2,
                tone: "danger",
                title: t.ask.block.title,
                body: t.account.chat.blockNote,
                sureBody: t.ask.block.sure,
                confirmLabel: t.account.chat.blockUser,
              }}
            >
              <span className={`${tile} bg-danger-bg text-danger`}>
                <Icon name="block" className="text-[17px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold leading-snug text-danger">{t.account.chat.blockUser}</span>
                <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                  {t.account.chat.blockNote}
                </span>
              </span>
            </ButtonBase>
          </form>
        </div>
      </div>
    </div>
  );
}
