"use client";

import { useActionState } from "react";
import { addCompanyMember, applyForCompany, type CompanyState } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/client";

function Result({ state }: { state: CompanyState }) {
  if (state.error)
    return (
      <p role="alert" className="mt-3 text-sm text-danger">
        {state.error}
      </p>
    );
  if (state.ok)
    return (
      <p role="status" className="mt-3 rounded-xl bg-success-bg p-3.5 text-sm text-success">
        {state.ok}
      </p>
    );
  return null;
}

function Labelled({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-extrabold">
        {label}
      </label>
      {children}
    </div>
  );
}

export function CompanyApplyForm() {
  const t = useT();
  const [state, action, pending] = useActionState<CompanyState, FormData>(applyForCompany, {});
  if (state.ok) return <Result state={state} />;
  return (
    <form action={action} className="mt-4 flex flex-col gap-3.5">
      <Labelled id="company-name" label={t.account.company.name}>
        <Input id="company-name" name="name" required autoComplete="organization" />
      </Labelled>
      <Labelled id="company-br" label={t.account.company.brNumber}>
        <Input id="company-br" name="br_number" required />
      </Labelled>
      <Labelled id="company-contact-name" label={t.account.company.contactName}>
        <Input id="company-contact-name" name="contact_name" required autoComplete="name" />
      </Labelled>
      <Labelled id="company-contact-phone" label={t.account.company.contactPhone}>
        <Input id="company-contact-phone" name="contact_phone" required inputMode="tel" autoComplete="tel" />
      </Labelled>
      <Labelled id="company-contact-email" label={t.account.company.contactEmail}>
        <Input id="company-contact-email" name="contact_email" required type="email" autoComplete="email" />
      </Labelled>
      <Labelled id="company-billing" label={t.account.company.billingAddress}>
        <Input id="company-billing" name="billing_address" required autoComplete="street-address" />
      </Labelled>
      <Button type="submit" block disabled={pending} className="mt-1.5">
        {pending ? t.account.company.sending : t.account.company.apply}
      </Button>
      <Result state={state} />
    </form>
  );
}

export function AddMemberForm() {
  const t = useT();
  const [state, action, pending] = useActionState<CompanyState, FormData>(addCompanyMember, {});
  return (
    <form action={action} className="mt-4 flex flex-col gap-3.5">
      <Labelled id="company-who" label={t.account.company.who}>
        <Input id="company-who" name="who" required />
      </Labelled>
      <Labelled id="company-role" label={t.account.company.role}>
        <select
          id="company-role"
          name="role"
          defaultValue="staff"
          className="min-h-[46px] w-full rounded-lg border border-border bg-surface-muted px-3 text-sm font-semibold text-foreground focus-visible:border-foreground focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          <option value="staff">{t.account.company.staff}</option>
          <option value="admin">{t.account.company.companyAdmin}</option>
        </select>
      </Labelled>
      <Button type="submit" block disabled={pending}>
        {t.account.company.addPerson}
      </Button>
      <Result state={state} />
    </form>
  );
}
