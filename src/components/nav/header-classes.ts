/** Shared by the app header and the admin page titles (usable on the server and in the browser). */

/** The round back button of every inner page (also used by pages with a header of their own). */
export const backButtonClass =
  "inline-flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface-muted tap hover:bg-hover active:scale-95";

/** The page title beside the back button: bold, one line, cut with an ellipsis when long. */
export const headerTitleClass =
  "min-w-0 flex-1 truncate py-1 text-[21px] leading-tight sm:text-[22px] lg:text-[34px]";
