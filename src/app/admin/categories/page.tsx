/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { categoryImage } from "@/lib/category-art";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ButtonBase } from "@/components/ui/button-base";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { addCategory, moveCategory, setCategoryActive } from "./actions";
import { AdminSearch, CardHeading, FilterChips, Labelled, Notice, PageTitle, field, rowButton } from "../ui";

type Cat = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  is_active: boolean;
  image_url?: string | null;
  subcategories: { is_active: boolean }[];
};

type Show = "all" | "shown" | "hidden";

const round =
  "flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface-muted tap hover:bg-hover active:scale-95 disabled:opacity-30";

/** Small round arrow that moves a row up or down the list (Change Order mode). */
function MoveButton({ id, name, dir, disabled }: { id: string; name: string; dir: "up" | "down"; disabled: boolean }) {
  return (
    <form action={moveCategory}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="dir" value={dir} />
      <ButtonBase type="submit" disabled={disabled} aria-label={`Move ${name} ${dir}`} className={round}>
        <Icon name="expand_more" className={dir === "up" ? "rotate-180 text-[19px]" : "text-[19px]"} />
      </ButtonBase>
    </form>
  );
}

function link(show: Show, q: string, order = false) {
  const p = new URLSearchParams();
  if (show !== "all") p.set("show", show);
  if (q) p.set("q", q);
  if (order) p.set("order", "1");
  const s = p.toString();
  return `/admin/categories${s ? `?${s}` : ""}`;
}

