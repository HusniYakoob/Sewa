"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanImage } from "@/lib/server/images";
import { normaliseNic, nicHash, nicLast4 } from "@/lib/server/nic";
import { allow, TOO_MANY } from "@/lib/server/rate-limit";

export interface NicState {
  error?: string;
  ok?: boolean;
}

/**
 * Submit NIC details for review.
 *  - The number is checked for a valid format, turned into the 12-digit form
 *    and stored only as a keyed hash plus its last 4 digits.
 *  - A NIC already used by another account, or banned, is refused.
 *  - Both photos are cleaned (metadata removed) and stored privately; they
 *    are deleted as soon as an admin approves or rejects the submission.
 */
export async function submitNic(_prev: NicState, formData: FormData): Promise<NicState> {
  const nicRaw = String(formData.get("nic_number") ?? "").trim();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const dob = String(formData.get("date_of_birth") ?? "");

  if (!nicRaw || !fullName) return { error: "Fill every field and add both photos." };
  if (fullName.length > 120) return { error: "Enter your name as it appears on your NIC." };
  if (dob && !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return { error: "Enter a valid date of birth." };

  const nic = normaliseNic(nicRaw);
  if (!nic) return { error: "Enter a valid NIC number, for example 851234567V or 198512304567." };
  const hash = nicHash(nic);
  if (!hash) return { error: "Verification is not available right now. Please try again later." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You are signed out." };
  if (!(await allow(`nic:${user.id}`, 5, 86400))) return { error: TOO_MANY };

  const admin = createAdminClient();

  const { data: banned } = await admin
    .from("banned_nics")
    .select("nic_hash")
    .eq("nic_hash", hash)
    .maybeSingle();
  if (banned) return { error: "This NIC cannot be used on Sewa. Please contact support." };

  const { data: inUse } = await admin
    .from("nic_verifications")
    .select("user_id")
    .eq("nic_hash", hash)
    .neq("status", "rejected")
    .neq("user_id", user.id)
    .limit(1);
  if (inUse?.length) {
    return { error: "This NIC is already linked to another Sewa account. Please contact support." };
  }

  const { data: current } = await admin
    .from("nic_verifications")
    .select("status, document_url, selfie_url")
    .eq("user_id", user.id)
    .maybeSingle();
  if (current?.status === "approved") return { error: "Your NIC is already verified." };
  if (current?.status === "pending") return { error: "Your NIC is already being reviewed." };

  const doc = await cleanImage(formData.get("nic_photo"), 2000);
  if (!doc.ok) return { error: `NIC photo: ${doc.error}` };
  const selfie = await cleanImage(formData.get("selfie_photo"), 1600);
  if (!selfie.ok) return { error: `Selfie: ${selfie.error}` };

  const stamp = crypto.randomUUID();
  const docPath = `${user.id}/nic-${stamp}.jpg`;
  const selfiePath = `${user.id}/selfie-${stamp}.jpg`;
  const bucket = admin.storage.from("nic-documents");
  const u1 = await bucket.upload(docPath, doc.data, { contentType: "image/jpeg" });
  const u2 = u1.error ? u1 : await bucket.upload(selfiePath, selfie.data, { contentType: "image/jpeg" });
  if (u1.error || u2.error) {
    await bucket.remove([docPath, selfiePath]);
    return { error: "Your photos could not be uploaded. Please try again." };
  }

  // Remove photos left from an earlier, rejected attempt.
  const stale = [current?.document_url, current?.selfie_url].filter(Boolean) as string[];
  if (stale.length) await bucket.remove(stale);

  const last4 = nicLast4(nic);
  const { error } = await admin.from("nic_verifications").upsert(
    {
      user_id: user.id,
      nic_hash: hash,
      nic_last4: last4,
      nic_masked: `********${last4}`,
      full_name: fullName,
      date_of_birth: dob || null,
      document_url: docPath,
      selfie_url: selfiePath,
      documents_deleted_at: null,
      status: "pending",
      rejection_reason: null,
      reviewed_by: null,
      reviewed_at: null,
    },
    { onConflict: "user_id" },
  );
  if (error) {
    await bucket.remove([docPath, selfiePath]);
    return { error: "Your details could not be saved. Please try again." };
  }

  revalidatePath("/verify-nic");
  return { ok: true };
}
