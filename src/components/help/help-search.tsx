"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { FIELD_CLASS } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { SUPPORT_EMAIL as SUPPORT, type Faq } from "@/lib/help-faqs";

export type HelpSearchLabels = {
  searchLabel: string;
  searchPlaceholder: string;
  clear: string;
  oneResult: string;
  results: string;
  noMatch: string;
  noMatchBody: string;
  clearSearch: string;
  emailSupport: string;
};


/**
 * Matches are marked in the answer and the question, so you can see why an
 * answer came up. The search term is escaped before it becomes a pattern.
 */
function mark(text: string, term: string): React.ReactNode {
  const t = term.trim();
  if (!t) return text;
  const parts = text.split(new RegExp(`(${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig"));
  return parts.map((p, i) =>
    p.toLowerCase() === t.toLowerCase() ? (
      <mark key={i} className="rounded-[3px] bg-brand px-0.5 text-brand-foreground">
        {p}
      </mark>
    ) : (
      p
    ),
  );
}

/**
 * The Help questions with a search box above them. One answer is open at a
 * time. Questions and answers are both searched, because people search for a
 * word in the answer ("refund", "PIN") as often as in the question.
 */
export function HelpSearch({ faqs, labels }: { faqs: Faq[]; labels: HelpSearchLabels }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const id = useId();
  const q = query.trim().toLowerCase();
  const results = q ? faqs.filter((f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)) : faqs;

  function clear() {
    setQuery("");
    setOpen(null);
  }

  return (
    <div>
      <div className="relative">
        <label htmlFor={id} className="sr-only">
          {labels.searchLabel}
        </label>
        <input
          id={id}
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(null);
          }}
          placeholder={labels.searchPlaceholder}
          autoComplete="off"
          enterKeyHint="search"
          className={cn("min-h-[52px] pr-12 [&::-webkit-search-cancel-button]:hidden", FIELD_CLASS)}
        />
        {query ? (
          <button
            type="button"
            onClick={clear}
            aria-label={labels.clear}
            className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground tap hover:bg-hover hover:text-foreground"
          >
            <Icon name="close" className="text-[18px]" />
          </button>
        ) : null}
      </div>

      {/* A count only while searching; silence while browsing. */}
      {q ? (
        <p className="ml-1 mt-2.5 text-xs font-semibold text-muted-foreground" role="status" aria-live="polite">
          {results.length === 1 ? labels.oneResult : results.length > 1 ? labels.results.replace("{count}", String(results.length)) : ""}
        </p>
      ) : null}

      {results.length === 0 ? (
        <EmptyState
          icon="search_off"
          title={labels.noMatch.replace("{q}", query.trim())}
          description={labels.noMatchBody}
          action={
            <div className="flex w-full flex-col items-center gap-2">
              <a href={`mailto:${SUPPORT}`} className={buttonVariants({ size: "sm" })}>
                <Icon name="mail" />
                {labels.emailSupport}
              </a>
              <button
                type="button"
                onClick={clear}
                className="min-h-11 px-3 text-[13px] font-extrabold text-muted-foreground hover:text-foreground"
              >
                {labels.clearSearch}
              </button>
            </div>
          }
        />
      ) : (
        <ul className="mt-3 flex flex-col gap-2.5">
          {results.map((f, i) => {
            const isOpen = open === i;
            return (
              <li key={f.q} className="overflow-hidden rounded-xl border border-border bg-surface">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`${id}-a${i}`}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex min-h-[54px] w-full items-center gap-3 px-3.5 py-3 text-left tap hover:bg-formula"
                >
                  <span className="min-w-0 flex-1 text-[14px] font-extrabold leading-snug">{mark(f.q, query)}</span>
                  <Icon
                    name="expand_more"
                    className={cn(
                      "flex-none text-lg text-muted-foreground transition-transform motion-reduce:transition-none",
                      isOpen && "rotate-180",
                    )}
                  />
                </button>
                <div
                  id={`${id}-a${i}`}
                  hidden={!isOpen}
                  className="border-t border-border px-3.5 pb-4 pt-3 text-[14px] leading-relaxed text-muted-foreground"
                >
                  {mark(f.a, query)}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
