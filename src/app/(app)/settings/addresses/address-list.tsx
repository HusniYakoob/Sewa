"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useT, useLocale } from "@/i18n/client";
import { fill, formatDate } from "@/i18n/format";
import { pinSavedAddress, removeSavedAddress, unpinSavedAddress } from "./actions";
import { inSriLanka, mapEmbed, mapsLink } from "@/lib/geo";
import { getCurrentPosition } from "@/lib/native";

export type AddressRow = {
  id: string;
  label: string;
  address: string;
  notes: string;
  last_used_at: string;
  lat: number | null;
  lng: number | null;
};

/** The saved addresses, each with its notes and a Remove button that asks first. */
export function AddressList({ initial }: { initial: AddressRow[] }) {
  const t = useT();
  const w = t.booking.jobDay;
  const locale = useLocale();
  const [rows, setRows] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState<string | null>(null);
  const s = t.setup;

  async function remove(id: string) {
    setBusy(id);
    setError(null);
    const res = await removeSavedAddress(id).catch(() => ({
      error: t.common.genericError,
    }));
    if (res.error) setError(res.error);
    else setRows((list) => list.filter((r) => r.id !== id));
    setBusy(null);
  }

  function pin(id: string) {
    setError(null);
    if (!("geolocation" in navigator)) {
      setError(s.pinFail);
      return;
    }
    setBusy(id);
    setLocating(id);
    getCurrentPosition(
      async (p) => {
        setLocating(null);
        const { latitude: lat, longitude: lng } = p.coords;
        if (!inSriLanka(lat, lng)) {
          setError(s.pinOutside);
          setBusy(null);
          return;
        }
        const res = await pinSavedAddress(id, lat, lng).catch(() => ({
          error: t.common.genericError,
        }));
        if (res.error) setError(res.error);
        else setRows((list) => list.map((r) => (r.id === id ? { ...r, lat, lng } : r)));
        setBusy(null);
      },
      () => {
        setLocating(null);
        setError(s.pinFail);
        setBusy(null);
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  }

  async function unpin(id: string) {
    setBusy(id);
    setError(null);
    const res = await unpinSavedAddress(id).catch(() => ({
      error: t.common.genericError,
    }));
    if (res.error) setError(res.error);
    else setRows((list) => list.map((r) => (r.id === id ? { ...r, lat: null, lng: null } : r)));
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
          <li key={r.id} className="border-b border-border py-[13px]">
            <div className="flex items-start gap-[11px]">
              <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                <Icon name="home" className="text-[17px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold leading-snug">{r.label || r.address}</p>
                {r.label ? <p className="text-sm leading-snug">{r.address}</p> : null}
                {r.notes ? <p className="mt-0.5 whitespace-pre-line text-xs text-muted-foreground">{r.notes}</p> : null}
                <p className="mt-1 text-xs text-muted-foreground">
                  {fill(w.addressUsed, {
                    date: formatDate(r.last_used_at, locale, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }),
                  })}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy !== null}
                onClick={() => remove(r.id)}
                confirm={{
                  tone: "danger",
                  title: t.ask.removeAddress.title,
                  body: t.ask.removeAddress.body,
                  confirmLabel: w.addressRemove,
                }}
              >
                {w.addressRemove}
              </Button>
            </div>
            {r.lat != null && r.lng != null ? (
              <div className="mt-3">
                <div className="overflow-hidden rounded-xl border border-border">
                  <iframe
                    title={s.pinMapLabel}
                    src={mapEmbed(r.lat, r.lng)}
                    loading="lazy"
                    className="block h-[170px] w-full border-0"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                  <span className="flex items-center gap-1 text-xs font-bold text-success">
                    <Icon name="location_on" className="text-[15px]" />
                    {s.pinSaved}
                  </span>
                  <a href={mapsLink(r.lat, r.lng)} target="_blank" rel="noreferrer" className="font-extrabold underline underline-offset-2">
                    {s.openMaps}
                  </a>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => unpin(r.id)}
                    className="font-extrabold text-muted-foreground underline underline-offset-2 disabled:opacity-50"
                  >
                    {s.pinRemove}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3">
                <Button type="button" variant="secondary" size="sm" disabled={busy !== null} onClick={() => pin(r.id)}>
                  <Icon name="location_on" className="text-[16px]" />
                  {locating === r.id ? s.pinLocating : s.pinAdd}
                </Button>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{s.pinHint}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
      {rows.length >= 10 ? <p className="mt-3 text-xs text-muted-foreground">{w.addressesFull}</p> : null}
    </>
  );
}
