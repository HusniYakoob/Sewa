import { AppHeader } from "@/components/nav/app-header";
import { createClient } from "@/lib/supabase/server";
import { getDictionary } from "@/i18n/server";
import { AddressList, type AddressRow } from "./address-list";

export default async function SavedAddressesPage() {
  const supabase = await createClient();
  const [t, { data }] = await Promise.all([
    getDictionary(),
    supabase
      .from("saved_addresses")
      .select("id, label, address, notes, last_used_at, lat, lng")
      .order("last_used_at", { ascending: false }),
  ]);
  const w = t.booking.jobDay;
  return (
    <div className="pb-24">
      <AppHeader title={w.addressesTitle} subtitle={w.addressesSub} backHref="/settings" backLabel={t.account.settings.title} />
      <div className="px-5 pt-2">
        <AddressList initial={(data ?? []) as AddressRow[]} />
      </div>
    </div>
  );
}
