"use client";

import { useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { uploadAvatar } from "@/app/(app)/account/edit/actions";
import { shrinkPhoto } from "@/lib/client-images";
import { useT } from "@/i18n/client";

/**
 * AvatarUpload: the profile photo with a "Change Profile Photo" button next
 * to it. The file is posted to a Server Action, which validates it and does
 * the Supabase Storage upload, so this component never talks to Supabase
 * directly.
 */
export function AvatarUpload({
  name,
  avatarUrl,
  addLabel,
}: {
  name: string | null;
  avatarUrl: string | null;
  /** The button's words while there is no photo yet (Change Profile Photo once there is). */
  addLabel?: string;
}) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(avatarUrl);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handlePick() {
    inputRef.current?.click();
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    startTransition(async () => {
      const formData = new FormData();
      formData.set("file", await shrinkPhoto(file, 1024));
      const result = await uploadAvatar(formData);
      if (result.error) {
        setError(result.error);
        return;
      }
      setError(null);
      setPreview(result.url ?? null);
    });
  }

  return (
    <div>
      <div className="flex items-center gap-3.5">
        <Avatar avatarUrl={preview} name={name} size="lg" />
        <button
          type="button"
          onClick={handlePick}
          disabled={pending}
          aria-busy={pending}
          className={buttonVariants({ variant: "secondary" })}
        >
          <Icon name={pending ? "hourglass_empty" : "photo_camera"} />
          {!preview && addLabel ? addLabel : t.account.edit.changePhoto}
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleChange}
      />
      {error ? (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
