"use client";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { useBrowse } from "./browse-shell";

/** "Show More": the next 60 results under the ones already shown (the page stays where it is). */
export function ShowMoreButton() {
  const tb = useT().browse.browse;
  const { filters, update, pending } = useBrowse();
  return (
    <div className="mt-6 flex justify-center lg:mt-8">
      <Button
        type="button"
        variant="secondary"
        disabled={pending}
        onClick={() => update({ page: filters.page + 1 }, { keepScroll: true })}
        className="min-w-[180px]"
      >
        {tb.showMore}
      </Button>
    </div>
  );
}

/** "Clear Filters" in the empty state: the search words and every filter off. */
export function ClearFiltersButton() {
  const tb = useT().browse.browse;
  const { clearAll } = useBrowse();
  return (
    <Button type="button" variant="secondary" onClick={clearAll}>
      {tb.emptyFiltersAction}
    </Button>
  );
}
