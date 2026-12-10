import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AddPhone } from "./add-phone";

/**
 * The last onboarding step: add a mobile number, or skip it for now. Only
 * for a finished account without a verified number; anyone else is sent
 * where they belong.
 */
export default async function AddPhonePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");

  const { data: profile } = await supabase
    .from("profiles")
    .select("phone_verified, onboarding_completed")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.onboarding_completed) redirect("/choose-role");
  if (profile.phone_verified) redirect("/home");

  return <AddPhone />;
}
