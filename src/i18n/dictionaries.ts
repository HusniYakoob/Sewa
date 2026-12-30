/**
 * Every fixed word in the app, in English, Sinhala and Tamil.
 * Words people type themselves (ads, reviews, chat, names) are never changed.
 * The admin console stays in English.
 *
 * Words live in src/i18n/messages/, one file per screen group. Each file has
 * an `en` object and `si` and `ta` objects of the same shape (TypeScript
 * fails the build if a key is missing). Placeholders like {name} are filled
 * with fill() from ./format. Sinhala and Tamil need checking by native
 * speakers before launch.
 */
import { core } from "./messages/core";
import { auth } from "./messages/auth";
import { browse } from "./messages/browse";
import { booking } from "./messages/booking";
import { seller } from "./messages/seller";
import { account } from "./messages/account";
import { notify } from "./messages/notify";
import { ask } from "./messages/ask";
import { tasks } from "./messages/tasks";
import { profile } from "./messages/profile";
import { support } from "./messages/support";
import { ratings } from "./messages/ratings";
import { credit } from "./messages/credit";
import { setup } from "./messages/setup";
import { privacyRequests } from "./messages/privacy";
import { errors } from "./messages/errors";
import { visits } from "./messages/visits";
import { phoneApp } from "./messages/phone-app";

export const LOCALES = ["en", "si", "ta"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "sewa-lang";

export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  si: "සිංහල",
  ta: "தமிழ்",
};

function build(l: Locale) {
  return {
    ...core[l],
    auth: auth[l],
    browse: browse[l],
    booking: booking[l],
    seller: seller[l],
    account: account[l],
    notify: notify[l],
    ask: ask[l],
    tasks: tasks[l],
    sp: profile[l],
    support: support[l],
    ratings: ratings[l],
    credit: credit[l],
    setup: setup[l],
    privacyRequests: privacyRequests[l],
    errors: errors[l],
    visits: visits[l],
    phoneApp: phoneApp[l],
  };
}

export type Dictionary = ReturnType<typeof build>;

export const DICTIONARIES: Record<Locale, Dictionary> = {
  en: build("en"),
  si: build("si"),
  ta: build("ta"),
};

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}
