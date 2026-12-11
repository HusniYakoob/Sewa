import type { AuthHero } from "./parts";

/** Decorative illustrations for the sign-in and onboarding steps. */
export const HERO_WELCOME: AuthHero = {
  src: "/media/auth-welcome.webp",
  desktopSrc: "/media/auth-welcome-desktop.webp",
  size: "lg",
};
export const HERO_SIGN_IN: AuthHero = { src: "/media/auth-sign-in.webp" };
export const HERO_SIGN_UP: AuthHero = { src: "/media/auth-sign-up.webp" };
export const HERO_CODE: AuthHero = { src: "/media/auth-code.webp", size: "sm" };
export const HERO_EMAIL: AuthHero = { src: "/media/auth-email.webp", size: "sm" };
export const HERO_PASSWORD: AuthHero = { src: "/media/auth-password.webp", size: "sm" };
export const HERO_HOME: AuthHero = { src: "/media/auth-provider.webp", size: "sm" };

/** Upcoming auth pictures, preloaded quietly in the background from Welcome. */
export const ALL_HEROES = [
  HERO_SIGN_IN,
  HERO_SIGN_UP,
  HERO_CODE,
  HERO_EMAIL,
  HERO_PASSWORD,
  HERO_HOME,
];
