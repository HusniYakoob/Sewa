"use client";

import * as React from "react";

/**
 * Cloudflare Turnstile bot check. Renders the small widget (compact, follows
 * light or dark mode) and keeps its one-time token in a hidden
 * `cf-turnstile-response` field, which the server checks with
 * src/lib/server/turnstile.ts. Renders nothing when
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY is not set.
 *
 * Pass the form's action state as `resetKey`: a token works once, so the
 * widget fetches a fresh one after every answer from the server.
 */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileApi {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile")));
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("turnstile"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export function Turnstile({ resetKey, className }: { resetKey?: unknown; className?: string }) {
  const box = React.useRef<HTMLDivElement>(null);
  const widget = React.useRef<string | null>(null);
  const [token, setToken] = React.useState("");

  React.useEffect(() => {
    if (!SITE_KEY) return;
    let cancelled = false;
    loadTurnstile()
      .then((api) => {
        if (cancelled || !box.current || widget.current) return;
        widget.current = api.render(box.current, {
          sitekey: SITE_KEY,
          theme: "auto",
          size: "compact",
          language: "auto",
          "response-field": false,
          "refresh-expired": "auto",
          callback: (value: string) => setToken(value),
          "expired-callback": () => setToken(""),
          "error-callback": () => setToken(""),
        });
      })
      .catch(() => {
        // The server says so if the check is missing; nothing else to do here.
      });
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, []);

  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (widget.current && window.turnstile) {
      setToken("");
      window.turnstile.reset(widget.current);
    }
  }, [resetKey]);

  if (!SITE_KEY) return null;
  return (
    <div className={className}>
      <div ref={box} className="flex min-h-[140px] justify-center overflow-hidden" />
      <input type="hidden" name="cf-turnstile-response" value={token} />
    </div>
  );
}
