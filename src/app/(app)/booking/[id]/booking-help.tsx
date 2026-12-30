"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sheet } from "@/components/ui/sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useT } from "@/i18n/client";
import { raiseSos } from "@/app/(app)/help/support/actions";
import { DetailRow, RowList } from "./booking-ui";
import { getCurrentPosition } from "@/lib/native";

/** Get Help on a booking, and SOS while the job is on. */
export function BookingHelp({ bookingId, sos }: { bookingId: string; sos: boolean }) {
  const t = useT();
  const s = t.support;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();

  function place(): Promise<{ lat: number; lng: number } | null> {
    return new Promise((resolve) => {
      if (!("geolocation" in navigator)) return resolve(null);
      getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 60_000 },
      );
    });
  }

  function alertSewa() {
    start(async () => {
      const res = await raiseSos(bookingId, await place());
      if (res.error || !res.ticketId) {
        toast(res.error ?? t.common.genericError);
        return;
      }
      toast(s.sosSent);
      router.push(`/help/support/${res.ticketId}`);
    });
  }

  return (
    <>
      <RowList className="mt-1">
        <Link href={`/help/support/new?booking=${bookingId}`} className="block hover:bg-formula">
          <DetailRow icon="support_agent" label={s.getHelp} sub={s.getHelpSub} end={<Icon name="chevron_right" className="text-[15px]" />} />
        </Link>
        {sos ? (
          <button type="button" onClick={() => setOpen(true)} className="block w-full text-left text-danger hover:bg-formula">
            <DetailRow icon="sos" label={s.sos} sub={s.sosSub} end={<Icon name="chevron_right" className="text-[15px]" />} />
          </button>
        ) : null}
      </RowList>
      {open ? (
        <Sheet title={s.sosTitle} body={s.sosBody} closeLabel={s.close} onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-2.5">
            <a href="tel:119" className={buttonVariants({ variant: "destructive", block: true })}>
              <Icon name="local_police" />
              {s.callPolice}
            </a>
            <a href="tel:1990" className={buttonVariants({ variant: "outline", block: true })}>
              <Icon name="ambulance" />
              {s.callAmbulance}
            </a>
            <Button type="button" variant="secondary" block onClick={alertSewa} loading={busy} disabled={busy}>
              <Icon name="sos" />
              {busy ? s.alerting : s.alertSewa}
            </Button>
            <p className="text-center text-xs text-muted-foreground">{s.alertSewaNote}</p>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}
