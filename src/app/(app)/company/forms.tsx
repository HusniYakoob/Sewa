"use client";

import { useActionState } from "react";
import { addCompanyMember, applyForCompany, type CompanyState } from "./actions";
import { useT } from "@/i18n/client";

const input =
  "h-12 w-full rounded-2xl border-[1.5px] border-border bg-surface px-4 text-sm font-semibold placeholder:font-normal placeholder:text-muted-foreground focus-visible:border-brand focus-visible:outline-none";

function Result({ state }: { state: CompanyState }) {
  if (state.error) return <p className="mt-3 text-sm text-danger">{state.error}</p>;
  if (state.ok) return <p className="mt-3 text-sm text-success">{state.ok}</p>;
  return null;
}

export function CompanyApplyForm() {
  const t = useT();
  const [state, action, pending] = useActionState<CompanyState, FormData>(applyForCompany, {});
  if (state.ok) return <Result state={state} />;
  return (
    <form action={action} className="mt-4 flex flex-col gap-2.5">
      <input name="name" required placeholder={t.account.company.name} className={input} />
      <input name="br_number" required placeholder={t.account.company.brNumber} className={input} />
      <input name="contact_name" required placeholder={t.account.company.contactName} className={input} />
      <input name="contact_phone" required inputMode="tel" placeholder={t.account.company.contactPhone} className={input} />
      <input name="contact_email" required type="email" placeholder={t.account.company.contactEmail} className={input} />
      <input name="billing_address" required placeholder={t.account.company.billingAddress} className={input} />
      <button
        type="submit"
        disabled={pending}
        className="mt-2 rounded-2xl bg-brand py-4 text-[15px] font-extrabold text-white disabled:opacity-60"
      >
        {pending ? t.account.company.sending : t.account.company.apply}
      </button>
      <Result state={state} />
    </form>
  );
}

export function AddMemberForm() {
  const t = useT();
  const [state, action, pending] = useActionState<CompanyState, FormData>(addCompanyMember, {});
  return (
    <form action={action} className="mt-3 flex flex-col gap-2">
      <input name="who" required placeholder={t.account.company.who} className={input} />
      <div className="flex gap-2">
        <select name="role" defaultValue="staff" aria-label={t.account.company.role} className={`${input} w-auto`}>
          <option value="staff">{t.account.company.staff}</option>
          <option value="admin">{t.account.company.companyAdmin}</option>
        </select>
        <button
          type="submit"
          disabled={pending}
          className="flex-1 rounded-2xl bg-brand text-sm font-extrabold text-white disabled:opacity-60"
        >
          {t.account.company.addPerson}
        </button>
      </div>
      <Result state={state} />
    </form>
  );
}
