/* eslint-disable @next/next/no-img-element */
import { ReasonPicker } from "@/app/admin/reason-picker";
import { NIC_REJECT } from "@/app/admin/reasons";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { approveNic, rejectNic } from "../actions";
import { ActionPanel, Notice, PageTitle, rowButton } from "../ui";

/**
 * NIC review queue. Photos are shown through links that work for two minutes
 * and are deleted as soon as you approve or reject.
 */
export default async function AdminNicPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("nic");
  if (!ctx) redirect("/home");
  const { data } = await ctx.admin
    .from("nic_verifications")
    .select("user_id, nic_last4, full_name, date_of_birth, document_url, selfie_url, created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(20);

  const rows = (data ?? []) as {
    user_id: string;
    nic_last4: string | null;
    full_name: string | null;
    date_of_birth: string | null;
    document_url: string | null;
    selfie_url: string | null;
  }[];

  const bucket = ctx.admin.storage.from("nic-documents");
  async function signed(path: string | null): Promise<string | null> {
    if (!path) return null;
    const { data } = await bucket.createSignedUrl(path, 120);
    return data?.signedUrl ?? null;
  }
  const items = await Promise.all(
    rows.map(async (r) => ({ ...r, docUrl: await signed(r.document_url), selfieUrl: await signed(r.selfie_url) })),
  );

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle
        sub="Check that the name, NIC photo and selfie match. Photos are deleted once you decide."
      >
        NIC Verification
      </PageTitle>
      {items.length === 0 ? (
        <EmptyState icon="badge" artwork="activity" title="No submissions to review" />
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((r) => (
            <li key={r.user_id}>
              <Card className="p-[15px]">
                <div className="flex items-start gap-[11px]">
                  <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                    <Icon name="person" className="text-[17px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[17px] font-extrabold">{r.full_name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      NIC ending {r.nic_last4 ?? "unknown"}
                      {r.date_of_birth ? ` · Born ${r.date_of_birth}` : ""}
                    </p>
                  </div>
                  <Badge variant="warning">Awaiting Review</Badge>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-[9px] sm:grid-cols-2">
                  {[
                    { url: r.docUrl, alt: "NIC photo" },
                    { url: r.selfieUrl, alt: "Selfie with NIC" },
                  ].map((p) =>
                    p.url ? (
                      <a
                        key={p.alt}
                        href={p.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="block overflow-hidden rounded-xl border border-border"
                      >
                        <img
                          src={p.url}
                          alt={p.alt}
                          referrerPolicy="no-referrer"
                          className="h-56 w-full bg-surface-muted object-cover"
                        />
                        <span className="block border-t border-border px-3 py-2 text-xs font-bold">{p.alt}</span>
                      </a>
                    ) : (
                      <p
                        key={p.alt}
                        className="flex h-56 items-center justify-center rounded-xl border border-border bg-surface-muted text-[13px] text-muted-foreground"
                      >
                        {p.alt} missing
                      </p>
                    ),
                  )}
                </div>
                <div className="mt-4 flex flex-col gap-[9px] border-t border-border pt-4">
                  <form action={approveNic}>
                    <input type="hidden" name="user_id" value={r.user_id} />
                    <Button
                      size="sm"
                      type="submit"
                      className={rowButton}
                      confirm={{
                        level: 2,
                        title: "Approve This NIC?",
                        body: "Check that the name, number and photo match the card and the selfie. Approving lets this seller publish ads and receive payouts.",
                        sureBody: "Payouts will only go to a bank account in this NIC's name. Approve only if you are sure it is genuine.",
                        confirmLabel: "Approve NIC",
                      }}
                    >
                      <Icon name="verified" filled /> Approve
                    </Button>
                  </form>
                  <ActionPanel icon="close" tone="danger" label="Reject" hint="The seller sends new photos">
                  <form action={rejectNic} className="flex flex-col gap-[9px]">
                    <input type="hidden" name="user_id" value={r.user_id} />
                    <ReasonPicker reasons={NIC_REJECT} required label="Reason shown to the seller" placeholder="Or type the reason shown to the seller" />
                    <Button
                      size="sm"
                      variant="destructive"
                      type="submit"
                      className={rowButton}
                      confirm={{
                        tone: "danger",
                        title: "Reject This NIC?",
                        body: "The seller sees your reason and has to send new photos before they can publish ads.",
                        confirmLabel: "Reject NIC",
                      }}
                    >
                      Reject NIC
                    </Button>
                  </form>
                  </ActionPanel>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
