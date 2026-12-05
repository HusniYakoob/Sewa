/**
 * Words used across the app in English, Sinhala and Tamil.
 *
 * This is the start of the translation: navigation, booking statuses, the
 * language screen and maintenance. The remaining screens move here during the
 * redesign, so each screen is translated once in its final wording.
 * Sinhala and Tamil should be checked by a native speaker before launch.
 */
export const LOCALES = ["en", "si", "ta"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "sewa-lang";

export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  si: "සිංහල",
  ta: "தமிழ்",
};

const en = {
  nav: {
    home: "Home",
    services: "Services",
    bookings: "Bookings",
    chat: "Chat",
    account: "Account",
    dashboard: "Dashboard",
    myAds: "My Ads",
    jobs: "Jobs",
    wallet: "Wallet",
  },
  language: {
    title: "Language",
    intro: "Choose the language for Sewa on this device.",
    saved: "Language saved.",
  },
  status: {
    pending: "Waiting for the Provider",
    accepted: "Confirmed",
    declined: "Declined",
    arrived: "Provider Arrived",
    in_progress: "In Progress",
    completed: "Completed",
    cancelled: "Cancelled",
    disputed: "Under Review",
  },
  maintenance: {
    title: "Sewa Is Being Updated",
    body: "Please try again shortly. Your bookings and payments are safe.",
  },
};

export type Dictionary = typeof en;

const si: Dictionary = {
  nav: {
    home: "මුල් පිටුව",
    services: "සේවා",
    bookings: "වෙන්කිරීම්",
    chat: "කතාබහ",
    account: "ගිණුම",
    dashboard: "සාරාංශය",
    myAds: "මගේ දැන්වීම්",
    jobs: "කාර්යයන්",
    wallet: "පසුම්බිය",
  },
  language: {
    title: "භාෂාව",
    intro: "මෙම උපාංගයේ Sewa සඳහා භාෂාව තෝරන්න.",
    saved: "භාෂාව සුරැකිණි.",
  },
  status: {
    pending: "සේවා සපයන්නාගේ පිළිතුර බලාපොරොත්තුවෙන්",
    accepted: "තහවුරු කළා",
    declined: "ප්‍රතික්ෂේප කළා",
    arrived: "සේවා සපයන්නා පැමිණියා",
    in_progress: "සිදු වෙමින් පවතී",
    completed: "අවසන්",
    cancelled: "අවලංගු කළා",
    disputed: "සමාලෝචනය කෙරේ",
  },
  maintenance: {
    title: "Sewa යාවත්කාලීන කරමින් පවතී",
    body: "කරුණාකර ටික වේලාවකින් නැවත උත්සාහ කරන්න. ඔබේ වෙන්කිරීම් සහ ගෙවීම් ආරක්ෂිතයි.",
  },
};

const ta: Dictionary = {
  nav: {
    home: "முகப்பு",
    services: "சேவைகள்",
    bookings: "முன்பதிவுகள்",
    chat: "அரட்டை",
    account: "கணக்கு",
    dashboard: "சுருக்கம்",
    myAds: "எனது விளம்பரங்கள்",
    jobs: "வேலைகள்",
    wallet: "பணப்பை",
  },
  language: {
    title: "மொழி",
    intro: "இந்தச் சாதனத்தில் Sewa-க்கான மொழியைத் தேர்ந்தெடுக்கவும்.",
    saved: "மொழி சேமிக்கப்பட்டது.",
  },
  status: {
    pending: "சேவை வழங்குநரின் பதிலுக்காகக் காத்திருக்கிறது",
    accepted: "உறுதிசெய்யப்பட்டது",
    declined: "நிராகரிக்கப்பட்டது",
    arrived: "சேவை வழங்குநர் வந்துவிட்டார்",
    in_progress: "நடைபெறுகிறது",
    completed: "முடிந்தது",
    cancelled: "ரத்துசெய்யப்பட்டது",
    disputed: "பரிசீலனையில் உள்ளது",
  },
  maintenance: {
    title: "Sewa புதுப்பிக்கப்படுகிறது",
    body: "சிறிது நேரத்தில் மீண்டும் முயற்சிக்கவும். உங்கள் முன்பதிவுகளும் கட்டணங்களும் பாதுகாப்பாக உள்ளன.",
  },
};

export const DICTIONARIES: Record<Locale, Dictionary> = { en, si, ta };

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}
