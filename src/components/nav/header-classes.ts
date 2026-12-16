/** Shared by the app header and the admin page titles (usable on the server and in the browser). */

/** The round back button of every inner page (also used by pages with a header of their own). */
export const backButtonClass =
  "inline-flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface-muted tap hover:bg-hover active:scale-95";

/** The page title beside the back button: bold, one line, cut with an ellipsis when long. */
export const headerTitleClass =
  "min-w-0 truncate py-0.5 text-[21px] leading-tight sm:text-[22px] lg:text-[34px]";

/**
 * The title and its subtitle, stacked in one box beside the back button (as
 * in Crossed): at least the button's height, centred against it, so a title
 * alone lines up with the button and a subtitle sits right under the title.
 */
export const headerTextClass = "flex min-h-11 min-w-0 flex-1 flex-col justify-center";

/** The muted line under a page title, in the same box. */
export const headerSubClass = "mt-0.5 text-[13px] leading-snug text-muted-foreground lg:mt-1 lg:max-w-[640px] lg:text-[15px]";
