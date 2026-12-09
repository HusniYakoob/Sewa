import "server-only";
import type { Dictionary, Locale } from "@/i18n/dictionaries";
import { fill, formatTime } from "@/i18n/format";

/** What the booking functions in the database return. */
export interface RpcResult {
  ok?: boolean;
  error?: string;
  from?: string;
  [key: string]: unknown;
}

/**
 * The words for an error code from a booking function in the database, in the
 * reader's language. Unknown codes fall back to the general error.
 */
export function bookingRpcError(
  code: string,
  t: Dictionary,
  locale: Locale,
  res: RpcResult = {},
  context: "noShow" | "absent" | "other" = "other",
): string {
  const e = t.booking.errors;
  const time = typeof res.from === "string" ? formatTime(res.from, locale) : "";
  switch (code) {
    case "not_found":
      return e.notFound;
    case "not_yours":
      return e.notYours;
    case "cannot_cancel":
      return e.cannotCancel;
    case "use_decline":
      return e.useDecline;
    case "already_reported":
      return e.lateAlready;
    case "not_accepted":
      return e.lateOnlyConfirmed;
    case "bad_minutes":
      return t.common.genericError;
    case "not_now":
      return context === "noShow" ? e.noShowNotNow : context === "absent" ? e.absentNotArrived : e.lateNotNow;
    case "too_early":
      if (context === "absent") return fill(e.absentFrom, { time });
      return fill(e.noShowFrom, { time });
    case "not_arrived":
      return e.absentNotArrived;
    case "no_proposal":
      return e.noProposal;
    case "too_late":
      return e.proposalTooSoon;
    case "not_started":
      return e.notStarted;
    case "not_paid":
      return e.paymentNotFound;
    case "charge_open":
      return e.chargeOpen;
    case "charge_closed":
      return e.chargeClosed;
    case "not_hourly":
      return e.notHourly;
    case "bad_hours":
      return e.badHours;
    case "too_many_hours":
      return e.tooManyHours;
    case "title_needed":
      return e.titleNeeded;
    case "bad_amount":
      return e.badAmount;
    case "too_many_extras":
      return e.tooManyExtras;
    default:
      return t.common.genericError;
  }
}
