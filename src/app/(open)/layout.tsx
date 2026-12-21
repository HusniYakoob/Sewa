import { AppShell } from "@/components/nav/app-shell";

/**
 * Pages anyone can open from a shared link, signed in or not: a service and
 * a seller's profile. Signed in, they look like the rest of the app; a
 * visitor gets a bar with Sign In and Sign Up, and booking or saving asks
 * them to sign in first, then brings them back here.
 */
export default function OpenLayout({ children }: { children: React.ReactNode }) {
  return <AppShell allowGuests>{children}</AppShell>;
}
