import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { LOCALES, LOCALE_NAMES } from "@/i18n/dictionaries";
import { getDictionary, getLocale } from "@/i18n/server";
import { setLanguage } from "./actions";

export default async function LanguagePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { saved } = await searchParams;
  const [locale, t] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <div className="pb-24">
      <AppHeader title={t.language.title} backHref="/account" />
      <div className="px-[22px] pt-2">
        <p className="text-sm text-muted-foreground">{t.language.intro}</p>
        <div className="mt-4 flex flex-col gap-2.5">
          {LOCALES.map((l) => (
            <form key={l} action={setLanguage}>
              <input type="hidden" name="locale" value={l} />
              <button
                type="submit"
                lang={l}
                aria-pressed={l === locale}
                className="flex w-full items-center justify-between rounded-2xl border-[1.5px] border-border bg-surface p-4 text-left text-[15px] font-extrabold aria-pressed:border-brand"
              >
                {LOCALE_NAMES[l]}
                {l === locale ? <Icon name="check_circle" filled className="text-brand-text" /> : null}
              </button>
            </form>
          ))}
        </div>
        {saved ? <p className="mt-4 text-sm text-success">{t.language.saved}</p> : null}
      </div>
    </div>
  );
}
