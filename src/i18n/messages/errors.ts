/**
 * The page shown when something breaks. Sinhala and Tamil need checking by
 * native speakers before launch.
 */
const en = {
  title: "Something Went Wrong",
  body: "This page did not load. Sewa has been told and will look into it. Please try again.",
  retry: "Try Again",
  home: "Go to Home",
  code: "Reference: {code}",
};

type Errors = typeof en;

const si: Errors = {
  title: "යමක් වැරදී ඇත",
  body: "මෙම පිටුව පූරණය නොවීය. Sewa ට දන්වා ඇති අතර එය සොයා බලනු ඇත. කරුණාකර නැවත උත්සාහ කරන්න.",
  retry: "නැවත උත්සාහ කරන්න",
  home: "මුල් පිටුවට යන්න",
  code: "යොමුව: {code}",
};

const ta: Errors = {
  title: "ஏதோ தவறு நடந்துவிட்டது",
  body: "இந்தப் பக்கம் ஏற்றப்படவில்லை. Sewa வுக்குத் தெரிவிக்கப்பட்டுள்ளது, அது பார்க்கும். மீண்டும் முயற்சிக்கவும்.",
  retry: "மீண்டும் முயற்சிக்கவும்",
  home: "முகப்புக்குச் செல்லவும்",
  code: "குறிப்பு: {code}",
};

export const errors = { en, si, ta };
