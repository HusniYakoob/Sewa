"use client";

import { use } from "react";
import { useFormStatus } from "react-dom";
import { completeRoleChoice } from "../(auth)/actions";
import { Icon } from "@/components/ui/icon";
import { AuthShell, AuthHeader, FormError } from "@/app/(auth)/parts";
import { HERO_HOME } from "@/app/(auth)/heroes";
import { useT } from "@/i18n/client";

/** Each row submits the form with its own role, so one tap picks and continues. */
function RoleRows() {
  const t = useT();
  const { pending } = useFormStatus();
  const ROLES = [
    {
      value: "buyer" as const,
      icon: "home",
      title: t.auth.role.buyerTitle,
      subtitle: t.auth.role.buyerSubtitle,
    },
    {
      value: "seller" as const,
      icon: "work",
      title: t.auth.role.sellerTitle,
      subtitle: t.auth.role.sellerSubtitle,
    },
  ];

  return (
    <div className="border-t border-border">
      {ROLES.map((r) => (
        <button
          key={r.value}
          type="submit"
          name="role"
          value={r.value}
          disabled={pending}
          className="flex min-h-[59px] w-full items-center gap-3 border-b border-border py-2.5 text-left transition-colors hover:bg-formula disabled:opacity-60"
        >
          <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
            <Icon name={r.icon} className="text-[17px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-extrabold leading-snug">{r.title}</span>
            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{r.subtitle}</span>
          </span>
          <Icon name="chevron_right" className="text-[15px]" />
        </button>
      ))}
    </div>
  );
}

export default function ChooseRolePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const t = useT();
  const { error } = use(searchParams);

  return (
    <AuthShell hero={HERO_HOME} backHref="/verify-phone">
      <AuthHeader
        kicker={t.auth.role.welcome}
        title={t.auth.role.title}
        subtitle={t.auth.role.intro}
      />

      <form action={completeRoleChoice} className="px-5 pt-5">
        {error ? (
          <div className="mb-4">
            <FormError message={t.auth.role.failed} />
          </div>
        ) : null}
        <RoleRows />
      </form>

      <div className="mx-5 mt-5 flex items-start gap-3 rounded-xl border border-border bg-surface-muted p-3.5">
        <Icon name="shield" className="mt-0.5 text-[17px]" />
        <p className="text-xs leading-relaxed text-muted-foreground">{t.auth.role.trust}</p>
      </div>
    </AuthShell>
  );
}
