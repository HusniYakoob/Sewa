/**
 * Words shared across the app: navigation, statuses, common messages.
 * Each screen group has its own file next to this one.
 */
const en = {
  common: {
    tooMany: "Too many attempts. Please wait a few minutes and try again.",
    signedOut: "You are signed out. Please sign in again.",
    genericError: "Something went wrong. Please try again.",
    back: "Back",
    photo: {
      choose: "Choose a photo.",
      tooLarge: "This photo is too large. Choose one under 8 MB.",
      wrongType: "Choose a JPEG or PNG photo.",
      unreadable: "This photo could not be read. Choose a JPEG or PNG photo.",
    },
    nicFirst: "Verify your NIC before publishing an ad.",
    paused: {
      signups: "New accounts are paused for now. Please try again later.",
      bookings: "New bookings are paused for now. Please try again later.",
      payments: "Payments are paused for now. Please try again later.",
      boosts: "Boosted listings are not available yet.",
      pro_plans: "Paid plans are not available yet.",
      corporate: "Company accounts are not available yet.",
      maintenance: "Sewa is being updated. Please try again shortly.",
      sms_alerts: "Text message alerts are off.",
    },
  },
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
  web: {
    selectChat: "Select a Conversation",
    selectChatBody: "Choose a chat from the list to read and reply.",
    previousPhoto: "Previous Photo",
    nextPhoto: "Next Photo",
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
    title: "Sewa is Being Updated",
    body: "Please try again shortly. Your bookings and payments are safe.",
  },
};

const si: typeof en = {
  common: {
    tooMany: "උත්සාහයන් වැඩියි. කරුණාකර මිනිත්තු කිහිපයක් රැඳී නැවත උත්සාහ කරන්න.",
    signedOut: "ඔබ ඉවත් වී ඇත. කරුණාකර නැවත පිවිසෙන්න.",
    genericError: "යම් දෝෂයක් සිදු විය. කරුණාකර නැවත උත්සාහ කරන්න.",
    back: "ආපසු",
    photo: {
      choose: "ඡායාරූපයක් තෝරන්න.",
      tooLarge: "මෙම ඡායාරූපය විශාල වැඩියි. 8 MB ට අඩු එකක් තෝරන්න.",
      wrongType: "JPEG හෝ PNG ඡායාරූපයක් තෝරන්න.",
      unreadable: "මෙම ඡායාරූපය කියවිය නොහැක. JPEG හෝ PNG ඡායාරූපයක් තෝරන්න.",
    },
    nicFirst: "දැන්වීමක් පළ කිරීමට පෙර ඔබේ NIC තහවුරු කරන්න.",
    paused: {
      signups: "නව ගිණුම් තාවකාලිකව නවතා ඇත. කරුණාකර පසුව උත්සාහ කරන්න.",
      bookings: "නව වෙන්කිරීම් තාවකාලිකව නවතා ඇත. කරුණාකර පසුව උත්සාහ කරන්න.",
      payments: "ගෙවීම් තාවකාලිකව නවතා ඇත. කරුණාකර පසුව උත්සාහ කරන්න.",
      boosts: "ප්‍රවර්ධිත දැන්වීම් තවම ලබා ගත නොහැක.",
      pro_plans: "ගෙවන සැලසුම් තවම ලබා ගත නොහැක.",
      corporate: "සමාගම් ගිණුම් තවම ලබා ගත නොහැක.",
      maintenance: "Sewa යාවත්කාලීන කරමින් පවතී. කරුණාකර ටික වේලාවකින් උත්සාහ කරන්න.",
      sms_alerts: "කෙටි පණිවිඩ දැනුම්දීම් අක්‍රියයි.",
    },
  },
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
  web: {
    selectChat: "සංවාදයක් තෝරන්න",
    selectChatBody: "කියවීමට සහ පිළිතුරු දීමට ලැයිස්තුවෙන් කතාබහක් තෝරන්න.",
    previousPhoto: "පෙර ඡායාරූපය",
    nextPhoto: "ඊළඟ ඡායාරූපය",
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

const ta: typeof en = {
  common: {
    tooMany: "அதிக முயற்சிகள். சில நிமிடங்கள் காத்திருந்து மீண்டும் முயற்சிக்கவும்.",
    signedOut: "நீங்கள் வெளியேறிவிட்டீர்கள். மீண்டும் உள்நுழையவும்.",
    genericError: "ஏதோ தவறு நடந்தது. மீண்டும் முயற்சிக்கவும்.",
    back: "பின்செல்",
    photo: {
      choose: "ஒரு புகைப்படத்தைத் தேர்ந்தெடுக்கவும்.",
      tooLarge: "இந்தப் புகைப்படம் மிகப் பெரியது. 8 MB-க்குக் குறைவானதைத் தேர்ந்தெடுக்கவும்.",
      wrongType: "JPEG அல்லது PNG புகைப்படத்தைத் தேர்ந்தெடுக்கவும்.",
      unreadable: "இந்தப் புகைப்படத்தைப் படிக்க முடியவில்லை. JPEG அல்லது PNG புகைப்படத்தைத் தேர்ந்தெடுக்கவும்.",
    },
    nicFirst: "விளம்பரத்தை வெளியிடும் முன் உங்கள் NIC-ஐ உறுதிப்படுத்தவும்.",
    paused: {
      signups: "புதிய கணக்குகள் தற்போது நிறுத்தப்பட்டுள்ளன. பின்னர் முயற்சிக்கவும்.",
      bookings: "புதிய முன்பதிவுகள் தற்போது நிறுத்தப்பட்டுள்ளன. பின்னர் முயற்சிக்கவும்.",
      payments: "கட்டணங்கள் தற்போது நிறுத்தப்பட்டுள்ளன. பின்னர் முயற்சிக்கவும்.",
      boosts: "விளம்பர ஊக்குவிப்பு இன்னும் கிடைக்கவில்லை.",
      pro_plans: "கட்டணத் திட்டங்கள் இன்னும் கிடைக்கவில்லை.",
      corporate: "நிறுவனக் கணக்குகள் இன்னும் கிடைக்கவில்லை.",
      maintenance: "Sewa புதுப்பிக்கப்படுகிறது. சிறிது நேரத்தில் மீண்டும் முயற்சிக்கவும்.",
      sms_alerts: "குறுஞ்செய்தி அறிவிப்புகள் நிறுத்தப்பட்டுள்ளன.",
    },
  },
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
  web: {
    selectChat: "ஒரு உரையாடலைத் தேர்ந்தெடுக்கவும்",
    selectChatBody: "படிக்கவும் பதிலளிக்கவும் பட்டியலிலிருந்து ஒரு அரட்டையைத் தேர்ந்தெடுக்கவும்.",
    previousPhoto: "முந்தைய புகைப்படம்",
    nextPhoto: "அடுத்த புகைப்படம்",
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

export const core = { en, si, ta };