export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string; show?: string; q?: string; order?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await requireAdmin("setup");
  if (!ctx) redirect("/home");
  const show: Show = sp.show === "shown" || sp.show === "hidden" ? sp.show : "all";
  const q = (sp.q ?? "").trim().slice(0, 60);
  // Reordering works on the whole list, so it ignores the filters.
  const ordering = sp.order === "1";

  const [{ data, error }, { data: adRows }] = await Promise.all([
    ctx.admin.from("categories").select("*, subcategories(is_active)").order("sort_order").order("name"),
    ctx.admin.from("services").select("category_id").is("deleted_at", null),
  ]);
  const all = (data ?? []) as unknown as Cat[];
  const ads = new Map<string, number>();
  for (const r of (adRows ?? []) as { category_id: string }[]) ads.set(r.category_id, (ads.get(r.category_id) ?? 0) + 1);

  const shownCount = all.filter((c) => c.is_active).length;
  const needle = q.toLowerCase();
  const cats = ordering
    ? all
    : all.filter(
        (c) =>
          (show === "all" || (show === "shown") === c.is_active) &&
          (!needle || c.name.toLowerCase().includes(needle) || (c.description ?? "").toLowerCase().includes(needle)),
      );

  return (
    <div>
      <Notice msg={sp.msg} />
      <PageTitle
        sub="The main services buyers see, in this order. Edit one to change its picture, name, icon and service types."
        action={
          ordering ? null : (
            <Link href="#add" className={buttonVariants({ size: "sm" })}>
              <Icon name="add" />
              Add
            </Link>
          )
        }
      >
        Categories
      </PageTitle>

      {ordering ? (
        <div className="mb-4 flex items-center gap-3 rounded-xl bg-brand-tint px-3.5 py-3 text-brand-tint-foreground">
          <Icon name="swap_vert" className="flex-none text-[19px]" />
          <p className="min-w-0 flex-1 text-[13px] font-bold">Move categories up or down. Buyers see them in this order.</p>
          <Link href={link(show, q)} className={buttonVariants({ size: "sm", className: "flex-none" })}>
            <Icon name="check" /> Done
          </Link>
        </div>
      ) : (
        <>
          <AdminSearch value={q} label="Search categories" keep={{ show: show === "all" ? undefined : show }} className="mb-3" />
          <FilterChips
            items={[
              { label: "All", count: all.length, href: link("all", q), current: show === "all" },
              { label: "Shown", count: shownCount, href: link("shown", q), current: show === "shown" },
              { label: "Hidden", count: all.length - shownCount, href: link("hidden", q), current: show === "hidden" },
            ]}
            end={
              all.length > 1 ? (
                <Link href={link(show, q, true)} className={buttonVariants({ size: "sm", variant: "outline" })}>
                  <Icon name="swap_vert" /> Change Order
                </Link>
              ) : null
            }
          />
        </>
      )}

      {error ? (
        <EmptyState icon="error" title="Categories could not be loaded." />
      ) : all.length === 0 ? (
        <EmptyState icon="category" title="No categories yet" description="Add the first one below." />
      ) : cats.length === 0 ? (
        <EmptyState icon="search_off" title="No categories match" description="Try another word or filter." />
      ) : (
        <Card className="px-[15px] py-1">
          <ul>
            {cats.map((c, i) => {
              const shown = c.subcategories.filter((s) => s.is_active).length;
              const count = ads.get(c.id) ?? 0;
              const pic = categoryImage(c);
              const edit = `/admin/categories/${c.id}`;
              return (
                <li key={c.id} className="border-b border-border py-3 last:border-b-0">
                  <div className="flex items-center gap-3">
                    {ordering ? (
                      <span className="w-5 flex-none text-center text-[13px] font-extrabold tabular-nums text-muted-foreground">{i + 1}</span>
                    ) : null}
                    <Link href={edit} className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg">
                      <span className="flex h-14 w-14 flex-none items-center justify-center overflow-hidden rounded-xl bg-surface-muted">
                        {pic ? (
                          <img src={pic} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Icon name={c.icon ?? "category"} className="text-[22px]" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5 font-extrabold leading-snug">
                          <span className="break-words group-hover:underline">{c.name}</span>
                          {c.is_active ? null : <Badge variant="warning">Hidden</Badge>}
                        </span>
                        {c.description && !ordering ? (
                          <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">{c.description}</span>
                        ) : null}
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {shown} of {c.subcategories.length} service types shown · {count} {count === 1 ? "ad" : "ads"}
                        </span>
                      </span>
                    </Link>
                    {ordering ? (
                      <div className="flex flex-none gap-1">
                        <MoveButton id={c.id} name={c.name} dir="up" disabled={i === 0} />
                        <MoveButton id={c.id} name={c.name} dir="down" disabled={i === cats.length - 1} />
                      </div>
                    ) : null}
                  </div>
                  {ordering ? null : (
                    <div className="mt-3 flex gap-2 *:min-w-0 *:flex-1 sm:pl-[68px] sm:*:flex-none">
                      <Link href={edit} className={buttonVariants({ size: "sm", variant: "secondary", className: "w-full sm:w-auto" })}>
                        <Icon name="edit" /> Edit
                      </Link>
                      <form action={setCategoryActive}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="show" value={c.is_active ? "0" : "1"} />
                        <Button
                          size="sm"
                          variant="outline"
                          type="submit"
                          className="w-full sm:w-auto"
                          confirm={
                            c.is_active
                              ? {
                                  level: 2,
                                  tone: "danger",
                                  title: `Hide ${c.name}?`,
                                  body: "Buyers stop seeing it on Home and Services, and sellers cannot choose it for new ads.",
                                  sureBody: `Its ${count} ${count === 1 ? "ad stays" : "ads stay"} as they are, but buyers cannot find them by this category.`,
                                  confirmLabel: "Hide Category",
                                }
                              : {
                                  title: `Show ${c.name}?`,
                                  body: "Buyers see it on Home and Services straight away, and sellers can post ads in it.",
                                  confirmLabel: "Show Category",
                                }
                          }
                        >
                          <Icon name={c.is_active ? "visibility_off" : "visibility"} />
                          {c.is_active ? "Hide" : "Show"}
                        </Button>
                      </form>
                      {c.is_active ? (
                        <span className="hidden sm:block">
                          <Link href={`/categories/${c.slug}`} target="_blank" className={buttonVariants({ size: "sm", variant: "ghost" })}>
                            <Icon name="open_in_new" /> See in App
                          </Link>
                        </span>
                      ) : null}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {ordering ? null : (
        <Card id="add" className="mt-9 scroll-mt-24 p-[15px]">
          <CardHeading sub="It stays hidden until it has at least one service type and you show it. You add its picture next.">
            Add a Category
          </CardHeading>
          <form action={addCategory} className="mt-4 flex flex-col gap-[9px]">
            <Labelled label="Name" className="sm:w-full">
              <input name="name" required minLength={3} maxLength={60} placeholder="For example: Solar Services" className={`${field} w-full`} />
            </Labelled>
            <Labelled label="Short description (optional)" className="sm:w-full">
              <input name="description" maxLength={200} placeholder="What buyers can book here" className={`${field} w-full`} />
            </Labelled>
            <Button
              size="sm"
              type="submit"
              className={rowButton}
              confirm={{
                title: "Add This Category?",
                body: "It starts hidden. Add its picture and service types next, then show it to buyers.",
                confirmLabel: "Add Category",
              }}
            >
              <Icon name="add" /> Add Category
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
