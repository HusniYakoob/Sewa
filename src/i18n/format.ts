import type { Locale } from "./dictionaries";

/** Fill placeholders: fill("Hello {name}", { name: "Amal" }) gives "Hello Amal". */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** The locale tag for dates and times: Sinhala and Tamil month and day names. */
export function dateTag(locale: Locale): string {
  return locale === "si" ? "si-LK" : locale === "ta" ? "ta-LK" : "en-LK";
}
