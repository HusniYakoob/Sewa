import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { addCategory, moveCategory } from "./actions";
import { CategoryThumb } from "./thumb";
import { CardHeading, Labelled, Notice, PageTitle, field, rowButton } from "../ui";

type Cat = {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  is_active: boolean;
  subcategories: { is_active: boolean }[];
};

/** Small round arrow that moves a row up or down the list. */
function MoveButton({ id, dir, disabled }: { id: string; dir: "up" | "down"; disabled: boolean }) {
  return (
    <form action={moveCategory}>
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

export default async function AdminCategoriesPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");

  const [{ data, error }, { data: adRows }] = await Promise.all([
    ctx.admin
      .from("categories")
      .select("id, name, slug, icon, is_active, subcategories(is_active)")
      .order("sort_order")
      .order("name"),
    ctx.admin.from("services").select("category_id").is("deleted_at", null),
  ]);
  const cats = (data ?? []) as unknown as Cat[];
  const ads = new Map<string, number>();
  for (const r of (adRows ?? []) as { category_id: string }[]) ads.set(r.category_id, (ads.get(r.category_id) ?? 0) + 1);

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="The main services buyers see, in this order. Open one to rename it, change its service types, or hide it.">
        Categories
      </PageTitle>

      {error ? (
        <EmptyState icon="error" title="Categories could not be loaded." />
      ) : cats.length === 0 ? (
        <EmptyState icon="category" title="No categories yet" />
      ) : (
        <Card className="px-[15px] py-1">
          <ul>
            {cats.map((c, i) => {
              const shown = c.subcategories.filter((s) => s.is_active).length;
              const count = ads.get(c.id) ?? 0;
              return (
                <li key={c.id} className="flex items-center gap-2 border-b border-border py-2.5 last:border-b-0">
                  <Link href={`/admin/categories/${c.id}`} className="flex min-h-12 min-w-0 flex-1 items-center gap-[11px] rounded-lg hover:bg-formula">
                    <CategoryThumb slug={c.slug} name={c.name} icon={c.icon} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5 font-extrabold">
                        {c.name}
                        {c.is_active ? null : <Badge variant="warning">Hidden</Badge>}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {shown} {shown === 1 ? "service type" : "service types"} · {count} {count === 1 ? "ad" : "ads"}
                      </span>
                    </span>
                  </Link>
                  <div className="flex flex-none gap-1">
                    <MoveButton id={c.id} dir="up" disabled={i === 0} />
                    <MoveButton id={c.id} dir="down" disabled={i === cats.length - 1} />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card className="mt-9 p-[15px]">
        <CardHeading sub="It stays hidden until it has at least one service type and you show it.">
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
              body: "It starts hidden. Add its service types next, then show it to buyers.",
              confirmLabel: "Add Category",
            }}
          >
            <Icon name="add" /> Add Category
          </Button>
        </form>
      </Card>
    </div>
  );
}
