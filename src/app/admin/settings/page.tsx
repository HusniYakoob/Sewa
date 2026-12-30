import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { getSettings } from "@/lib/server/settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { SettingKey } from "@/lib/supabase/types";
import { setSwitch } from "../actions";
import { Notice, PageTitle, rowButton } from "../ui";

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
  const ctx = await requireAdmin("setup");
  if (!ctx) redirect("/home");
  const settings = await getSettings();

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="Each switch applies at once, on the server, for everyone.">
        Switches
      </PageTitle>
      <ul className="border-t border-border">
        {SWITCHES.map((s) => {
          const on = settings[s.key];
          return (
            <li
              key={s.key}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border py-[13px]"
            >
              <div className="flex min-w-0 max-w-xl flex-1 items-start gap-[11px]">
                <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                  <Icon name="settings" className="text-[17px]" />
                </span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-extrabold">
                    {s.label}
                    <Badge variant={on ? "success" : "neutral"}>{on ? "On" : "Off"}</Badge>
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{s.help}</p>
                </div>
              </div>
              <form action={setSwitch} className="flex items-center gap-[9px]">
                <input type="hidden" name="key" value={s.key} />
                <input type="hidden" name="enabled" value={on ? "0" : "1"} />
                <Button
                  size="sm"
                  variant={on ? "secondary" : "primary"}
                  type="submit"
                  className={`${rowButton} min-w-[104px]`}
                  confirm={
                    s.key === "maintenance" && !on
                      ? {
                          level: 3,
                          word: "PAUSE",
                          tone: "danger",
                          title: "Turn On Maintenance Mode?",
                          body: "Everyone except admins sees a maintenance screen, and nobody can book, pay or change anything.",
                          sureBody: "Jobs happening today cannot be started or finished in the app while it is on.",
                          confirmLabel: "Turn On",
                        }
                      : {
                          level: 2,
                          tone: on ? "danger" : "default",
                          title: `${on ? "Turn Off" : "Turn On"} ${s.label}?`,
                          body: s.help,
                          sureBody: "This changes the app for everyone straight away.",
                          confirmLabel: on ? "Turn Off" : "Turn On",
                        }
                  }
                >
                  {on ? "Turn Off" : "Turn On"}
                </Button>
              </form>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
