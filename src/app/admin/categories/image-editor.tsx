"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { shrinkPhoto } from "@/lib/client-images";
import { cn } from "@/lib/utils";
import { setCatalogImage } from "./actions";

/**
 * The picture of a category or service type, with what buyers see now and
 * the ways to change it. Picking a file shows it first (cropped square, as
 * buyers will see it); Save Picture asks once more, then uploads. Use Sewa
 * Artwork removes an uploaded picture.
 */
export function ImageEditor({
  kind,
  id,
  name,
  custom,
  fallback,
  icon,
  size = 112,
  compact = false,
}: {
  kind: "category" | "sub";
  id: string;
  name: string;
  /** The uploaded picture, if any. */
  custom: string | null;
  /** Sewa's own artwork, shown when nothing is uploaded. */
  fallback: string | null;
  icon?: string | null;
  size?: number;
  /** Smaller layout for a service type row. */
  compact?: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const [doing, setDoing] = useState<"save" | "remove" | null>(null);

  // The preview is a local link to the picked file; free it when it goes.
  const live = useRef<string | null>(null);
  useEffect(() => () => {
    if (live.current) URL.revokeObjectURL(live.current);
  }, []);
  function pick(f: File | null) {
    if (live.current) URL.revokeObjectURL(live.current);
    live.current = f ? URL.createObjectURL(f) : null;
    setFile(f);
    setPreview(live.current);
  }

  const shown = preview ?? custom ?? fallback;
  const source = preview ? "New picture, not saved yet" : custom ? "Uploaded picture" : fallback ? "Sewa artwork" : "Icon only";
  const thing = kind === "sub" ? "service type" : "category";

  function send(remove: boolean) {
    setError(null);
    setDoing(remove ? "remove" : "save");
    start(async () => {
      const fd = new FormData();
      fd.set("kind", kind);
      fd.set("id", id);
      if (remove) fd.set("remove", "1");
      else if (file) fd.set("file", await shrinkPhoto(file, 2000));
      const res = await setCatalogImage(fd);
      setDoing(null);
      if (res.error) {
        setError(res.error);
        return;
      }
      pick(null);
      toast(remove ? "Picture removed. Buyers see Sewa artwork again." : "Picture saved. Buyers see it now.");
      router.refresh();
    });
  }

  return (
    <div className={cn("flex gap-3.5", compact ? "items-center" : "flex-col sm:flex-row sm:items-center")}>
      <div
        style={{ width: size, height: size }}
        className="relative flex flex-none items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-muted"
      >
        {shown ? (
          <img src={shown} alt={`Picture of ${name}`} className="h-full w-full object-cover" />
        ) : (
          <Icon name={icon ?? "category"} className="text-[28px]" label={`${name} icon`} />
        )}
        {busy ? (
          <span className="absolute inset-0 flex items-center justify-center bg-black/35">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-white border-t-transparent motion-reduce:animate-none" />
          </span>
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 text-[13px] font-extrabold">
          Picture
          <Badge variant={preview ? "info" : custom ? "success" : "neutral"}>{source}</Badge>
        </p>
        {!compact ? (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Square, at least 600 by 600 pixels. It is cropped to a square from the centre. JPG, PNG or WebP up to 8 MB.
          </p>
        ) : null}
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) {
              setError(null);
              pick(f);
            }
          }}
        />
        <div className="mt-2.5 flex flex-wrap gap-2">
          {preview ? (
            <>
              <Button
                type="button"
                size="sm"
                loading={doing === "save"}
                disabled={busy}
                onClick={() => send(false)}
                confirm={{
                  title: `Use This Picture for ${name}?`,
                  body: `Buyers see it on the ${thing} tile straight away.${custom || fallback ? " It replaces the picture shown now." : ""}`,
                  confirmLabel: "Save Picture",
                }}
              >
                <Icon name="check" /> Save Picture
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => pick(null)}
              >
                Cancel
              </Button>
            </>
          ) : (
            <>
              <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
                <Icon name="photo_camera" />
                {custom || fallback ? "Replace Picture" : "Upload Picture"}
              </Button>
              {custom ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  loading={doing === "remove"}
                  disabled={busy}
                  onClick={() => send(true)}
                  confirm={{
                    tone: "danger",
                    title: "Remove the Uploaded Picture?",
                    body: fallback
                      ? `Buyers see Sewa's own artwork for ${name} again.`
                      : `Buyers see the ${thing} icon instead.`,
                    confirmLabel: "Remove Picture",
                  }}
                >
                  {fallback ? "Use Sewa Artwork" : "Remove Picture"}
                </Button>
              ) : null}
            </>
          )}
        </div>
        {error ? (
          <p role="alert" className="mt-2 flex items-start gap-1.5 text-xs font-bold text-danger">
            <Icon name="error" className="mt-px flex-none text-[14px]" />
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
