"use client";

import Link from "next/link";
import { AuthShell } from "@/app/(auth)/parts";
import { PhoneForm } from "@/app/(app)/settings/phone/phone-form";
import { StepMark } from "@/app/choose-role/onboarding";
import { buttonVariants } from "@/components/ui/button";
import { useT } from "@/i18n/client";

/** Add Your Phone Number: step 3 of 3, with Skip for Now. */
export function AddPhone() {
  const t = useT();
  const r = t.auth.role;
  return (
    <AuthShell>
      <header className="px-5 pt-4">
        <div className="pt-14">
          <StepMark step={3} total={3} />
        </div>
        <h1 className="text-[31px] sm:text-[36px]">{r.phoneTitle}</h1>
        <p className="mt-2 text-muted-foreground">{t.auth.phoneSettings.intro}</p>
      </header>

      <PhoneForm current={null} verified={false} showCurrent={false} doneHref="/home" doneLabel={r.start} />

      <div className="px-5 pt-3">
        <Link href="/home" className={buttonVariants({ variant: "ghost", block: true })}>
          {r.skip}
        </Link>
        <p className="mt-1 text-center text-xs text-muted-foreground">{r.skipNote}</p>
      </div>
    </AuthShell>
  );
}
