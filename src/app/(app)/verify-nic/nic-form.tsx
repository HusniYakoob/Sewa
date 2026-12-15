"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { shrinkPhoto } from "@/lib/client-images";
import { submitNic } from "./nic-actions";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";

function SubmitButton() {
  const { pending } = useFormStatus();
  const t = useT();
  return (
    <Button
      type="submit"
      block
      disabled={pending}
      confirm={{ title: t.ask.nic.title, body: t.ask.nic.body, confirmLabel: t.ask.nic.ok }}
    >
      {pending ? t.seller.nic.submitting : t.seller.shared.continue}
    </Button>
  );
}

function DocCard({
  icon,
  label,
  file,
  onPick,
}: {
  icon: string;
  label: string;
  file: File | null;
  onPick: () => void;
}) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onPick}
      className="flex min-h-[112px] flex-col gap-2.5 rounded-xl border border-border bg-surface p-3.5 text-left transition-colors hover:bg-formula"
    >
      <span
        className={cn(
          "flex h-[37px] w-[37px] items-center justify-center rounded-lg",
          file ? "bg-success-bg text-success" : "bg-surface-muted text-foreground",
        )}
      >
        <Icon name={file ? "check" : icon} className="text-[18px]" />
      </span>
      <span className="block">
        <b className="block text-sm font-extrabold leading-snug">{label}</b>
        {file ? (
          <Badge variant="success" className="mt-1">
            {t.seller.nic.added}
          </Badge>
        ) : (
          <small className="mt-0.5 block text-xs text-muted-foreground">{t.seller.nic.tapToAdd}</small>
        )}
      </span>
    </button>
  );
}

export function NicForm() {
  const t = useT();
  const n = t.seller.nic;
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [fullName, setFullName] = useState("");
  const [nicNumber, setNicNumber] = useState("");
  const [dob, setDob] = useState("");
  const [nicFile, setNicFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const nicInputRef = useRef<HTMLInputElement>(null);
  const selfieInputRef = useRef<HTMLInputElement>(null);

  async function handle() {
    setError(null);

    if (!nicNumber.trim() || !fullName.trim() || !nicFile?.size || !selfieFile?.size) {
      setError(n.errFillAll);
      return;
    }

    // Photos are shrunk here and cleaned again on the server, which stores
    // them privately. The NIC number itself is never stored.
    const payload = new FormData();
    payload.set("nic_number", nicNumber);
    payload.set("full_name", fullName);
    payload.set("date_of_birth", dob);
    payload.set("nic_photo", await shrinkPhoto(nicFile, 2000));
    payload.set("selfie_photo", await shrinkPhoto(selfieFile, 1600));

    const res = await submitNic({}, payload);
    if (res.error) setError(res.error);
    else setDone(true);
  }

  if (done) {
    return (
      <div role="status" className="mx-5 mt-4 flex items-center gap-3 rounded-xl bg-success-bg p-3.5 text-success">
        <Icon name="check_circle" className="text-[22px]" />
        <p className="text-sm font-bold">{n.submitted}</p>
      </div>
    );
  }

  return (
    <form action={handle} className="flex flex-col gap-3 px-5 pt-4">
      <Field label={n.fullName} htmlFor="nic-full-name">
        <Input
          id="nic-full-name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder={n.fullNamePlaceholder}
          autoComplete="name"
          required
        />
      </Field>

      <Field label={n.nicNumber} htmlFor="nic-number">
        <Input
          id="nic-number"
          value={nicNumber}
          onChange={(e) => setNicNumber(e.target.value)}
          placeholder="200012345678"
          autoComplete="off"
          className="tracking-wide"
          required
        />
      </Field>

      <Field label={n.dob} htmlFor="nic-dob">
        <Input id="nic-dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
      </Field>

      <p className="mt-2 text-[11px] font-extrabold uppercase text-muted-foreground">{n.documents}</p>
      <div className="grid grid-cols-2 gap-2.5">
        <DocCard icon="badge" label={n.nicPhoto} file={nicFile} onPick={() => nicInputRef.current?.click()} />
        <DocCard icon="face" label={n.selfie} file={selfieFile} onPick={() => selfieInputRef.current?.click()} />
      </div>
      <input
        ref={nicInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => setNicFile(e.target.files?.[0] ?? null)}
      />
      <input
        ref={selfieInputRef}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        onChange={(e) => setSelfieFile(e.target.files?.[0] ?? null)}
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface-muted p-3.5">
        <Icon name="shield" className="mt-0.5 text-[18px]" />
        <span className="text-xs leading-relaxed text-muted-foreground">{n.privacy}</span>
      </div>

      {error ? (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {error}
        </p>
      ) : null}

      <div className="pt-1">
        <SubmitButton />
      </div>
    </form>
  );
}
