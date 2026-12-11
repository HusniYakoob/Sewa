"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { countResults } from "@/app/(app)/browse/actions";
import {
  filtersToQuery,
  withoutFilters,
  type BrowseFilters,
  type Catalog,
} from "@/app/(app)/browse/filters";
import { FilterFields, amount } from "./filter-fields";
import { Sheet } from "./sheet";

/**
 * Filters on phones and tablets: a bottom sheet holding a draft of the
 * filters. Its button counts the matching ads as the draft changes ("Show
 * 12 Results") and applies them; Reset turns every filter off.
 */
export function FilterSheet({
  open,
  onClose,
  applied,
  appliedCount,
  catalog,
  placeName,
  nearOk,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  applied: BrowseFilters;
  appliedCount: number;
  catalog: Catalog;
  placeName: string | null;
  nearOk: boolean;
  onApply: (next: BrowseFilters) => void;
}) {
  const tf = useT().browse.filters;
  const [draft, setDraft] = useState(applied);
  const [wasOpen, setWasOpen] = useState(open);
  // Each time the sheet opens it starts from the filters in use.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(applied);
  }

  const draftKey = filtersToQuery({ ...draft, page: 1 });
  const appliedKey = filtersToQuery({ ...applied, page: 1 });
  const [counted, setCounted] = useState<{ key: string; count: number | null } | null>(null);
  const count = draftKey === appliedKey ? appliedCount : counted?.key === draftKey ? counted.count : undefined;

  // Count the matches for the draft after a short pause.
  useEffect(() => {
    if (!open || draftKey === appliedKey) return;
    let stale = false;
    const id = setTimeout(async () => {
      const n = await countResults(draftKey).catch(() => null);
      if (!stale) setCounted({ key: draftKey, count: n });
    }, 250);
    return () => {
      stale = true;
      clearTimeout(id);
    };
  }, [open, draftKey, appliedKey]);

  // While counting, the last number stays (dimmed) so the button does not jump.
  const waiting = count === undefined;
  const shown = waiting ? (counted ? counted.count : appliedCount) : count;
  const label =
    shown === null
      ? tf.showResults
      : shown === 0
        ? tf.showNone
        : shown === 1
          ? tf.showOne
          : fill(tf.showMany, { count: amount(shown) });

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tf.filters}
      artwork="filters"
      closeLabel={tf.close}
      footer={
        <div className="flex gap-3">
          <Button
            type="button"
            variant="secondary"
            block
            className="w-auto flex-none px-5"
            onClick={() => setDraft(withoutFilters(draft))}
          >
            {tf.reset}
          </Button>
          <Button
            type="button"
            block
            className={waiting ? "flex-1 opacity-80" : "flex-1"}
            disabled={!waiting && count === 0}
            aria-busy={waiting}
            onClick={() => onApply({ ...draft, page: 1 })}
          >
            {label}
          </Button>
        </div>
      }
    >
      <FilterFields
        value={draft}
        onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
        catalog={catalog}
        placeName={placeName}
        nearOk={nearOk}
        idPrefix="sheet"
      />
    </Sheet>
  );
}
