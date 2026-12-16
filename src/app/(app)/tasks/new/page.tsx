import { redirect } from "next/navigation";
import { AppHeader } from "@/components/nav/app-header";
import { getCurrentProfile } from "@/lib/auth";
import { getDictionary } from "@/i18n/server";
import { TaskForm } from "../task-form";
import { loadTaskFormData } from "../form-data";

export default async function NewTaskPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const profile = await getCurrentProfile();
  if (profile?.active_context === "seller") redirect("/tasks/near");
  const t = await getDictionary();
  const { category } = await searchParams;
  const data = await loadTaskFormData();
  const chosen = data.categories.some((c) => c.id === category) ? category! : "";

  return (
    <div className="pb-24">
      <AppHeader title={t.tasks.newTitle} subtitle={t.tasks.newSub} backHref="/tasks" backLabel={t.tasks.myTitle} />
      <div className="px-5 pt-3 lg:max-w-[560px]">
        <TaskForm
          categories={data.categories}
          subcategories={data.subcategories}
          minDate={data.minDate}
          maxDate={data.maxDate}
          initial={{
            id: null,
            category_id: chosen,
            subcategory_id: "",
            title: "",
            details: "",
            place: null,
            when_type: "flexible",
            when_date: "",
            time_of_day: "any",
            budget: "",
            budget_unit: "job",
          }}
        />
      </div>
    </div>
  );
}
