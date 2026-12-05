/* eslint-disable @next/next/no-img-element */
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { approveNic, rejectNic } from "../actions";
import { Notice, PageTitle } from "../ui";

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
  const ctx = await requireAdmin();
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
      <PageTitle sub="Check that the name, NIC photo and selfie match. Photos are deleted once you decide.">
        NIC Verification
      </PageTitle>
      {items.length === 0 ? (
        <EmptyState icon="badge" title="No submissions to review" />
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((r) => (
            <li key={r.user_id}>
              <Card>
                <p className="font-semibold">{r.full_name}</p>
                <p className="text-sm text-muted-foreground">
                  NIC ending {r.nic_last4 ?? "unknown"}
                  {r.date_of_birth ? ` · Born ${r.date_of_birth}` : ""}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {[
                    { url: r.docUrl, alt: "NIC photo" },
                    { url: r.selfieUrl, alt: "Selfie with NIC" },
                  ].map((p) =>
                    p.url ? (
                      <a key={p.alt} href={p.url} target="_blank" rel="noreferrer noopener">
                        <img
                          src={p.url}
                          alt={p.alt}
                          referrerPolicy="no-referrer"
                          className="h-40 w-full rounded-lg border border-border object-cover"
                        />
                      </a>
                    ) : (
                      <p key={p.alt} className="text-sm text-muted-foreground">{p.alt} missing</p>
                    ),
                  )}
                </div>
                <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
                  <form action={approveNic}>
                    <input type="hidden" name="user_id" value={r.user_id} />
                    <Button size="sm" type="submit">
                      <Icon name="verified" filled /> Approve
                    </Button>
                  </form>
                  <form action={rejectNic} className="flex gap-2">
                    <input type="hidden" name="user_id" value={r.user_id} />
                    <Input name="reason" placeholder="Reason shown to the seller" className="h-9" />
                    <Button size="sm" variant="destructive" type="submit">Reject</Button>
                  </form>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
