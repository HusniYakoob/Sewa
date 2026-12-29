"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonBase } from "@/components/ui/button-base";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { deleteSub, moveSub, renameSub, setSubActive } from "./actions";
import { ImageEditor } from "./image-editor";
import { field } from "../field-class";

export type SubItem = {
  id: string;
  name: string;
  is_active: boolean;
  image_url: string | null;
  editableImage: boolean;
  remind_months: number | null;
  /** Sewa's artwork for it, shown when nothing is uploaded. */
  art: string | null;
  ads: number;
};

const round =
  "flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface-muted tap hover:bg-hover active:scale-95 disabled:opacity-30";

/**
 * One service type: its picture, name and state, with Edit, Hide or Show and
 * Delete always in view. Edit opens the name and picture in place. In
 * Change Order mode the row shows only the arrows.
 */
export function SubRow({
  sub,
  first,
  last,
  ordering,
}: {
  sub: SubItem;
  first: boolean;
  last: boolean;
  ordering: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const thumb = sub.image_url ?? sub.art;

  return (
    <li className="border-b border-border py-3 last:border-b-0">
      <div className="flex items-center gap-[11px]">
        <span className="flex h-12 w-12 flex-none items-center justify-center overflow-hidden rounded-lg bg-surface-muted">
          {thumb ? <img src={thumb} alt="" className="h-full w-full object-cover" /> : <Icon name="category" className="text-[19px]" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 font-extrabold leading-snug">
            <span className="break-words">{sub.name}</span>
            {sub.is_active ? null : <Badge variant="warning">Hidden</Badge>}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {sub.ads} {sub.ads === 1 ? "ad" : "ads"}
            {sub.image_url ? " · Uploaded picture" : ""}
          </p>
        </div>
        {ordering ? (
          <div className="flex flex-none gap-1">
            <form action={moveSub}>
              <input type="hidden" name="id" value={sub.id} />
              <input type="hidden" name="dir" value="up" />
              <ButtonBase type="submit" disabled={first} aria-label={`Move ${sub.name} up`} className={round}>
                <Icon name="expand_more" className="rotate-180 text-[19px]" />
              </ButtonBase>
            </form>
            <form action={moveSub}>
              <input type="hidden" name="id" value={sub.id} />
              <input type="hidden" name="dir" value="down" />
              <ButtonBase type="submit" disabled={last} aria-label={`Move ${sub.name} down`} className={round}>
                <Icon name="expand_more" className="text-[19px]" />
              </ButtonBase>
            </form>
          </div>
        ) : null}
      </div>

      {ordering ? null : (
        <div className="mt-3 flex gap-2 *:min-w-0 *:flex-1 sm:pl-[59px] sm:*:flex-none">
          <Button
            type="button"
            size="sm"
            variant={editing ? "primary" : "secondary"}
            className="w-full sm:w-auto"
            aria-expanded={editing}
            onClick={() => setEditing((v) => !v)}
          >
            <Icon name={editing ? "close" : "edit"} />
            {editing ? "Close" : "Edit"}
          </Button>
          <form action={setSubActive}>
            <input type="hidden" name="id" value={sub.id} />
            <input type="hidden" name="show" value={sub.is_active ? "0" : "1"} />
            <Button
              type="submit"
              size="sm"
              variant="outline"
              className="w-full sm:w-auto"
              confirm={
                sub.is_active
                  ? {
                      level: 2,
                      tone: "danger",
                      title: `Hide ${sub.name}?`,
                      body: "Sellers cannot choose it for new ads, and buyers no longer see its tile.",
                      sureBody: `Its ${sub.ads} ${sub.ads === 1 ? "ad stays" : "ads stay"} as they are.`,
                      confirmLabel: "Hide",
                    }
                  : {
                      title: `Show ${sub.name} Again?`,
                      body: "Sellers can choose it and buyers see its tile again.",
                      confirmLabel: "Show Again",
                    }
              }
            >
              <Icon name={sub.is_active ? "visibility_off" : "visibility"} />
              {sub.is_active ? "Hide" : "Show"}
            </Button>
          </form>
          {sub.ads === 0 ? (
            <form action={deleteSub}>
              <input type="hidden" name="id" value={sub.id} />
              <Button
                type="submit"
                size="sm"
                variant="outline"
                className="w-full text-danger"
                confirm={{
                  level: 2,
                  tone: "danger",
                  title: `Delete ${sub.name}?`,
                  body: "No ad uses it. Its price guide is deleted with it.",
                  sureBody: "Deleting cannot be undone. Hide it instead if you may want it back.",
                  confirmLabel: "Delete",
                }}
              >
                <Icon name="delete" /> Delete
              </Button>
            </form>
          ) : null}
        </div>
      )}

      {editing && !ordering ? (
        <div className={cn("mt-3 flex flex-col gap-4 rounded-xl bg-surface-muted p-3.5 sm:ml-[59px]")}>
          <form action={renameSub} className="flex flex-col gap-2">
            <input type="hidden" name="id" value={sub.id} />
            <label htmlFor={`name-${sub.id}`} className="text-[13px] font-extrabold">
              Name and Remind Me suggestion
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id={`name-${sub.id}`}
                name="name"
                defaultValue={sub.name}
                required
                minLength={3}
                maxLength={60}
                className={`${field} w-full bg-surface sm:flex-1`}
              />
              <select
                name="remind_months"
                aria-label="Remind Me suggestion"
                defaultValue={sub.remind_months ? String(sub.remind_months) : ""}
                className={`${field} w-full bg-surface sm:w-44`}
              >
                <option value="">Category suggestion</option>
                <option value="1">Remind every month</option>
                <option value="2">Every 2 months</option>
                <option value="3">Every 3 months</option>
                <option value="6">Every 6 months</option>
                <option value="12">Every year</option>
              </select>
              <Button
                type="submit"
                size="sm"
                className="min-h-11 w-full sm:w-auto"
                confirm={{
                  title: `Save ${sub.name}?`,
                  body: "Sellers and buyers see the name straight away, on every ad of this type too. The reminder suggestion is used for jobs from now on.",
                  confirmLabel: "Save",
                }}
              >
                Save
              </Button>
            </div>
          </form>
          {sub.editableImage ? (
            <ImageEditor kind="sub" id={sub.id} name={sub.name} custom={sub.image_url} fallback={sub.art} size={88} />
          ) : null}
          {sub.ads ? (
            <p className="text-xs text-muted-foreground">Ads use it, so it can be hidden but not deleted.</p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
