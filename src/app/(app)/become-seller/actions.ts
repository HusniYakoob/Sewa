"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * "Start Selling": makes the signed-in person a seller on the free Starter
 * plan (paid plans come only through checkout), switches them to selling,
 * then opens their seller profile to add a description and service areas.
 * The seller row is created on the server with Starter values, so nothing a
 * browser sends can choose a plan or commission.
 */
export async function becomeSeller(): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("seller_profiles")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    const { data: starter } = await admin
      .from("plans")
      .select("id, commission_rate")
      .eq("key", "starter")
      .maybeSingle();
    if (!starter) redirect("/account");
    const { error } = await admin.from("seller_profiles").insert({
      user_id: user.id,
      plan_id: starter.id,
      commission_rate: starter.commission_rate,
    });
    if (error && error.code !== "23505") redirect("/account");
  }

  await supabase
    .from("profiles")
    .update({ role: "seller", active_context: "seller" })
    .eq("id", user.id)
    .neq("role", "admin");

  revalidatePath("/", "layout");
  redirect("/seller-profile");
}
