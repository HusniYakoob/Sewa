import { StateArtwork } from "@/components/ui/state-artwork";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { NicForm } from "./nic-form";
import type { NicStatus } from "@/lib/supabase/types";
import { getDictionary } from "@/i18n/server";

export default async function VerifyNicPage() {
  const t = await getDictionary();
  const n = t.seller.nic;
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const { data } = await supabase
    .from("nic_verifications")
    .select("status, rejection_reason")
    .eq("user_id", profile?.id ?? "")
    .maybeSingle();
  const nic = data as { status: NicStatus; rejection_reason: string | null } | null;

  const showForm = nic?.status !== "approved" && nic?.status !== "pending";

  return (
    <div className="pb-24">
      <AppHeader
        title={showForm ? n.formTitle : n.identity}
        subtitle={showForm ? n.formIntro : undefined}
        backHref="/account"
        backLabel={t.nav.account}
      />

      {nic?.status === "approved" ? (
        <div className="mx-5 mt-4 flex items-center gap-3 rounded-xl bg-success-bg p-3.5 text-success">
          <StateArtwork name="identity" size={44} />
          <p className="text-sm font-bold">{n.verified}</p>
        </div>
      ) : nic?.status === "pending" ? (
        <div className="mx-5 mt-4 flex items-center gap-3 rounded-xl bg-warning-bg p-3.5 text-warning">
          <StateArtwork name="activity" size={44} />
          <p className="text-sm font-bold">{n.inProgress}</p>
        </div>
      ) : (
        <>
          {nic?.status === "rejected" ? (
            <section className="mx-5 mt-4 rounded-xl bg-danger-bg p-3.5 text-danger">
              <h2 className="flex items-center gap-2 text-[17px]">
                <Icon name="gpp_bad" className="text-[20px]" />
                {n.rejectedTitle}
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed">
                {nic.rejection_reason || n.rejectedDefault} {n.fixAndResubmit}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs">
                <Icon name="support_agent" className="text-base" />
                {n.mistake}
                <Link href="/help" className="inline-flex min-h-11 items-center font-extrabold underline underline-offset-2">
                  {n.contactSupport}
                </Link>
              </p>
            </section>
          ) : null}
          <NicForm />
        </>
      )}
    </div>
  );
}
