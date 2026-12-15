import { StateNote } from "@/components/ui/state-artwork";
import Link from "next/link";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { deviceHash, deviceLabel, parseUserAgent } from "@/lib/server/devices";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDateTime, timeTag } from "@/i18n/format";
import type { Locale } from "@/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { signOutDevice, signOutOtherDevices, type DevicesStatus } from "./actions";
import { SubmitButton } from "./submit-button";

type SessionRow = {
  id: string;
  created_at: string | null;
  last_active_at: string | null;
  user_agent: string | null;
};

type KnownDevice = {
  device_hash: string;
  city: string | null;
  country: string | null;
  last_session_id: string | null;
};

const STATUSES: Record<DevicesStatus, "ok" | "error"> = {
  signedOut: "ok",
  othersSignedOut: "ok",
  notFound: "ok",
  failed: "error",
  tooMany: "error",
};

function isStatus(v: unknown): v is DevicesStatus {
  return typeof v === "string" && v in STATUSES;
}

/** "7 Dec 2026 · 10:30 AM" in Sri Lanka time. */
function when(locale: Locale, iso: string | null): string {
  if (!iso) return "";
  return formatDateTime(iso, locale, { day: "numeric", month: "short", year: "numeric" });
}

/** "Colombo, Sri Lanka", with the country named in the reader's language. */
function placeName(locale: Locale, device: KnownDevice | undefined): string {
  if (!device) return "";
  let country = device.country ?? "";
  if (country) {
    try {
      country = new Intl.DisplayNames([timeTag(locale), "en"], { type: "region" }).of(country) ?? country;
    } catch {
      // Keep the two-letter code.
    }
  }
  return [device.city, country].filter(Boolean).join(", ");
}

export default async function DevicesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status: rawStatus } = await searchParams;
  const status = isStatus(rawStatus) ? rawStatus : null;
  const supabase = await createClient();
  const [t, locale, { data: claimData }, sessionsRes, devicesRes] = await Promise.all([
    getDictionary(),
    getLocale(),
    supabase.auth.getClaims(),
    supabase.rpc("my_sessions"),
    supabase.from("known_devices").select("device_hash, city, country, last_session_id"),
  ]);
  const w = t.account.devices;
  const currentId = typeof claimData?.claims?.session_id === "string" ? claimData.claims.session_id : null;
  const devices = (devicesRes.data ?? []) as KnownDevice[];
  const loadFailed = Boolean(sessionsRes.error);

  const sessions = ((sessionsRes.data ?? []) as SessionRow[])
    .map((s) => {
      const info = parseUserAgent(s.user_agent);
      const hash = deviceHash(info);
      const known = devices.find((d) => d.last_session_id === s.id) ?? devices.find((d) => d.device_hash === hash);
      return {
        ...s,
        info,
        label: deviceLabel(info, w),
        place: placeName(locale, known),
        current: s.id === currentId,
      };
    })
    .sort((a, b) => Number(b.current) - Number(a.current));
  const others = sessions.filter((s) => !s.current);

  return (
    <div>
      <AppHeader title={w.title} subtitle={w.intro} backHref="/settings" backLabel={t.account.settings.title} />

      <div className="px-5 pt-4">
        {status ? (
          <p
            role={STATUSES[status] === "error" ? "alert" : "status"}
            className={cn(
              "mb-4 flex items-start gap-2 rounded-xl px-3.5 py-3 text-[13px] font-bold",
              STATUSES[status] === "error" ? "bg-danger-bg text-danger" : "bg-surface-muted text-foreground",
            )}
          >
            <Icon name={STATUSES[status] === "error" ? "error" : "check_circle"} className="mt-px flex-none text-base" />
            <span>{status === "tooMany" ? t.common.tooMany : w[status]}</span>
          </p>
        ) : null}

        {loadFailed ? (
          <p role="alert" className="mb-4 flex items-start gap-2 text-sm font-bold text-danger">
            <Icon name="error" className="mt-0.5 flex-none text-base" />
            <span>{w.failed}</span>
          </p>
        ) : (
          <ul className="border-t border-border">
            {sessions.map((s) => (
              <li key={s.id} className="flex min-h-[55px] items-start gap-[11px] border-b border-border py-[11px]">
                <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                  <Icon name={s.info.form === "computer" ? "contrast" : "smartphone"} className="text-[17px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 font-extrabold leading-snug">
                    {s.label}
                    {s.current ? <Badge variant="solid">{w.thisDevice}</Badge> : null}
                  </p>
                  {s.place ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">{fill(w.place, { place: s.place })}</p>
                  ) : null}
                  {s.created_at ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {fill(w.firstSignedIn, { date: when(locale, s.created_at) })}
                    </p>
                  ) : null}
                  {s.last_active_at && !s.current ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {fill(w.lastActive, { date: when(locale, s.last_active_at) })}
                    </p>
                  ) : null}
                </div>
                {!s.current ? (
                  <form action={signOutDevice} className="flex-none">
                    <input type="hidden" name="session_id" value={s.id} />
                    <SubmitButton
                      size="sm"
                      variant="secondary"
                      label={w.signOut}
                      pendingLabel={w.signingOut}
                      confirm={{ title: t.ask.signOutDevice.title, body: t.ask.signOutDevice.body, confirmLabel: w.signOut }}
                    />
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {!loadFailed && others.length === 0 ? (
          <StateNote artwork="devices"><p>{w.empty}</p></StateNote>
        ) : null}

        {!loadFailed && others.length > 0 ? (
          <form action={signOutOtherDevices} className="mt-5">
            <SubmitButton
              block
              variant="outline"
              label={w.signOutOthers}
              pendingLabel={w.signingOut}
              confirm={{
                level: 2,
                title: t.ask.signOutOthers.title,
                body: w.signOutOthersNote,
                sureBody: t.ask.signOutOthers.sure,
                confirmLabel: w.signOutOthers,
              }}
            />
            <p className="mt-1.5 text-[11px] text-muted-foreground">{w.signOutOthersNote}</p>
          </form>
        ) : null}

        <div className="mt-7 flex items-start gap-[11px] rounded-xl bg-surface-muted p-3.5">
          <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface">
            <Icon name="shield" className="text-[17px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-relaxed">{w.hint}</p>
            <Link
              href="/settings/password"
              className={cn(buttonVariants({ size: "sm", variant: "outline" }), "mt-2.5")}
            >
              <Icon name="lock" className="text-base" />
              {w.changePassword}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
