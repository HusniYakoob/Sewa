import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Only a signed-in account that has not chosen yet sees this page: signed
 * out goes to Welcome, and an account that has already chosen goes Home.
 */
export default async function ChooseRoleLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");
  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.onboarding_completed) redirect("/home");
  return children;
}
