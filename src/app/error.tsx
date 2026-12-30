"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";

/** Shown when a page breaks. Tells Sewa once, then offers Try Again. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  const w = t.errors;
  useEffect(() => {
    void fetch("/api/errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: error.message || "Page error",
        digest: error.digest ?? null,
        path: window.location.pathname,
        stack: error.stack ?? null,
      }),
      keepalive: true,
    }).catch(() => {});
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-muted">
        <Icon name="error" className="text-[26px]" />
      </span>
      <h1 className="mt-5 text-[28px] leading-tight">{w.title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{w.body}</p>
      <div className="mt-6 flex w-full flex-col gap-2.5">
        <Button block onClick={() => reset()}>
          <Icon name="refresh" className="text-lg" />
          {w.retry}
        </Button>
        <Link
          href="/home"
          className="inline-flex h-12 items-center justify-center rounded-full border border-border px-5 text-sm font-extrabold hover:bg-hover"
        >
          {w.home}
        </Link>
      </div>
      {error.digest ? <p className="mt-5 text-xs text-muted-foreground">{fill(w.code, { code: error.digest })}</p> : null}
    </main>
  );
}
