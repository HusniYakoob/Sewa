import { SOCIAL_ACCOUNTS } from "@/lib/social";

/** Each channel: its address (empty shows the icon as Coming Soon) and mark. */
const SOCIALS: { name: string; url: string; path: string; shift?: string }[] = [
  {
    name: "Instagram",
    url: SOCIAL_ACCOUNTS.instagram,
    path: "M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm5 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5.5-3a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z",
  },
  {
    name: "Facebook",
    url: SOCIAL_ACCOUNTS.facebook,
    shift: "translate(-0.75 -0.45)",
    path: "M14.2 22v-8.7h2.9l.4-3.4h-3.3V7.7c0-1 .3-1.7 1.7-1.7h1.8V3a24 24 0 0 0-2.6-.1c-2.6 0-4.4 1.6-4.4 4.5v2.5H8v3.4h2.7V22h3.5Z",
  },
  {
    name: "TikTok",
    url: SOCIAL_ACCOUNTS.tiktok,
    shift: "translate(-0.85 0)",
    path: "M16.6 2c.3 2.5 1.7 4 4.1 4.2v3.1a8 8 0 0 1-4.1-1.2v7.7a6.2 6.2 0 1 1-5.4-6.1v3.2a3.1 3.1 0 1 0 2.2 3V2h3.2Z",
  },
  {
    name: "YouTube",
    url: SOCIAL_ACCOUNTS.youtube,
    path: "M22 7.1a3 3 0 0 0-2.1-2.2C18 4.4 12 4.4 12 4.4s-6 0-7.9.5A3 3 0 0 0 2 7.1a32 32 0 0 0 0 9.8 3 3 0 0 0 2.1 2.2c1.9.5 7.9.5 7.9.5s6 0 7.9-.5a3 3 0 0 0 2.1-2.2 32 32 0 0 0 0-9.8ZM10 15.6V8.4l6.2 3.6-6.2 3.6Z",
  },
  {
    name: "LinkedIn",
    url: SOCIAL_ACCOUNTS.linkedin,
    path: "M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13Zm1.78 13.02H3.56V9h3.56v11.45Z",
  },
];

const CIRCLE =
  "flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-brand bg-brand-tint text-brand-tint-foreground";

/**
 * Round social icons in the brand green: a lime ring on a light green fill,
 * the mark in the deep green (lime in dark mode). Each mark is nudged so it
 * sits in the optical middle of its circle.
 */
export function Socials({ className }: { className?: string }) {
  return (
    <ul className={className ?? "flex flex-wrap gap-2"} aria-label="Sewa on social media">
      {SOCIALS.map((s) => {
        const icon = (
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" className="block" aria-hidden>
            <path d={s.path} transform={s.shift} />
          </svg>
        );
        return (
          <li key={s.name} className="flex">
            {s.url ? (
              <a href={s.url} target="_blank" rel="noopener noreferrer" aria-label={s.name} className={`${CIRCLE} tap hover:bg-brand-tint-hover`}>
                {icon}
              </a>
            ) : (
              <span title={`${s.name}: Coming Soon`} aria-label={`${s.name}: Coming Soon`} className={CIRCLE}>
                {icon}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
