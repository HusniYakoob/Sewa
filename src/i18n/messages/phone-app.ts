/**
 * The phone apps' update prompt (docs/PHONE_APPS.md). Sinhala and Tamil
 * need checking by native speakers before launch.
 */
const en = {
  newTitle: "A New Version of Sewa Is Ready",
  newBody: "Update for the latest fixes and improvements. It takes a minute.",
  requiredTitle: "Please Update Sewa",
  requiredBody: "This version of the app is no longer supported. Update to keep booking and getting your messages.",
  update: "Update",
  later: "Later",
  noLink: "Open the App Store and update Sewa.",
  version: "Your version {installed}. Newest {latest}.",
};

const si: typeof en = {
  newTitle: "Sewa හි නව අනුවාදයක් සූදානම්",
  newBody: "නවතම නිවැරදි කිරීම් සහ වැඩිදියුණු කිරීම් සඳහා යාවත්කාලීන කරන්න. එයට මිනිත්තුවක් ගතවේ.",
  requiredTitle: "කරුණාකර Sewa යාවත්කාලීන කරන්න",
  requiredBody: "මෙම ඇප් අනුවාදයට තවදුරටත් සහාය නොදක්වයි. වෙන්කිරීම් කිරීමට සහ ඔබේ පණිවිඩ ලබා ගැනීමට යාවත්කාලීන කරන්න.",
  update: "යාවත්කාලීන කරන්න",
  later: "පසුව",
  noLink: "App Store විවෘත කර Sewa යාවත්කාලීන කරන්න.",
  version: "ඔබේ අනුවාදය {installed}. නවතම {latest}.",
};

const ta: typeof en = {
  newTitle: "Sewa இன் புதிய பதிப்பு தயார்",
  newBody: "சமீபத்திய திருத்தங்கள் மற்றும் மேம்பாடுகளுக்குப் புதுப்பிக்கவும். ஒரு நிமிடம் ஆகும்.",
  requiredTitle: "தயவுசெய்து Sewa ஐப் புதுப்பிக்கவும்",
  requiredBody: "இந்தச் செயலிப் பதிப்பு இனி ஆதரிக்கப்படாது. முன்பதிவு செய்யவும் உங்கள் செய்திகளைப் பெறவும் புதுப்பிக்கவும்.",
  update: "புதுப்பி",
  later: "பின்னர்",
  noLink: "App Store ஐத் திறந்து Sewa ஐப் புதுப்பிக்கவும்.",
  version: "உங்கள் பதிப்பு {installed}. புதியது {latest}.",
};

export const phoneApp = { en, si, ta };
