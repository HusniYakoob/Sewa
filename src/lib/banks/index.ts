/**
 * Sri Lankan banks with their Central Bank codes (4 digits). The branch lists
 * (3-digit codes) are only read on the server: see ./branches.ts.
 *
 * Source: the "sri-lanka-banks" package (MIT licence, 2025), read as data.
 * Branches open and close, so a seller can always type a branch that is not
 * listed.
 */
import banks from "./banks.json";

export type Bank = { code: string; name: string };

export const BANKS: Bank[] = banks as Bank[];

export function bankByCode(code: string | null | undefined): Bank | undefined {
  return code ? BANKS.find((b) => b.code === code) : undefined;
}

/** The bank whose name matches a typed name, for details saved before the lists. */
export function bankByName(name: string | null | undefined): Bank | undefined {
  const n = (name ?? "").toLowerCase().replace(/\b(plc|ltd|limited|bank|of|the)\b|[^a-z]/g, "");
  if (!n) return undefined;
  return BANKS.find((b) => b.name.toLowerCase().replace(/\b(plc|ltd|limited|bank|of|the)\b|[^a-z]/g, "") === n);
}
