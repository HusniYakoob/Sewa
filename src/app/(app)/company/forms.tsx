"use client";

import { useActionState } from "react";
import { addCompanyMember, applyForCompany, type CompanyState } from "./actions";

const input =
  "h-12 w-full rounded-2xl border-[1.5px] border-border bg-surface px-4 text-sm font-semibold placeholder:font-normal placeholder:text-muted-foreground focus-visible:border-brand focus-visible:outline-none";

function Result({ state }: { state: CompanyState }) {
  if (state.error) return <p className="mt-3 text-sm text-danger">{state.error}</p>;
  if (state.ok) return <p className="mt-3 text-sm text-success">{state.ok}</p>;
  return null;
}

export function CompanyApplyForm() {
  const [state, action, pending] = useActionState<CompanyState, FormData>(applyForCompany, {});
  if (state.ok) return <Result state={state} />;
  return (
    <form action={action} className="mt-4 flex flex-col gap-2.5">
      <input name="name" required placeholder="Company name" className={input} />
      <input name="br_number" required placeholder="Business registration number" className={input} />
      <input name="contact_name" required placeholder="Contact person" className={input} />
      <input name="contact_phone" required inputMode="tel" placeholder="Contact phone" className={input} />
      <input name="contact_email" required type="email" placeholder="Contact email" className={input} />
      <input name="billing_address" required placeholder="Billing address" className={input} />
      <button
        type="submit"
        disabled={pending}
        className="mt-2 rounded-2xl bg-brand py-4 text-[15px] font-extrabold text-white disabled:opacity-60"
      >
        {pending ? "Sending" : "Apply"}
      </button>
      <Result state={state} />
    </form>
  );
}

export function AddMemberForm() {
  const [state, action, pending] = useActionState<CompanyState, FormData>(addCompanyMember, {});
  return (
    <form action={action} className="mt-3 flex flex-col gap-2">
      <input name="who" required placeholder="Their email or phone number" className={input} />
      <div className="flex gap-2">
        <select name="role" defaultValue="staff" aria-label="Role" className={`${input} w-auto`}>
          <option value="staff">Staff</option>
          <option value="admin">Company admin</option>
        </select>
        <button
          type="submit"
          disabled={pending}
          className="flex-1 rounded-2xl bg-brand text-sm font-extrabold text-white disabled:opacity-60"
        >
          Add Person
        </button>
      </div>
      <Result state={state} />
    </form>
  );
}
