/**
 * Shared by the ad wizard (browser) and its server actions: limits, the
 * "Other" choice and the shape of an area the seller picked.
 */

/** The subcategory value for "Other" (the seller types the type of service). */
export const OTHER = "other";

/** Most areas one ad can cover (towns and whole districts together). */
export const MAX_AREAS = 10;

/** Shortest description an ad can be sent for review with. */
export const MIN_DESCRIPTION = 30;

/** Longest description. */
export const MAX_DESCRIPTION = 5000;

/** A photo narrower than this (in pixels, before it is shrunk) is marked Small. */
export const SMALL_PHOTO_WIDTH = 800;

/** The wizard step a problem belongs to. */
export type AdStep = "basics" | "areas" | "pricing";

/** An area chosen in the wizard: a place from the places list, or a whole district. */
export type AdArea = { kind: "place"; id: string } | { kind: "district"; name: string };

/** A district in the three languages, for the areas step. */
export type DistrictOption = { name: string; nameSi?: string; nameTa?: string };
