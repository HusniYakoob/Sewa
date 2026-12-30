"use client";

import { useEffect } from "react";

/**
 * Shown only when the whole layout fails, so it cannot use the app's
 * languages or styles. Plain and short, in English, Sinhala and Tamil.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    void fetch("/api/errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: error.message || "Layout error", digest: error.digest ?? null, path: window.location.pathname }),
      keepalive: true,
    }).catch(() => {});
  }, [error]);

  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: "64px 24px", textAlign: "center", color: "#111" }}>
        <h1 style={{ fontSize: 26, margin: "0 0 8px" }}>Something Went Wrong</h1>
        <p style={{ margin: "0 0 4px", color: "#555" }}>Sewa has been told. Please try again.</p>
        <p style={{ margin: "0 0 4px", color: "#555" }}>යමක් වැරදී ඇත. කරුණාකර නැවත උත්සාහ කරන්න.</p>
        <p style={{ margin: "0 0 24px", color: "#555" }}>ஏதோ தவறு நடந்துவிட்டது. மீண்டும் முயற்சிக்கவும்.</p>
        <button
          type="button"
          onClick={() => reset()}
          style={{ padding: "12px 24px", borderRadius: 999, border: "none", background: "#9fe870", color: "#163300", fontWeight: 800, fontSize: 15 }}
        >
          Try Again
        </button>
      </body>
    </html>
  );
}
