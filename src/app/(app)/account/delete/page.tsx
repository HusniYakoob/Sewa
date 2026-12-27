import { createClient } from "@/lib/supabase/server";
import { DeleteAccountForm } from "./delete-account-form";

export default async function DeleteAccountPage() {
  // Sewa Credit is never paid out, so say plainly that it goes with the account.
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_credit");
  return <DeleteAccountForm credit={Number(data ?? 0)} />;
}
