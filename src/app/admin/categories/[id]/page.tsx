import { notFound, redirect } from "next/navigation";
import { requireAdmin, isUuid } from "@/lib/server/guards";
import { categoryArt } from "@/lib/category-art";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  addSub,
  deleteCategory,
  deleteSub,
  moveSub,
  renameSub,
  saveCategory,
  setCategoryActive,
  setSubActive,
} from "../actions";
import { CATEGORY_ICONS } from "../icons";
import { CategoryThumb } from "../thumb";
import { CardHeading, Labelled, Notice, PageTitle, SectionTitle, field, rowButton } from "../../ui";

type Sub = { id: string; name: string; slug: string; is_active: boolean; sort_order: number };

function SubMove({ id, dir, disabled }: { id: string; dir: "up" | "down"; disabled: boolean }) {
  return (
    <form action={moveSub}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="dir" value={dir} />
      <button
        type="submit"
        disabled={disabled}
        aria-label={dir === "up" ? "Move up" : "Move down"}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted tap hover:bg-hover active:scale-95 disabled:opacity-30"
      >
        <Icon name="expand_more" className={dir === "up" ? "rotate-180 text-[19px]" : "text-[19px]"} />
      </button>
    </form>
  );
}

export default async function AdminCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  const [{ id }, { msg }] = await Promise.all([params, searchParams]);
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");
  if (!isUuid(id)) notFound();

  const [{ data: cat }, { data: subData }, { data: adRows }] = await Promise.all([
    ctx.admin.from("categories").select("id, name, slug, description, icon, is_active").eq("id", id).maybeSingle(),
    ctx.admin
      .from("subcategories")
      .select("id, name, slug, is_active, sort_order")
      .eq("category_id", id)
      .order("sort_order")
      .order("name"),
    ctx.admin.from("services").select("subcategory_id").eq("category_id", id),
  ]);
  if (!cat) notFound();
  const subs = (subData ?? []) as Sub[];
  const adCount = (adRows ?? []).length;
  const bySub = new Map<string, number>();
  for (const r of (adRows ?? []) as { subcategory_id: string | null }[]) {
    if (r.subcategory_id) bySub.set(r.subcategory_id, (bySub.get(r.subcategory_id) ?? 0) + 1);
  }
  const hasArt = Boolean(categoryArt(cat.slug, cat.name));
  const here = `/admin/categories/${cat.id}`;
  const shownSubs = subs.filter((s) => s.is_active).length;

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle back={{ href: "/admin/categories", label: "All Categories" }} sub={`${adCount} ${adCount === 1 ? "ad" : "ads"} in this category`}>
        {cat.name}
      </PageTitle>

      <Card className="flex flex-col gap-3 p-[15px] sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-[11px]">
          <CategoryThumb slug={cat.slug} name={cat.name} icon={cat.icon} />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-1.5 font-extrabold">
              {cat.is_active ? <Badge variant="success">Shown</Badge> : <Badge variant="warning">Hidden</Badge>}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {cat.is_active
                ? "Buyers see it on Home and Services, and sellers can post ads in it."
                : "Buyers do not see it and sellers cannot choose it. Its ads stay as they are."}
            </p>
          </div>
        </div>
        <form action={setCategoryActive}>
          <input type="hidden" name="id" value={cat.id} />
          <input type="hidden" name="show" value={cat.is_active ? "0" : "1"} />
          <input type="hidden" name="return_to" value={here} />
          <Button
            size="sm"
            variant={cat.is_active ? "secondary" : "primary"}
            type="submit"
            className={rowButton}
            confirm={
              cat.is_active
                ? {
                    level: 2,
                    tone: "danger",
                    title: `Hide ${cat.name}?`,
                    body: "Buyers stop seeing it on Home and Services, and sellers cannot choose it for new ads.",
                    sureBody: `Its ${adCount} ${adCount === 1 ? "ad stays" : "ads stay"} as they are, but buyers cannot find them by this category.`,
                    confirmLabel: "Hide Category",
                  }
                : {
                    title: `Show ${cat.name}?`,
                    body: "Buyers see it on Home and Services straight away, and sellers can post ads in it.",
                    confirmLabel: "Show Category",
                  }
            }
          >
            {cat.is_active ? "Hide Category" : "Show Category"}
          </Button>
        </form>
      </Card>

      <SectionTitle>Service Types</SectionTitle>
      <p className="-mt-1 mb-3 text-[13px] text-muted-foreground">
        What sellers choose when they post an ad, in this order. {shownSubs} shown.
      </p>
      {subs.length ? (
        <Card className="px-[15px] py-1">
          <ul>
            {subs.map((s, i) => {
              const ads = bySub.get(s.id) ?? 0;
              return (
                <li key={s.id} className="relative border-b border-border py-2.5 last:border-b-0">
                    <details className="group">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 pr-[100px] [&::-webkit-details-marker]:hidden">
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-1.5 font-extrabold">
                            {s.name}
                            {s.is_active ? null : <Badge variant="warning">Hidden</Badge>}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {ads} {ads === 1 ? "ad" : "ads"} · Tap to edit
                          </span>
                        </span>
                      </summary>
                      <div className="mt-2 flex flex-col gap-[9px] rounded-xl bg-surface-muted p-3">
                        <form action={renameSub} className="flex flex-col gap-[9px] sm:flex-row sm:items-center">
                          <input type="hidden" name="id" value={s.id} />
                          <input
                            name="name"
                            defaultValue={s.name}
                            required
                            minLength={3}
                            maxLength={60}
                            aria-label={`New name for ${s.name}`}
                            className={`${field} w-full bg-surface sm:flex-1`}
                          />
                          <Button
                            size="sm"
                            variant="secondary"
                            type="submit"
                            className={rowButton}
                            confirm={{
                              title: `Rename ${s.name}?`,
                              body: "Sellers and buyers see the new name straight away, on every ad of this type too.",
                              confirmLabel: "Rename",
                            }}
                          >
                            Rename
                          </Button>
                        </form>
                        <form action={setSubActive}>
                          <input type="hidden" name="id" value={s.id} />
                          <input type="hidden" name="show" value={s.is_active ? "0" : "1"} />
                          <Button
                            size="sm"
                            variant="outline"
                            type="submit"
                            className={rowButton}
                            confirm={
                              s.is_active
                                ? {
                                    level: 2,
                                    tone: "danger",
                                    title: `Hide ${s.name}?`,
                                    body: "Sellers cannot choose it for new ads, and buyers no longer see its tile.",
                                    sureBody: `Its ${ads} ${ads === 1 ? "ad stays" : "ads stay"} as they are.`,
                                    confirmLabel: "Hide",
                                  }
                                : {
                                    title: `Show ${s.name} Again?`,
                                    body: "Sellers can choose it and buyers see its tile again.",
                                    confirmLabel: "Show Again",
                                  }
                            }
                          >
                            {s.is_active ? "Hide From Sellers and Buyers" : "Show Again"}
                          </Button>
                        </form>
                        {ads === 0 ? (
                          <form action={deleteSub}>
                            <input type="hidden" name="id" value={s.id} />
                            <Button
                              size="sm"
                              variant="destructive"
                              type="submit"
                              className={rowButton}
                              confirm={{
                                level: 2,
                                tone: "danger",
                                title: `Delete ${s.name}?`,
                                body: "No ad uses it. Its price guide is deleted with it.",
                                sureBody: "Deleting cannot be undone. Hide it instead if you may want it back.",
                                confirmLabel: "Delete",
                              }}
                            >
                              Delete {s.name}
                            </Button>
                          </form>
                        ) : (
                          <p className="text-xs text-muted-foreground">Ads use it, so it can be hidden but not deleted.</p>
                        )}
                      </div>
                    </details>
                    <div className="absolute right-0 top-2.5 flex gap-1">
                      <SubMove id={s.id} dir="up" disabled={i === 0} />
                      <SubMove id={s.id} dir="down" disabled={i === subs.length - 1} />
                    </div>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-[13px] text-muted-foreground">
          No service types yet. Add the first one below.
        </p>
      )}

      <Card className="mt-3 p-[15px]">
        <CardHeading sub="Shown to sellers and buyers straight away.">Add a Service Type</CardHeading>
        <form action={addSub} className="mt-4 flex flex-col gap-[9px] sm:flex-row sm:items-center">
          <input type="hidden" name="category_id" value={cat.id} />
          <input
            name="name"
            required
            minLength={3}
            maxLength={60}
            placeholder="For example: Solar Panel Cleaning"
            aria-label="Service type name"
            className={`${field} w-full sm:flex-1`}
          />
          <Button
            size="sm"
            type="submit"
            className={rowButton}
            confirm={{
              title: "Add This Service Type?",
              body: `Sellers can choose it in ${cat.name} straight away, and buyers see its tile.`,
              confirmLabel: "Add",
            }}
          >
            <Icon name="add" /> Add
          </Button>
        </form>
      </Card>

      <SectionTitle>Details</SectionTitle>
      <Card className="p-[15px]">
        <form action={saveCategory} className="flex flex-col gap-[13px]">
          <input type="hidden" name="id" value={cat.id} />
          <Labelled label="Name" className="sm:w-full">
            <input name="name" defaultValue={cat.name} required minLength={3} maxLength={60} className={`${field} w-full`} />
          </Labelled>
          <Labelled label="Short description (optional)" className="sm:w-full">
            <input
              name="description"
              defaultValue={cat.description ?? ""}
              maxLength={200}
              placeholder="What buyers can book here"
              className={`${field} w-full`}
            />
          </Labelled>
          <fieldset>
            <legend className="mb-1.5 text-[13px] font-bold">Icon</legend>
            <p className="mb-2.5 text-xs text-muted-foreground">
              {hasArt
                ? "This category has Sewa artwork, which buyers see instead. The icon is used in small places."
                : "Buyers see this icon on the category tile."}
            </p>
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
              {CATEGORY_ICONS.map((name) => (
                <label key={name} className="cursor-pointer">
                  <input
                    type="radio"
                    name="icon"
                    value={name}
                    defaultChecked={(cat.icon ?? "category") === name}
                    className="peer sr-only"
                  />
                  <span className="flex aspect-square items-center justify-center rounded-xl border border-border bg-surface-muted tap hover:bg-hover peer-checked:border-foreground peer-checked:bg-control peer-checked:text-control-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                    <Icon name={name} className="text-[21px]" label={name.replace(/_/g, " ")} />
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <Button
            size="sm"
            type="submit"
            className={rowButton}
            confirm={{
              title: "Save These Details?",
              body: "Buyers and sellers see the new name, description and icon straight away.",
              confirmLabel: "Save Details",
            }}
          >
            Save Details
          </Button>
        </form>
      </Card>

      <SectionTitle>Danger Zone</SectionTitle>
      {adCount ? (
        <p className="text-[13px] text-muted-foreground">
          Ads use this category, so it cannot be deleted. Hide it instead; its ads stay as they are.
        </p>
      ) : (
        <Card className="border-danger/40 p-[15px]">
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
              <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-danger-bg text-danger">
                <Icon name="delete" className="text-[17px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold">Delete This Category</span>
                <span className="block text-xs text-muted-foreground">
                  No ad uses it. Its service types and price guides are deleted too.
                </span>
              </span>
              <Icon name="expand_more" className="flex-none text-[20px] transition-transform group-open:rotate-180" />
            </summary>
            <form action={deleteCategory} className="mt-4 flex flex-col gap-2.5 border-t border-border pt-4">
              <input type="hidden" name="id" value={cat.id} />
              <Button
                size="sm"
                variant="destructive"
                type="submit"
                className={rowButton}
                confirm={{
                  level: 3,
                  word: "DELETE",
                  tone: "danger",
                  title: `Delete ${cat.name}?`,
                  body: "No ad uses it. Its service types and price guides are deleted with it.",
                  sureBody: "Deleting cannot be undone. Hide it instead if you may want it back.",
                  confirmLabel: "Delete Category",
                }}
              >
                Delete Category
              </Button>
            </form>
          </details>
        </Card>
      )}
    </div>
  );
}
