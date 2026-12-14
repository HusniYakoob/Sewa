"use client";

import { StateArtwork } from "@/components/ui/state-artwork";
import { useEffect, useId, useOptimistic, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { chooseLanguage } from "@/i18n/actions";
import { LOCALES, LOCALE_NAMES, type Locale } from "@/i18n/dictionaries";
import { useLocale, useT } from "@/i18n/client";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";

const CLOSE_MS = 220;

/** Stops the page behind the menu from scrolling; returns the undo. */
function lockScroll(): () => void {
  const body = document.body;
  const before = body.style.overflow;
  body.style.overflow = "hidden";
  return () => {
    body.style.overflow = before;
  };
}

/**
 * A round language button for the screens where people start (Welcome and
 * the first setup step). It opens a bottom menu with English, Sinhala and
 * Tamil, each written in its own script; picking one changes the page at
 * once and closes the menu. Settings, Language has the same choice.
 */
export function LanguageSwitch({ className }: { className?: string }) {
  const t = useT();
  const router = useRouter();
  const locale = useLocale();
  const [shown, setShown] = useOptimistic<Locale>(locale);
  const [switching, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();

  function close() {
    const done = () => {
      setOpen(false);
      setClosing(false);
      button.current?.focus();
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) done();
    else {
      setClosing(true);
      setTimeout(done, CLOSE_MS);
    }
  }

  function pick(l: Locale) {
    if (l !== shown) {
      start(async () => {
        setShown(l);
        await chooseLanguage(l);
        router.refresh();
      });
    }
    close();
  }

  // Escape closes, the page behind does not scroll, and the chosen language
  // has the focus.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    const unlock = lockScroll();
    panel.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      unlock();
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.language.change}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          "inline-flex h-11 w-11 items-center justify-center rounded-full bg-background text-foreground shadow-md tap hover:bg-surface-muted active:scale-95",
          className,
        )}
      >
        {switching ? <Spinner /> : <Icon name="language" className="text-[20px]" />}
      </button>

      {open
        ? createPortal(
            <>
              <div
                aria-hidden
                onClick={close}
                className={cn("fixed inset-0 z-[60] bg-black/45", closing ? "fade-out" : "backdrop-in")}
              />
              <div
                ref={panel}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className={cn(
                  "fixed inset-x-0 bottom-0 z-[61] mx-auto w-full max-w-md rounded-t-2xl border-t border-border bg-surface pb-[calc(env(safe-area-inset-bottom)+16px)] shadow-float sm:border-x",
                  closing ? "sheet-out" : "sheet-in",
                )}
              >
                <span aria-hidden className="mx-auto mt-2 block h-1 w-10 rounded-full bg-border-strong" />
                <div className="flex items-start gap-3 px-5 pb-2 pt-3">
                  <StateArtwork name="language" size={40} />
                  <div className="min-w-0 flex-1">
                    <h2 id={titleId} className="text-[20px]">
                      {t.language.title}
                    </h2>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">{t.language.intro}</p>
                  </div>
                  <button
                    type="button"
                    onClick={close}
                    aria-label={t.language.close}
                    className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-surface-muted tap hover:bg-hover active:scale-95"
                  >
                    <Icon name="close" className="text-[18px]" />
                  </button>
                </div>
                <fieldset className="px-5">
                  <legend className="sr-only">{t.language.title}</legend>
                  {LOCALES.map((l) => {
                    const on = l === shown;
                    return (
                      <label
                        key={l}
                        lang={l}
                        className="flex min-h-[56px] cursor-pointer items-center gap-3 border-b border-border last:border-b-0 has-[input:focus-visible]:bg-surface-muted"
                      >
                        <input
                          type="radio"
                          name="sewa-language"
                          value={l}
                          checked={on}
                          onChange={() => pick(l)}
                          onClick={() => on && close()}
                          className="sr-only"
                        />
                        <span className="min-w-0 flex-1 text-[15px] font-extrabold">{LOCALE_NAMES[l]}</span>
                        <span
                          aria-hidden
                          className={cn(
                            "flex h-6 w-6 flex-none items-center justify-center rounded-full border-2 transition-colors duration-200",
                            on ? "border-foreground bg-foreground text-background" : "border-border-strong",
                          )}
                        >
                          {on ? <Icon name="check" className="text-[14px]" /> : null}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              </div>
            </>,
            document.body,
          )
        : null}
    </>
  );
}
