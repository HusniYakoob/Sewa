"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useT, useLocale } from "@/i18n/client";
import { fill, formatDate } from "@/i18n/format";
import { removeSavedAddress } from "./actions";

export type AddressRow = { id: string; label: string; address: string; notes: string; last_used_at: string };

/** The saved addresses, each with its notes and a Remove button that asks first. */
export function AddressList({ initial }: { initial: AddressRow[] }) {
  const t = useT();
  const w = t.booking.jobDay;
  const locale = useLocale();
  const [rows, setRows] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(id: string) {
    setBusy(id);
    setError(null);
    const res = await removeSavedAddress(id).catch(() => ({ error: t.common.genericError }));
    if (res.error) setError(res.error);
    else setRows((list) => list.filter((r) => r.id !== id));
    setBusy(null);
  }

  if (!rows.length) return <p className="mt-4 text-sm text-muted-foreground">{w.addressesNone}</p>;

  return (
    <>
      {error ? (
        <p role="alert" className="mt-3 flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {error}
        </p>
      ) : null}
      <ul className="mt-3 border-t border-border">
        {rows.map((r) => (
          <li key={r.id} className="flex items-start gap-[11px] border-b border-border py-[13px]">
            <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
              <Icon name="home" className="text-[17px]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-extrabold leading-snug">{r.label || r.address}</p>
              {r.label ? <p className="text-sm leading-snug">{r.address}</p> : null}
              {r.notes ? <p className="mt-0.5 whitespace-pre-line text-xs text-muted-foreground">{r.notes}</p> : null}
              <p className="mt-1 text-xs text-muted-foreground">
                {fill(w.addressUsed, { date: formatDate(r.last_used_at, locale, { day: "numeric", month: "short", year: "numeric" }) })}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy !== null}
              onClick={() => remove(r.id)}
              confirm={{ tone: "danger", title: t.ask.removeAddress.title, body: t.ask.removeAddress.body, confirmLabel: w.addressRemove }}
            >
              {w.addressRemove}
            </Button>
          </li>
        ))}
      </ul>
      {rows.length >= 10 ? <p className="mt-3 text-xs text-muted-foreground">{w.addressesFull}</p> : null}
    </>
  );
}
