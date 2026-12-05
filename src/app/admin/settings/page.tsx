import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { getSettings } from "@/lib/server/settings";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { SettingKey } from "@/lib/supabase/types";
import { setSwitch } from "../actions";
import { Notice, PageTitle, TypedConfirm } from "../ui";

const SWITCHES: { key: SettingKey; label: string; help: string }[] = [
  { key: "signups", label: "New Accounts", help: "Off: nobody new can sign up. Existing people can still sign in." },
  { key: "bookings", label: "New Bookings", help: "Off: buyers cannot start new bookings. Existing jobs carry on." },
  { key: "payments", label: "Payments", help: "Off: nobody can pay. Turn off if PayHere has a problem." },
  { key: "boosts", label: "Boosted Listings", help: "On: sellers can pay to show an ad as Sponsored." },
  { key: "pro_plans", label: "Paid Seller Plans", help: "On: sellers can buy Pro and Business plans." },
  { key: "corporate", label: "Company Accounts", help: "On: companies can apply and book for their staff." },
  {
    key: "sms_alerts",
    label: "Text Message Alerts",
    help: "On: urgent booking alerts also go by text message (new request, closing soon, confirmed, provider arrived). Each text costs about LKR 0.65 to 0.85 through Text.lk.",
  },
  {
    key: "maintenance",
    label: "Maintenance Mode",
    help: "On: the app shows a maintenance screen to everyone except admins, and nothing can be changed.",
  },
];

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");
  const settings = await getSettings();

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="Each switch applies at once, on the server, for everyone.">Switches</PageTitle>
      <ul className="flex flex-col gap-2">
        {SWITCHES.map((s) => {
          const on = settings[s.key];
          return (
            <li key={s.key}>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div className="max-w-md">
                  <p className="font-semibold">
                    {s.label}{" "}
                    <span className={on ? "text-success" : "text-muted-foreground"}>{on ? "On" : "Off"}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">{s.help}</p>
                </div>
                <form action={setSwitch} className="flex items-center gap-2">
                  <input type="hidden" name="key" value={s.key} />
                  <input type="hidden" name="enabled" value={on ? "0" : "1"} />
                  {s.key === "maintenance" && !on ? <TypedConfirm word="PAUSE" /> : null}
                  <Button size="sm" variant={on ? "secondary" : "primary"} type="submit">
                    {on ? "Turn Off" : "Turn On"}
                  </Button>
                </form>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
