/**
 * Console roles (migration 0044). Each console page and action names its
 * area; a person may use an area when one of their roles is listed for it.
 * Owners may use everything. Shared by the server guard and the menu.
 */
export const STAFF_ROLES = ["owner", "support", "money", "trust"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const ROLE_INFO: Record<StaffRole, { label: string; about: string }> = {
  owner: { label: "Owner", about: "Everything, including the team, settings, places, categories, privacy and the audit log." },
  support: { label: "Support", about: "Support inbox and SOS, problem reports, chats, bookings and people." },
  money: { label: "Money", about: "Money, refunds, payouts, chargebacks, invites, plans and boosts." },
  trust: { label: "Trust and Safety", about: "Ads, tasks, ID checks, companies, blocked words, fraud flags, bans and suspensions." },
};

const AREAS = {
  home: ["support", "money", "trust"],
  health: ["support", "money", "trust"],
  bookings: ["support", "money"],
  chats: ["support", "trust"],
  support: ["support"],
  reports: ["support", "trust"],
  disputes: ["support", "money"],
  refunds: ["money"],
  chargebacks: ["money"],
  payouts: ["money"],
  money: ["money"],
  invites: ["money"],
  plans: ["money"],
  people: ["support", "money", "trust"],
  enforce: ["trust"],
  ads: ["trust"],
  tasks: ["trust"],
  nic: ["trust"],
  companies: ["trust"],
  words: ["trust"],
  flags: ["trust", "money"],
  privacy: [],
  setup: [],
} satisfies Record<string, StaffRole[]>;

export type ConsoleArea = keyof typeof AREAS;

export function canUse(roles: readonly string[], area: ConsoleArea): boolean {
  if (roles.includes("owner")) return true;
  return (AREAS[area] as readonly string[]).some((r) => roles.includes(r));
}

/** Which area a console address belongs to, for the menu. */
export function areaOf(href: string): ConsoleArea {
  const part = href.replace(/^\/admin\/?/, "").split("/")[0] ?? "";
  const map: Record<string, ConsoleArea> = {
    "": "home",
    health: "health",
    bookings: "bookings",
    chats: "chats",
    support: "support",
    reports: "reports",
    refunds: "disputes",
    chargebacks: "chargebacks",
    payouts: "payouts",
    money: "money",
    statement: "money",
    boosts: "plans",
    invites: "invites",
    users: "people",
    sellers: "people",
    ads: "ads",
    tasks: "tasks",
    nic: "nic",
    companies: "companies",
    words: "words",
    flags: "flags",
    privacy: "privacy",
  };
  return map[part] ?? "setup";
}
