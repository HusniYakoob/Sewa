"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { updateBankDetails, type EarningsState } from "../actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { BANKS } from "@/lib/banks";
import { nameMatch } from "@/lib/banks/name-match";
import { BANK_WORD } from "../bank-word";

type Branch = [code: string, name: string];

export function BankForm({
  defaults,
  nicName,
}: {
  defaults: {
    name: string;
    number: string;
    bankCode: string;
    branchCode: string;
    branch: string;
  };
  /** The name on the seller's approved NIC, to check the account name against. */
  nicName: string | null;
}) {
  const t = useT();
  const b = t.seller.bank;
  const s = t.setup;
  const [state, action, pending] = useActionState<EarningsState, FormData>(updateBankDetails, {});

  const [holder, setHolder] = useState(defaults.name);
  const [bankCode, setBankCode] = useState(defaults.bankCode);
  const [loaded, setLoaded] = useState<{ bank: string; list: Branch[] } | null>(null);
  const [failedFor, setFailedFor] = useState("");
  const [branchCode, setBranchCode] = useState(defaults.branchCode);
  const [branchText, setBranchText] = useState(defaults.branch);
  // A branch saved without a code (typed, or from before the lists) is shown as typed.
  const [typed, setTyped] = useState(Boolean(defaults.branch && !defaults.branchCode));
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!bankCode) return;
    let live = true;
    fetch(`/api/banks/${bankCode}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((list: Branch[]) => {
        if (live) setLoaded({ bank: bankCode, list });
      })
      .catch(() => {
        if (live) setFailedFor(bankCode);
      });
    return () => {
      live = false;
    };
  }, [bankCode]);

  const branches = loaded && loaded.bank === bankCode ? loaded.list : null;
  const failed = Boolean(bankCode) && failedFor === bankCode;
  const chosen = branches?.find(([c]) => c === branchCode) ?? null;
  const matches = useMemo(() => {
    if (!branches) return [];
    const q = query.trim().toLowerCase();
    return (q ? branches.filter(([, n]) => n.toLowerCase().includes(q)) : branches).slice(0, 8);
  }, [branches, query]);

  const pickBank = (code: string) => {
    setBankCode(code);
    setBranchCode("");
    setQuery("");
    setTyped(false);
  };

  const check = nicName && holder.trim().length > 3 ? nameMatch(holder, nicName) : "unknown";
  const showTyped = typed || failed;

  return (
    <form action={action} className="flex flex-col gap-3 px-5 pt-4">
      <Field
        label={b.holder}
        htmlFor="bank_account_name"
        hint={nicName ? fill(s.nameHint, { name: nicName }) : b.numberHint}
      >
        <Input
          id="bank_account_name"
          name="bank_account_name"
          value={holder}
          onChange={(e) => setHolder(e.target.value)}
          placeholder={t.ph.accountName}
          autoComplete="name"
          required
        />
      </Field>
      {check === "different" ? (
        <p role="status" className="-mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-warning">
          <Icon name="error" className="mt-px flex-none text-[15px]" />
          {fill(s.nameWarn, { name: nicName ?? "" })}
        </p>
      ) : null}

      <Field label={b.number} htmlFor="bank_account_number">
        <Input
          id="bank_account_number"
          name="bank_account_number"
          inputMode="numeric"
          autoComplete="off"
          defaultValue={defaults.number}
          placeholder={t.ph.accountNumber}
          required
        />
      </Field>

      <Field label={b.bank} htmlFor="bank_code">
        <Select id="bank_code" name="bank_code" value={bankCode} onChange={(e) => pickBank(e.target.value)} required>
          <option value="" disabled>
            {s.bankChoose}
          </option>
          {BANKS.map((bank) => (
            <option key={bank.code} value={bank.code}>
              {bank.name}
            </option>
          ))}
        </Select>
      </Field>

      <input type="hidden" name="branch_code" value={showTyped ? "" : branchCode} />
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-extrabold">{s.branchLabel}</span>
        {!bankCode ? (
          <p className="rounded-xl border border-dashed border-border px-3.5 py-3 text-sm text-muted-foreground">
            {s.chooseBankFirst}
          </p>
        ) : showTyped ? (
          <>
            {failed ? <p className="text-xs leading-relaxed text-warning">{s.branchFail}</p> : null}
            <Input
              id="bank_branch"
              name="bank_branch"
              aria-label={s.branchType}
              value={branchText}
              onChange={(e) => setBranchText(e.target.value)}
              placeholder={s.branchType}
              maxLength={80}
              required
            />
            {!failed ? (
              <button
                type="button"
                className="self-start text-sm font-extrabold underline underline-offset-2"
                onClick={() => setTyped(false)}
              >
                {s.branchUseList}
              </button>
            ) : null}
          </>
        ) : chosen ? (
          <div className="flex items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-2.5">
            <Icon name="account_balance" className="flex-none text-[18px] text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold">{chosen[1]}</span>
              <span className="block text-xs text-muted-foreground">{fill(s.branchCode, { code: chosen[0] })}</span>
            </span>
            <button
              type="button"
              className="flex-none text-sm font-extrabold underline underline-offset-2"
              onClick={() => {
                setBranchCode("");
                setQuery("");
              }}
            >
              {s.branchChange}
            </button>
            <input type="hidden" name="bank_branch" value={chosen[1]} />
          </div>
        ) : (
          <>
            <Input
              type="search"
              aria-label={s.branchSearch}
              placeholder={s.branchSearch}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={!branches}
            />
            {!branches ? (
              <p className="flex items-center gap-2 px-1 text-xs text-muted-foreground" role="status">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
                {s.branchLoading}
              </p>
            ) : matches.length ? (
              <ul className="overflow-hidden rounded-xl border border-border bg-surface">
                {matches.map(([code, name]) => (
                  <li key={code} className="border-b border-border last:border-b-0">
                    <button
                      type="button"
                      className="flex min-h-[44px] w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-sm tap hover:bg-formula"
                      onClick={() => setBranchCode(code)}
                    >
                      <span className="min-w-0 font-extrabold">{name}</span>
                      <span className="flex-none text-xs tabular-nums text-muted-foreground">{code}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-1 text-xs text-muted-foreground">{s.branchNone}</p>
            )}
            <button
              type="button"
              className="self-start text-sm font-extrabold underline underline-offset-2"
              onClick={() => setTyped(true)}
            >
              {s.branchNotListed}
            </button>
          </>
        )}
      </div>

      {state.error ? (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {state.error}
        </p>
      ) : null}

      <Button
        type="submit"
        block
        disabled={pending}
        className="mt-1"
        confirm={{
          level: 3,
          word: BANK_WORD,
          title: t.ask.bank.title,
          body: t.ask.bank.body,
          sureBody: t.ask.bank.sure,
          confirmLabel: b.save,
        }}
      >
        {pending ? t.seller.shared.saving : b.save}
      </Button>
    </form>
  );
}
