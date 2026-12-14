import { sellingModeBlock } from "@/components/buying-only";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { categoryArt } from "@/lib/category-art";
import { subserviceCards } from "@/lib/subcategory-art";
import { getDictionary } from "@/i18n/server";
import { ART_SIZES, artImg } from "@/lib/art-image";

export default async function SubcategoriesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const blocked = await sellingModeBlock();
  if (blocked) return blocked;
  const { slug } = await params;
  const supabase = await createClient();
  const t = await getDictionary();
  const tc = t.browse.categories;
  const { data: category } = await supabase
    .from("categories")
    .select("id, name, slug, description, icon")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (!category) notFound();

  const { data: subs } = await supabase
    .from("subcategories")
    .select("id, name, slug")
    .eq("category_id", category.id)
    .eq("is_active", true)
    .order("sort_order");

  const cards = subserviceCards(category.slug, subs ?? [], tc.other);
  const cover = categoryArt(category.slug, category.name);

  return (
    <div>
      <AppHeader
        title={category.name}
        subtitle={category.description?.trim() || tc.chooseSub}
        backHref="/categories"
        backLabel={t.nav.services}
      />

      <div className={cover ? "grid items-start gap-6 px-5 pb-6 pt-[18px] lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-10 lg:pt-8" : "px-5 pb-6 pt-[18px] lg:pt-8"}>
        {cover ? (
          <img
            {...artImg(cover, "(min-width: 1280px) 380px, (min-width: 1024px) 30vw, (min-width: 640px) 536px, 94vw")}
            alt=""
            className="block h-auto w-full rounded-xl"
          />
        ) : null}
        <section>
          <h2 className="mb-[11px] text-[23px] lg:mb-5 lg:text-[28px]">{tc.subcategories}</h2>
          <div className="grid grid-cols-2 gap-[13px] xl:grid-cols-3 xl:gap-5">
            {cards.map((card) => (
              <Link key={card.href} href={card.href} className="group min-w-0 rounded-lg text-left">
                <img
                  {...artImg(card.art, ART_SIZES.category)}
                  alt=""
                  loading="lazy"
                  className="mb-[7px] block h-auto w-full rounded-lg group-hover:brightness-[.92]"
                />
                <span className="block break-words text-[15px] font-extrabold leading-[1.3] lg:text-[17px]">{card.name}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
