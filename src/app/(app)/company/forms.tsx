"use client";

import { useActionState } from "react";
import { addCompanyMember, applyForCompany, type CompanyState } from "./actions";
import { Button } from "@/components/ui/button";
import { Input, FieldLabel, Select } from "@/components/ui/input";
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
      <FieldLabel htmlFor={id}>
        {label}
      </FieldLabel>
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
        <Input id="company-name" name="name" required autoComplete="organization" placeholder={t.ph.companyName} />
      </Labelled>
      <Labelled id="company-br" label={t.account.company.brNumber}>
        <Input id="company-br" name="br_number" required placeholder="PV 00123456" />
      </Labelled>
      <Labelled id="company-contact-name" label={t.account.company.contactName}>
        <Input id="company-contact-name" name="contact_name" required autoComplete="name" placeholder={t.ph.contactName} />
      </Labelled>
      <Labelled id="company-contact-phone" label={t.account.company.contactPhone}>
        <Input id="company-contact-phone" name="contact_phone" required inputMode="tel" autoComplete="tel" placeholder={t.ph.phone} />
      </Labelled>
      <Labelled id="company-contact-email" label={t.account.company.contactEmail}>
        <Input id="company-contact-email" name="contact_email" required type="email" autoComplete="email" placeholder={t.ph.email} />
      </Labelled>
      <Labelled id="company-billing" label={t.account.company.billingAddress}>
        <Input id="company-billing" name="billing_address" required autoComplete="street-address" placeholder={t.ph.address} />
      </Labelled>
      <Button
        type="submit"
        block
        disabled={pending}
        className="mt-1.5"
        confirm={{ title: t.ask.companyApply.title, body: t.ask.companyApply.body, confirmLabel: t.account.company.apply }}
      >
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
        <Input id="company-who" name="who" required placeholder={t.ph.who} />
      </Labelled>
      <Labelled id="company-role" label={t.account.company.role}>
        <Select id="company-role" name="role" defaultValue="staff">
          <option value="staff">{t.account.company.staff}</option>
          <option value="admin">{t.account.company.companyAdmin}</option>
        </Select>
      </Labelled>
      <Button
        type="submit"
        block
        disabled={pending}
        confirm={{ title: t.ask.companyAdd.title, body: t.ask.companyAdd.body, confirmLabel: t.account.company.addPerson }}
      >
        {t.account.company.addPerson}
      </Button>
      <Result state={state} />
    </form>
  );
}
