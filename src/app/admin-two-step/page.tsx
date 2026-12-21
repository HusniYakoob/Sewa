import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { getCurrentProfile } from "@/lib/auth";
import { adminTwoStep } from "@/lib/server/guards";
import { createClient } from "@/lib/supabase/server";
import { TwoStepForm } from "./two-step-form";

export const metadata: Metadata = { title: "Two-Step Sign-In", robots: { index: false } };

/**
 * The console's second step. After the password, the team enters a code
 * from an authenticator app (Google Authenticator, Microsoft Authenticator,
 * 1Password and the like). The first time, they set the app up here by
 * scanning a QR code. The console opens only once the code is right.
 */
export default async function AdminTwoStepPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "admin") redirect("/home");
  const state = await adminTwoStep();
  if (state === "done") redirect("/admin");

  let factorId: string | null = null;
  if (state === "verify") {
    const supabase = await createClient();
    const { data } = await supabase.auth.mfa.listFactors();
    factorId = data?.totp?.[0]?.id ?? null;
  }

  return (
    <main className="flex min-h-dvh flex-col items-center bg-canvas px-5 pb-12 pt-[max(40px,env(safe-area-inset-top))]">
      <Logo size={28} />
      <div className="mt-8 w-full max-w-[400px] rounded-2xl border border-border bg-surface p-6 shadow-card">
        <TwoStepForm mode={state} factorId={factorId} />
      </div>
    </main>
  );
}
