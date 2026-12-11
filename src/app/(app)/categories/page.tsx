/* eslint-disable @next/next/no-img-element */
import { StateNote } from "@/components/ui/state-artwork";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/nav/app-header";
import { categoryArt } from "@/lib/category-art";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { artImg } from "@/lib/art-image";

export default async function CategoriesPage() {
  const supabase = await createClient();
  const t = await getDictionary();
  const tc = t.browse.categories;
  const { data: cats } = await supabase
    .from("categories")
    .select("id, name, slug, icon, subcategories(id)")
    .eq("is_active", true)
    .order("sort_order");

  const categories = (cats ?? []) as unknown as {
    id: string;
    name: string;
    slug: string;
    icon: string | null;
    subcategories: { id: string }[];
  }[];

  return (
    <div>
      <AppHeader title={tc.title} subtitle={tc.subtitle} backHref="/home" backLabel={t.nav.home} />
      <div className="px-5 pb-6 pt-[18px] lg:pt-8">
        <Link
          href="/browse"
          className="mb-[18px] flex min-h-[49px] items-center gap-[9px] rounded-xl border border-border bg-surface-muted pl-3 pr-1 hover:bg-hover lg:mb-8 lg:max-w-[560px]"
        >
          <Icon name="search" className="text-lg" />
          <span className="flex-1 text-sm text-muted-foreground">{tc.searchAll}</span>
          <span className="flex h-11 w-11 items-center justify-center">
            <Icon name="chevron_right" className="text-lg" />
          </span>
        </Link>

        <h2 className="sr-only">{tc.mainCategories}</h2>
        {categories.length === 0 ? (
          <StateNote artwork="marketplace"><p>{t.browse.browse.emptyAllTitle}</p></StateNote>
        ) : null}
        <div className="grid grid-cols-2 gap-[13px] lg:grid-cols-4 lg:gap-x-5 lg:gap-y-7">
          {categories.map((c) => {
            const art = categoryArt(c.slug, c.name);
            return (
              <Link
                key={c.id}
                href={c.subcategories.length > 0 ? `/categories/${c.slug}` : `/browse?category=${c.slug}`}
                className="group min-w-0 rounded-lg text-left"
              >
                {art ? (
                  <img
                    {...artImg(art, "(min-width: 1024px) 300px, 50vw")}
                    alt=""
                    className="mb-[7px] h-[108px] w-full rounded-lg bg-surface-muted object-cover group-hover:brightness-[.92] lg:mb-2.5 lg:h-[170px] lg:rounded-xl"
                  />
                ) : (
                  <span className="mb-[7px] flex h-[108px] w-full items-center justify-center rounded-lg bg-surface-muted group-hover:bg-hover lg:mb-2.5 lg:h-[170px] lg:rounded-xl">
                    <Icon name={c.icon ?? "category"} className="text-[30px]" />
                  </span>
                )}
                <span className="block break-words text-[15px] font-extrabold leading-[1.3] lg:text-[17px]">{c.name}</span>
                <span className="block text-[11px] text-muted-foreground lg:text-[13px]">
                  {c.subcategories.length > 0
                    ? c.subcategories.length === 1
                      ? tc.subOne
                      : fill(tc.subMany, { count: c.subcategories.length })
                    : tc.browseGigs}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
