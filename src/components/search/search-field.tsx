"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { Spinner } from "@/components/ui/spinner";
import { SwapText } from "@/components/home/swap-text";
import { cn } from "@/lib/utils";

const MIN_LETTERS = 2;
const PAUSE = 350;
const EVERY = 3000;

function tidy(raw: string): string {
  return raw.replace(/[\u0000-\u001f\u007f*]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

/**
 * The search field on Home and Services: a real text field with a clear
 * button inside it and a round search button beside it, on the right. It opens `path?q=...`. With `live`
 * (the Services page) the results follow as you type, after a short pause;
 * on Home it searches when you press the button or Enter. While the field
 * is empty and not in use, `hints` rotate inside it as examples.
 */
export function SearchField({
  path,
  initial = "",
  label,
  hints = [],
  live = false,
  clearLabel,
  className,
}: {
  path: string;
  initial?: string;
  label: string;
  hints?: string[];
  live?: boolean;
  clearLabel: string;
  className?: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(initial);
  const [sent, setSent] = useState(tidy(initial));
  const [focused, setFocused] = useState(false);
  const [hint, setHint] = useState(0);
  const [moving, setMoving] = useState(false);
  const [pending, startTransition] = useTransition();

  const go = (raw: string, replace: boolean) => {
    const q = tidy(raw);
    if (q && Array.from(q).length < MIN_LETTERS) return;
    setSent(q);
    const href = q ? `${path}?q=${encodeURIComponent(q)}` : path;
    startTransition(() => (replace ? router.replace(href, { scroll: false }) : router.push(href)));
  };

  // Live: search after a short pause in typing.
  useEffect(() => {
    if (!live) return;
    const q = tidy(text);
    if (q === sent || (q && Array.from(q).length < MIN_LETTERS)) return;
    const id = setTimeout(() => go(text, true), PAUSE);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, live, sent]);

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMoving(!reduce.matches);
    update();
    reduce.addEventListener("change", update);
    return () => reduce.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!moving || focused || text || hints.length < 2) return;
    const timer = setInterval(() => {
      if (!document.hidden) setHint((i) => (i + 1) % hints.length);
    }, EVERY);
    return () => clearInterval(timer);
  }, [moving, focused, text, hints.length]);

  const showHint = !text && hints.length > 0;

  return (
    <form
      role="search"
      action={path}
      onSubmit={(e) => {
        e.preventDefault();
        go(text, live);
        input.current?.blur();
      }}
      className={cn("flex items-center gap-2", className)}
    >
      <div className="relative flex min-h-[54px] min-w-0 flex-1 items-center gap-1 rounded-xl border border-border bg-surface-muted py-1.5 pl-4 pr-1.5 focus-within:border-foreground focus-within:bg-surface focus-within:ring-2 focus-within:ring-ring/30 lg:min-h-[58px]">
      <span className="relative min-w-0 flex-1">
        <input
          ref={input}
          type="search"
          name="q"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={showHint ? "" : label}
          aria-label={label}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={80}
          style={{ outline: "none" }}
          className="w-full bg-transparent py-2 text-sm font-semibold placeholder:font-medium placeholder:text-muted-foreground focus:outline-none lg:text-[15px] [&::-webkit-search-cancel-button]:hidden"
        />
        {showHint ? (
          <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center text-sm text-muted-foreground lg:text-[15px]">
            {moving ? <SwapText text={hints[hint] ?? label} className="w-full" /> : <span className="truncate">{hints[0]}</span>}
          </span>
        ) : null}
      </span>
      {text ? (
        <button
          type="button"
          onClick={() => {
            setText("");
            input.current?.focus();
            if (live && sent) go("", true);
          }}
          aria-label={clearLabel}
          className="flex h-10 w-10 flex-none items-center justify-center rounded-full hover:bg-hover tap active:scale-95"
        >
          <Icon name="cancel" className="text-[19px] text-muted-foreground" />
        </button>
      ) : null}
      </div>
      <button
        type="submit"
        aria-label={label}
        className="flex h-[54px] w-[54px] flex-none items-center justify-center rounded-full bg-brand lg:h-[58px] lg:w-[58px] text-brand-foreground hover:bg-brand-hover tap active:scale-95"
      >
        {pending ? <Spinner /> : <Icon name="search" className="text-[20px]" />}
      </button>
    </form>
  );
}
