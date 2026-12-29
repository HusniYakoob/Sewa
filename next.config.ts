import type { NextConfig } from "next";
import { ART_VERSION_QUERY } from "./src/lib/art-version";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Security headers for every page.
 * - Content Security Policy: scripts, styles and fonts only from Sewa itself;
 *   images also from Supabase Storage; data only to Sewa and Supabase; forms
 *   may post only to Sewa and PayHere; no other site may frame Sewa.
 *   Cloudflare Turnstile (the bot check on the sign-in forms) may load its
 *   script, show its small frame and call home.
 *   ('unsafe-inline' scripts are needed by Next.js and the theme script while
 *   pages are not given a per-request nonce.)
 * - HSTS, no MIME sniffing, no referrer details to other sites, and camera,
 *   microphone and location only for Sewa itself.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://challenges.cloudflare.com https://accounts.google.com`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  "img-src 'self' data: blob: https://*.supabase.co",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com https://accounts.google.com",
  "frame-src https://challenges.cloudflare.com https://accounts.google.com https://www.openstreetmap.org",
  "frame-ancestors 'none'",
  "form-action 'self' https://sandbox.payhere.lk https://www.payhere.lk https://*.supabase.co https://accounts.google.com",
  "base-uri 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    // Illustrations are resized per screen (src/lib/art-image.ts).
    qualities: [75, 82, 90],
    localPatterns: [{ pathname: "/**", search: "" }, { pathname: "/media/**", search: ART_VERSION_QUERY }],
  },
  experimental: {
    // Keep pages you just opened for 30 seconds, so switching tabs back and
    // forth is instant. Any save (server action) refreshes them at once.
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
    serverActions: {
      // Photos are shrunk in the browser first; this leaves room for two.
      bodySizeLimit: "4mb",
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Admin pages and private data are never stored by shared caches.
      { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
};

export default nextConfig;
