import type { AuthHero } from "./parts";

/** Decorative illustrations for the sign-in and onboarding steps. */
export const HERO_WELCOME: AuthHero = { src: "/media/auth-welcome.webp", position: "51% 47%", size: "lg" };
export const HERO_SIGN_IN: AuthHero = { src: "/media/auth-sign-in.webp", position: "50% 44%" };
export const HERO_SIGN_UP: AuthHero = { src: "/media/auth-sign-up.webp", position: "50% 48%" };
export const HERO_CODE: AuthHero = { src: "/media/auth-code.webp", position: "49% 46%", size: "sm" };
export const HERO_EMAIL: AuthHero = { src: "/media/auth-email.webp", position: "50% 50%", size: "sm" };
export const HERO_PASSWORD: AuthHero = { src: "/media/auth-password.webp", position: "52% 48%", size: "sm" };
export const HERO_HOME: AuthHero = { src: "/media/auth-provider.webp", position: "52% 43%", size: "sm" };

/** Every auth picture, preloaded quietly in the background from Welcome. */
export const ALL_HEROES = [
  HERO_WELCOME,
  HERO_SIGN_IN,
  HERO_SIGN_UP,
  HERO_CODE,
  HERO_EMAIL,
  HERO_PASSWORD,
  HERO_HOME,
];
