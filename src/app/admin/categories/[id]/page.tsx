import { StateNote } from "@/components/ui/state-artwork";
import { notFound, redirect } from "next/navigation";
import { requireAdmin, isUuid } from "@/lib/server/guards";
import { categoryArt } from "@/lib/category-art";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import Link from "next/link";
import { isOtherSubservice, subcategoryArt } from "@/lib/subcategory-art";
import { addSub, deleteCategory, saveCategory, setCategoryActive } from "../actions";
import { CATEGORY_ICONS } from "../icons";
import { ImageEditor } from "../image-editor";
import { SubRow } from "../sub-row";
import { CardHeading, Labelled, Notice, PageTitle, SectionTitle, field, rowButton } from "../../ui";

type Sub = { id: string; name: string; slug: string; is_active: boolean; sort_order: number; image_url?: string | null; remind_months?: number | null };

export default async function AdminCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string; order?: string }>;
}) {
  const [{ id }, { msg, order }] = await Promise.all([params, searchParams]);
  const ordering = order === "1";
  const ctx = await requireAdmin("setup");
  if (!ctx) redirect("/home");
  if (!isUuid(id)) notFound();

  const [{ data: cat }, { data: subData }, { data: adRows }] = await Promise.all([
    ctx.admin.from("categories").select("*").eq("id", id).maybeSingle(),
    ctx.admin
      .from("subcategories")
      .select("*")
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
  const art = categoryArt(cat.slug, cat.name);
  const hasArt = Boolean(art || cat.image_url);
  const here = `/admin/categories/${cat.id}`;
  const shownSubs = subs.filter((s) => s.is_active).length;

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle back={{ href: "/admin/categories", label: "All Categories" }} sub={`${adCount} ${adCount === 1 ? "ad" : "ads"} in this category`}>
        {cat.name}
      </PageTitle>

      <Card className="p-[15px]">
        <ImageEditor kind="category" id={cat.id} name={cat.name} custom={cat.image_url ?? null} fallback={art} icon={cat.icon} />
        <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-1.5 text-[13px] font-extrabold">
              Status
              {cat.is_active ? <Badge variant="success">Shown</Badge> : <Badge variant="warning">Hidden</Badge>}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {cat.is_active
                ? "Buyers see it on Home and Services, and sellers can post ads in it."
                : "Buyers do not see it and sellers cannot choose it. Its ads stay as they are."}
            </p>
          </div>
          <form action={setCategoryActive}>
            <input type="hidden" name="id" value={cat.id} />
            <input type="hidden" name="show" value={cat.is_active ? "0" : "1"} />
            <input type="hidden" name="return_to" value={here} />
            <Button
              size="sm"
              variant={cat.is_active ? "outline" : "primary"}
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
              <Icon name={cat.is_active ? "visibility_off" : "visibility"} />
              {cat.is_active ? "Hide Category" : "Show Category"}
            </Button>
          </form>
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-4 text-center">
          <div className="rounded-lg bg-surface-muted px-2 py-2.5">
            <dt className="text-[11px] font-bold text-muted-foreground">Service types</dt>
            <dd className="mt-0.5 text-[17px] font-extrabold tabular-nums">{subs.length}</dd>
          </div>
          <div className="rounded-lg bg-surface-muted px-2 py-2.5">
            <dt className="text-[11px] font-bold text-muted-foreground">Shown</dt>
            <dd className="mt-0.5 text-[17px] font-extrabold tabular-nums">{shownSubs}</dd>
          </div>
          <div className="rounded-lg bg-surface-muted px-2 py-2.5">
            <dt className="text-[11px] font-bold text-muted-foreground">Ads</dt>
            <dd className="mt-0.5 text-[17px] font-extrabold tabular-nums">{adCount}</dd>
          </div>
        </dl>
      </Card>

      <SectionTitle>Name, Description and Icon</SectionTitle>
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
          <Labelled label="Remind Me suggestion" className="sm:w-full">
            <select name="remind_months" defaultValue={cat.remind_months ? String(cat.remind_months) : ""} className={`${field} w-full`}>
                <option value="">No suggestion</option>
                <option value="1">Every month</option>
                <option value="2">Every 2 months</option>
                <option value="3">Every 3 months</option>
                <option value="6">Every 6 months</option>
                <option value="12">Every year</option>
            </select>
          </Labelled>
          <p className="-mt-2 text-xs text-muted-foreground">
            After a job, customers are offered a reminder to book again. A service type with its own suggestion uses that one.
          </p>
          <fieldset>
            <legend className="mb-1.5 text-[13px] font-bold">Icon</legend>
            <p className="mb-2.5 text-xs text-muted-foreground">
              {hasArt
                ? "Buyers see the picture above. The icon is used in small places."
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
              body: "Buyers and sellers see the new name, description and icon straight away. The reminder suggestion is used for jobs from now on.",
              confirmLabel: "Save Details",
            }}
          >
            Save Details
          </Button>
        </form>
      </Card>

      <div className="mb-3 mt-9 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[23px]">Service Types</h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {ordering
              ? "Move them into the order sellers and buyers see. Tap Done when finished."
              : `What sellers choose when they post an ad. ${shownSubs} of ${subs.length} shown.`}
          </p>
        </div>
        {subs.length > 1 ? (
          <Link
            href={ordering ? here : `${here}?order=1`}
            className={buttonVariants({ size: "sm", variant: ordering ? "primary" : "outline", className: "flex-none" })}
          >
            <Icon name={ordering ? "check" : "swap_vert"} />
            {ordering ? "Done" : "Change Order"}
          </Link>
        ) : null}
      </div>
      {subs.length ? (
        <Card className="px-[15px] py-1">
          <ul>
            {subs.map((s, i) => (
              <SubRow
                key={s.id}
                ordering={ordering}
                first={i === 0}
                last={i === subs.length - 1}
                sub={{
                  id: s.id,
                  name: s.name,
                  is_active: s.is_active,
                  image_url: isOtherSubservice(s.slug, s.name) ? null : s.image_url ?? null,
                  editableImage: !isOtherSubservice(s.slug, s.name),
                  remind_months: s.remind_months ?? null,
                  art: subcategoryArt(cat.slug, s.slug, s.name),
                  ads: bySub.get(s.id) ?? 0,
                }}
              />
            ))}
          </ul>
        </Card>
      ) : (
        <StateNote artwork="categories" size={48} className="rounded-xl border border-dashed border-border px-4">
          <p>No service types yet. Add the first one below.</p>
        </StateNote>
      )}
      <p className="mt-2.5 text-[13px] text-muted-foreground">
        Usual prices for these service types are set in{" "}
        <Link href={`/admin/prices#cat-${cat.id}`} className="font-extrabold text-foreground underline underline-offset-2">
          Price Guide
        </Link>
        .
      </p>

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
