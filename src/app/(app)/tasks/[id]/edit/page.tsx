import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/nav/app-header";
import { getAuthUser } from "@/lib/auth";
import { isUuid } from "@/lib/server/guards";
import { placeById } from "@/lib/places";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDictionary } from "@/i18n/server";
import type { TimeOfDay, WhenType } from "@/lib/tasks";
import { TaskForm } from "../../task-form";
import { loadTaskFormData } from "../../form-data";

export default async function EditTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const user = await getAuthUser();
  const admin = createAdminClient();
  const { data } = await admin
    .from("tasks")
    .select("id, buyer_id, status, category_id, title, details, place_id, when_type, when_date, time_of_day, budget, budget_unit")
    .eq("id", id)
    .maybeSingle();
  const task = data as {
    id: string;
    buyer_id: string;
    status: string;
    category_id: string;
    title: string;
    details: string;
    place_id: string | null;
    when_type: WhenType;
    when_date: string | null;
    time_of_day: TimeOfDay;
    budget: number | null;
    budget_unit: "job" | "hour";
  } | null;
  if (!task || task.buyer_id !== user?.id) notFound();
  if (task.status !== "review" && task.status !== "changes") redirect(`/tasks/${task.id}`);

  const t = await getDictionary();
  const form = await loadTaskFormData();
  return (
    <div className="pb-24">
      <AppHeader title={t.tasks.editTitle} backHref={`/tasks/${task.id}`} backLabel={t.common.back} />
      <div className="px-5 pt-3 lg:max-w-[560px]">
        <TaskForm
          categories={form.categories}
          minDate={form.minDate}
          maxDate={form.maxDate}
          initial={{
            id: task.id,
            category_id: task.category_id,
            title: task.title,
            details: task.details,
            place: placeById(task.place_id),
            when_type: task.when_type,
            when_date: task.when_date ?? "",
            time_of_day: task.time_of_day,
            budget: task.budget ? String(task.budget) : "",
            budget_unit: task.budget_unit,
          }}
        />
      </div>
    </div>
  );
}
