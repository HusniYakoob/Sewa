import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { LOCALES, LOCALE_NAMES } from "@/i18n/dictionaries";
import { getDictionary, getLocale } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { setLanguage } from "./actions";
import { BusyIcon } from "@/components/ui/busy-icon";

export default async function LanguagePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { saved } = await searchParams;
  const [locale, t] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <div>
      <AppHeader
        title={t.language.title}
        subtitle={t.language.intro}
        backHref="/account"
        backLabel={t.nav.account}
      />
      <div className="px-5 pt-4">
        <div className="border-t border-border">
          {LOCALES.map((l) => {
            const current = l === locale;
            return (
              <form key={l} action={setLanguage}>
                <input type="hidden" name="locale" value={l} />
                <button
                  type="submit"
                  lang={l}
                  aria-pressed={current}
                  className="flex min-h-[55px] w-full items-center gap-[11px] border-b border-border py-[11px] text-left transition-colors hover:bg-formula"
                >
                  <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                    <Icon name="language" className="text-[17px]" />
                  </span>
                  <span className="min-w-0 flex-1 text-[15px] font-extrabold">{LOCALE_NAMES[l]}</span>
                  <span
                    aria-hidden
                    className={cn(
                      "flex h-6 w-6 flex-none items-center justify-center rounded-full border",
                      current ? "border-control bg-control text-control-foreground" : "border-border-strong",
                    )}
                  >
                    <BusyIcon>{current ? <Icon name="check" className="text-sm" /> : null}</BusyIcon>
                  </span>
                </button>
              </form>
            );
          })}
        </div>
        {saved ? (
          <p role="status" className="mt-4 flex items-center gap-2 rounded-xl bg-success-bg p-3.5 text-sm text-success">
            <Icon name="check_circle" className="text-base" />
            {t.language.saved}
          </p>
        ) : null}
      </div>
    </div>
  );
}
