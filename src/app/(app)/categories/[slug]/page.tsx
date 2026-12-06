/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/nav/app-header";
import { categoryArt } from "@/lib/category-art";
import { getDictionary } from "@/i18n/server";

export default async function SubcategoriesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const t = await getDictionary();
  const tc = t.browse.categories;
  const { data: category } = await supabase
    .from("categories")
    .select("id, name, slug, description, icon")
    .eq("slug", slug)
    .maybeSingle();
  if (!category) notFound();

  const { data: subs } = await supabase
    .from("subcategories")
    .select("id, name, slug, icon")
    .eq("category_id", category.id)
    .eq("is_active", true)
    .order("sort_order");

  const subcategories = (subs ?? []) as { id: string; name: string; slug: string; icon: string | null }[];
  const cover = categoryArt(category.slug, category.name);

  return (
    <div>
      <AppHeader
        title={category.name}
        subtitle={category.description?.trim() || tc.chooseSub}
        backHref="/categories"
        backLabel={t.nav.services}
      />

      <div className="px-5 pb-6 pt-[18px]">
        {cover ? (
          <img
            src={cover}
            alt=""
            className="h-[210px] w-full rounded-xl bg-surface-muted object-cover"
            style={{ objectPosition: "center 35%" }}
          />
        ) : null}

        <section className={cover ? "mt-[22px]" : undefined}>
          <h2 className="mb-[11px] text-[23px]">{tc.subcategories}</h2>
          <div className="grid grid-cols-2 gap-[13px]">
            {subcategories.map((s) => {
              // Own art only, so the tiles do not repeat the cover above.
              const art = categoryArt(s.slug, s.name);
              return (
                <Link
                  key={s.id}
                  href={`/browse?category=${category.slug}&subcategory=${s.slug}`}
                  className="group min-w-0 rounded-[9px] text-left"
                >
                  {art ? (
                    <img
                      src={art}
                      alt=""
                      className="mb-[7px] h-[108px] w-full rounded-lg bg-surface-muted object-cover group-hover:brightness-[.92]"
                    />
                  ) : (
                    <span className="mb-[7px] flex h-[108px] w-full items-center justify-center rounded-lg bg-surface-muted group-hover:bg-hover">
                      <Icon name={s.icon ?? category.icon ?? "category"} className="text-[30px]" />
                    </span>
                  )}
                  <span className="block break-words text-[15px] font-extrabold leading-[1.3]">{s.name}</span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
