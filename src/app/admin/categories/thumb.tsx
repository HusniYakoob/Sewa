/* eslint-disable @next/next/no-img-element */
import { categoryArt } from "@/lib/category-art";
import { Icon } from "@/components/ui/icon";

/** The category's Sewa artwork when it has some, else its icon. */
export function CategoryThumb({
  slug,
  name,
  icon,
  size = 48,
}: {
  slug: string;
  name: string;
  icon: string | null;
  size?: number;
}) {
  const art = categoryArt(slug, name);
  return art ? (
    <img src={art} alt="" width={size} height={size} style={{ width: size, height: size }} className="flex-none rounded-lg object-cover" />
  ) : (
    <span style={{ width: size, height: size }} className="flex flex-none items-center justify-center rounded-lg bg-surface-muted">
      <Icon name={icon ?? "category"} className="text-[21px]" />
    </span>
  );
}
