import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";

/** The launch splash (root layout) plays over whichever page opens next. */
export default async function Home() {
  const profile = await getCurrentProfile();
  if (profile) redirect(profile.role === "admin" ? "/admin" : "/home");
  redirect("/welcome");
}
