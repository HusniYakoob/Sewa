import * as React from "react";
import { cn } from "@/lib/utils";
import { SEWA_ICONS } from "./sewa-icons";
import { EXTRA_ICONS } from "./extra-icons";

/**
 * Icon. Screens pass Material Symbol style names ("search", "verified",
 * "arrow_back"); each is drawn as an inline Sewa line icon (Design V2 set
 * plus extra-icons.ts). No icon font is loaded, which keeps pages light.
 *
 * Size follows font-size (default 1.25rem), so text-size classes keep working:
 * <Icon name="search" className="text-2xl" />.
 */
const MATERIAL_TO_SEWA: Record<string, string> = {
  home: "home",
  search: "search",
  grid_view: "grid",
  category: "grid",
  event: "calendar",
  event_available: "calendar",
  event_busy: "calendar",
  calendar_month: "calendar",
  calendar_today: "calendar",
  chat: "chat",
  chat_bubble: "chat",
  forum: "chat",
  sms: "chat",
  person: "user",
  account_circle: "user",
  favorite: "heart",
  notifications: "bell",
  notifications_active: "bell",
  settings: "settings",
  lock: "lock",
  lock_open: "lock",
  lock_reset: "lock",
  password: "lock",
  key: "lock",
  star: "star",
  verified: "shield",
  verified_user: "shield",
  shield: "shield",
  location_on: "pin",
  pin_drop: "pin",
  location: "pin",
  check: "check",
  check_circle: "check",
  task_alt: "check",
  done: "check",
  close: "close",
  arrow_back: "back",
  // Buttons never point with an arrow: forward is always the chevron.
  arrow_forward: "chevronRight",
  east: "chevronRight",
  chevron_right: "chevronRight",
  chevron_left: "chevronLeft",
  expand_more: "down",
  add: "plus",
  account_balance: "bank",
  account_balance_wallet: "bank",
  credit_card: "card",
  payments: "card",
  add_card: "card",
  receipt_long: "book",
  schedule: "clock",
  hourglass_top: "clock",
  hourglass_empty: "clock",
  delete_forever: "delete",
  edit_note: "edit",
  picture_as_pdf: "description",
  publish: "send",
  search_off: "search",
  timer: "clock",
  history: "clock",
  schedule_send: "clock",
  photo_camera: "camera",
  call: "handset",
  phone: "handset",
  contact_phone: "handset",
  smartphone: "phone",
  phone_iphone: "phone",
  mail: "mail",
  email: "mail",
  mark_email_read: "mail",
  visibility: "eye",
  visibility_off: "eyeOff",
  help: "help",
  support_agent: "help",
  flag: "flag",
  report: "flag",
  share: "share",
  ios_share: "share",
  download: "download",
  info: "info",
  warning: "alert",
  error: "alert",
  gpp_bad: "alert",
  block: "alert",
  space_dashboard: "dashboard",
  dashboard: "dashboard",
  work: "briefcase",
  handyman: "briefcase",
  home_repair_service: "briefcase",
  cleaning_services: "briefcase",
  storefront: "building",
  apartment: "building",
  bolt: "bolt",
  layers: "layers",
  dark_mode: "moon",
  light_mode: "sun",
  contrast: "monitor",
  language: "world",
  translate: "world",
  tune: "slider",

  bar_chart: "bars",
  pie_chart: "pie",
  autorenew: "arrows",
  swap_horiz: "arrows",
  login: "login",
  logout: "logout",
  menu_book: "book",
  campaign: "spark",
  workspace_premium: "medal",
  auto_awesome: "spark",
};

export interface IconProps extends React.HTMLAttributes<HTMLSpanElement> {
  name: string;
  filled?: boolean;
  /** Decorative by default; set a label to expose it to screen readers. */
  label?: string;
}

export function Icon({ name, filled, label, className, style, ...props }: IconProps) {
  const a11y = label
    ? ({ role: "img", "aria-label": label } as const)
    : ({ "aria-hidden": true } as const);
  const key = MATERIAL_TO_SEWA[name] ?? name;
  // Every icon is an inline SVG (no icon font to download); an unknown name
  // draws a small neutral dot rather than nothing.
  const svg = SEWA_ICONS[key] ?? EXTRA_ICONS[key] ?? EXTRA_ICONS.dot;
  const fillShape = filled && (name === "favorite" || name === "star");
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center text-xl leading-none", className)}
      style={style}
      {...a11y}
      {...props}
    >
      <svg
        viewBox="0 0 24 24"
        width="1em"
        height="1em"
        fill={fillShape ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </span>
  );
}
