import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBuyerPlace, toOption } from "@/lib/places";
import { importSignupPhoto } from "@/lib/server/signup-photo";
import { Onboarding } from "./onboarding";

/**
 * New account setup. Only a signed-in account that has not finished it sees
 * this page: signed out goes to Welcome, and a finished one goes Home. A
 * Google account's photo is copied in first, so About You already shows it.
 */
export default async function ChooseRolePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, avatar_url, phone_verified, onboarding_completed")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.onboarding_completed) redirect("/home");

  const avatarUrl = profile?.avatar_url ?? (await importSignupPhoto(user));
  const place = await getBuyerPlace();

  return (
    <Onboarding
      name={profile?.full_name ?? ""}
      avatarUrl={avatarUrl}
      phoneVerified={Boolean(profile?.phone_verified)}
      place={place ? toOption(place) : null}
    />
  );
}
