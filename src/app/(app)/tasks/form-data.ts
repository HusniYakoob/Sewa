import { createClient } from "@/lib/supabase/server";
import { slAddDays, slDayKey } from "@/i18n/format";
import { TASK_MAX_DAYS } from "@/lib/tasks";

/** What the task form needs: the live categories (Other Services last), their job types, and the date range. */
export async function loadTaskFormData() {
  const supabase = await createClient();
  const [{ data }, { data: subData }] = await Promise.all([
    supabase.from("categories").select("id, name, slug").eq("is_active", true).order("sort_order"),
    supabase.from("subcategories").select("id, name, category_id").eq("is_active", true).order("sort_order"),
  ]);
  const categories = ((data ?? []) as { id: string; name: string; slug: string }[]).sort(
    (a, b) => Number(a.slug === "other") - Number(b.slug === "other"),
  );
  const today = slDayKey();
  const subcategories = (subData ?? []) as { id: string; name: string; category_id: string }[];
  return { categories, subcategories, minDate: today, maxDate: slAddDays(today, TASK_MAX_DAYS) };
}
