import { AppShell } from "@/components/nav/app-shell";

/** Every signed-in page. A visitor without an account goes to Welcome. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
