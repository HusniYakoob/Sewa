import type { AuthHero } from "./parts";

/** Pictures across the top of the auth screens (Design V2 illustrations). */
export const HERO_WEEKEND: AuthHero = { src: "/media/hero-weekend.webp", position: "66% 40%", size: "lg" };
export const HERO_CLEANING: AuthHero = { src: "/media/auth-cleaning.webp", position: "40% 30%" };
export const HERO_PAINTING: AuthHero = { src: "/media/auth-painting.webp", position: "60% 35%" };
export const HERO_COOLING: AuthHero = { src: "/media/auth-cooling.webp", position: "center 30%", size: "sm" };
export const HERO_ELECTRICAL: AuthHero = { src: "/media/auth-electrical.webp", position: "55% 30%", size: "sm" };
export const HERO_HOME: AuthHero = { src: "/media/guest.webp", position: "center 35%", size: "sm" };

/** Every auth picture, loaded quietly in the background from Splash and Welcome. */
export const ALL_HEROES = [HERO_WEEKEND, HERO_CLEANING, HERO_PAINTING, HERO_COOLING, HERO_ELECTRICAL, HERO_HOME];
