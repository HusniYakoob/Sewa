import type { Locale } from "@/i18n/dictionaries";

/**
 * The Help questions, in one place: the app's Help page (/help) and the
 * public Help Centre (/support) both read this list, so the two can never say
 * different things. Change an answer here and both are updated. Every rule in
 * here is the rule the app enforces; when a rule changes, change it here too.
 *
 * Ordered the way someone arrives at a question: how Sewa works, booking and
 * paying, when something goes wrong, then providers, then the account.
 */
export type Faq = { q: string; a: string };

const en: Faq[] = [
  {
    q: "How does Sewa work?",
    a: "Find a service, choose a time and pay in the app. The provider has 24 hours to accept. If they do not accept, or they decline, you get a full refund automatically. Sewa holds your payment until the job is done.",
  },
  {
    q: "When can a job be booked?",
    a: "Jobs start between 7:00 AM and 8:00 PM and finish, extra time included, by 10:00 PM, Sri Lanka time. Providers can set narrower working hours and days away, and the app only shows times that fit them. Work done outside these hours, or arranged outside the app, is not covered by Sewa.",
  },
  {
    q: "How does payment protection work?",
    a: "You pay when you book, and Sewa holds the payment. The provider gets it only after you give them your End PIN when the job is done. Card payments are made on PayHere's secure page, and Sewa never sees your card number.",
  },
  {
    q: "What are the Start PIN and End PIN?",
    a: "Your booking shows two PINs once the payment is confirmed. Give the Start PIN when the provider arrives, and the End PIN only when the job is done. For hourly jobs, time counts from the Start PIN to the End PIN, rounded to the nearest 30 minutes, and unused hours are refunded automatically.",
  },
  {
    q: "When can I message the provider?",
    a: "Once the booking is confirmed, and for 7 days after the job is done. Phone numbers and exact addresses are shared only for a confirmed booking. Keep payments in the app: Sewa cannot help with money paid outside it.",
  },
  {
    q: "How do I cancel, and is there a fee?",
    a: "Cancel from the booking. It is free until 24 hours before the job. Within 24 hours a fee of 25% applies, and after the provider has arrived, 50%. If the provider cancels or declines, you get a full refund.",
  },
  {
    q: "What if the provider is late or does not come?",
    a: "If they are running late, the app tells you their new arrival time, and you can wait or cancel free with a full refund. If they do not come at all, choose Provider Did Not Come on the booking. You get a full refund, and the provider gets a strike.",
  },
  {
    q: "What if I am not there when the provider arrives?",
    a: "If the provider waits 30 minutes and cannot reach you, the booking is cancelled. The 50% fee pays for their trip, and the rest is refunded to you. If this is wrong, report a problem on the booking within 72 hours.",
  },
  {
    q: "Can I change the time, or add more time or extras?",
    a: "Either of you can propose a new time on the booking, and the other person accepts or declines it. On the day, the provider can ask for more time or extra work. Nothing is added unless you approve it and pay for it in the app.",
  },
  {
    q: "What if the job was not done properly?",
    a: "Report a problem on the booking. After the job, the provider's payment is held for 72 hours, so you can still report it. Sewa reviews every report and may refund you in full or in part.",
  },
  {
    q: "How long does a refund take?",
    a: "Refunds go back to the card or account you paid with. It can take a few working days for the money to reach you.",
  },
  {
    q: "How do I report someone or block them?",
    a: "Open Help, then Report a Problem, or report it from the booking. In a chat you can also block the other person, which stops both of you sending new messages there. The person you report is not told who reported them.",
  },
  {
    q: "How do I become a provider?",
    a: "Go to Account, then Become a Seller. Choose a plan and complete the NIC check. Your NIC photos are used only for the check and are deleted after the decision. Your ads go live once they are reviewed.",
  },
  {
    q: "When do providers get paid?",
    a: "When the job is done, the payment, less Sewa's commission for your plan, is held for 72 hours in case the customer reports a problem. Then it moves to your wallet. Payouts go to your bank account on Mondays and Thursdays once the amount available meets the minimum shown in your wallet.",
  },
  {
    q: "What are strikes?",
    a: "Cancelling an accepted job, not coming to a job, and being late 3 times in 90 days each give a provider a strike. 3 strikes in 90 days pause the seller account.",
  },
  {
    q: "What is a boosted ad?",
    a: "Providers can pay to boost an ad for a number of days. Boosted ads show first and are marked Sponsored, so customers can always tell them apart.",
  },
  {
    q: "Can I use Sewa in Sinhala or Tamil?",
    a: "Yes. Sewa works in English, Sinhala and Tamil. Change it any time in Account, then Language. Notifications and emails come in the language you choose.",
  },
  {
    q: "How do I delete my account?",
    a: "Open Settings, then Delete Account. An account cannot be deleted while a job is open or money is still owed to you. Booking and payment records are kept without your name, because the law requires them.",
  },
];

const si: Faq[] = [
  {
    q: "Sewa ක්‍රියා කරන්නේ කෙසේද?",
    a: "සේවාවක් සොයා, වේලාවක් තෝරා, යෙදුම තුළ ගෙවන්න. සේවා සපයන්නාට පිළිගැනීමට පැය 24ක් ඇත. ඔවුන් පිළිනොගත්තොත් හෝ ප්‍රතික්ෂේප කළොත්, ඔබට සම්පූර්ණ මුදල ස්වයංක්‍රීයව ආපසු ලැබේ. කාර්යය අවසන් වන තුරු Sewa ඔබේ ගෙවීම රඳවා තබා ගනී.",
  },
  {
    q: "කාර්යයක් වෙන් කළ හැක්කේ කවදාද?",
    a: "කාර්යයන් ආරම්භ වන්නේ පෙ.ව. 7:00 සිට ප.ව. 8:00 අතර වන අතර, අමතර කාලය ද ඇතුළුව ප.ව. 10:00 ට පෙර අවසන් විය යුතුය (ශ්‍රී ලංකා වේලාව). සේවා සපයන්නන්ට ඊටත් වඩා සීමිත වැඩ කරන වේලාවන් සහ නිවාඩු දින සැකසිය හැකි අතර, යෙදුම පෙන්වන්නේ ඒවාට ගැළපෙන වේලාවන් පමණි. මෙම වේලාවන්ගෙන් පිටත හෝ යෙදුමෙන් පිටත සකස් කළ වැඩ සඳහා Sewa වගකියන්නේ නැත.",
  },
  {
    q: "ගෙවීම් ආරක්ෂාව ක්‍රියා කරන්නේ කෙසේද?",
    a: "ඔබ වෙන් කරන විට ගෙවන අතර, Sewa එම ගෙවීම රඳවා තබා ගනී. කාර්යය අවසන් වූ විට ඔබ ඔබේ අවසාන PIN අංකය දුන් පසුව පමණක් සේවා සපයන්නාට එය ලැබේ. කාඩ්පත් ගෙවීම් සිදු වන්නේ PayHere හි ආරක්ෂිත පිටුවේ වන අතර, Sewa කිසි විටෙකත් ඔබේ කාඩ්පත් අංකය නොදකී.",
  },
  {
    q: "ආරම්භක PIN සහ අවසාන PIN යනු මොනවාද?",
    a: "ගෙවීම තහවුරු වූ පසු ඔබේ වෙන්කිරීමේ PIN අංක දෙකක් පෙන්වයි. සේවා සපයන්නා පැමිණි විට ආරම්භක PIN අංකය දෙන්න, කාර්යය අවසන් වූ විට පමණක් අවසාන PIN අංකය දෙන්න. පැය ගණනට ගෙවන කාර්යයන් සඳහා, කාලය ගණන් කරන්නේ ආරම්භක PIN සිට අවසාන PIN දක්වා, ආසන්නතම මිනිත්තු 30ට වටයා, භාවිත නොකළ පැය සඳහා මුදල ස්වයංක්‍රීයව ආපසු ගෙවේ.",
  },
  {
    q: "සේවා සපයන්නාට පණිවිඩ යැවිය හැක්කේ කවදාද?",
    a: "වෙන්කිරීම තහවුරු වූ පසු, සහ කාර්යය අවසන් වී දින 7ක් දක්වා. දුරකථන අංක සහ නිවැරදි ලිපින බෙදා ගන්නේ තහවුරු කළ වෙන්කිරීමක් සඳහා පමණි. ගෙවීම් යෙදුම තුළම කරන්න: ඉන් පිටත ගෙවූ මුදල් සම්බන්ධයෙන් Sewa ට උදව් කළ නොහැක.",
  },
  {
    q: "අවලංගු කරන්නේ කෙසේද, ගාස්තුවක් තිබේද?",
    a: "වෙන්කිරීමෙන් අවලංගු කරන්න. කාර්යයට පැය 24කට පෙර දක්වා එය නොමිලේ. පැය 24ක් ඇතුළත 25%ක ගාස්තුවක් අය වන අතර, සේවා සපයන්නා පැමිණි පසු 50%ක්. සේවා සපයන්නා අවලංගු කළොත් හෝ ප්‍රතික්ෂේප කළොත්, ඔබට සම්පූර්ණ මුදල ආපසු ලැබේ.",
  },
  {
    q: "සේවා සපයන්නා පමා වුවහොත් හෝ නොපැමිණියහොත් කුමක් වේද?",
    a: "ඔවුන් පමා වන්නේ නම්, යෙදුම ඔවුන්ගේ නව පැමිණීමේ වේලාව ඔබට දන්වයි, ඔබට රැඳී සිටිය හැකිය, නැත්නම් සම්පූර්ණ මුදල ආපසු ලබා නොමිලේ අවලංගු කළ හැකිය. ඔවුන් කිසිසේත් නොපැමිණියොත්, වෙන්කිරීමේ “සේවා සපයන්නා පැමිණියේ නැත” තෝරන්න. ඔබට සම්පූර්ණ මුදල ආපසු ලැබෙන අතර, සේවා සපයන්නාට දඬුවම් ලකුණක් ලැබේ.",
  },
  {
    q: "සේවා සපයන්නා පැමිණි විට මා නොසිටියහොත් කුමක් වේද?",
    a: "සේවා සපයන්නා මිනිත්තු 30ක් රැඳී සිටියත් ඔබව සම්බන්ධ කර ගත නොහැකි නම්, වෙන්කිරීම අවලංගු වේ. 50%ක ගාස්තුව ඔවුන්ගේ ගමන් වියදම සඳහා වන අතර, ඉතිරිය ඔබට ආපසු ගෙවේ. මෙය වැරදි නම්, පැය 72ක් ඇතුළත වෙන්කිරීමෙන් ගැටලුවක් වාර්තා කරන්න.",
  },
  {
    q: "වේලාව වෙනස් කිරීමට, හෝ අමතර කාලය හෝ අමතර වැඩ එක් කිරීමට හැකිද?",
    a: "ඔබ දෙදෙනාගෙන් ඕනෑම කෙනෙකුට වෙන්කිරීමෙන් නව වේලාවක් යෝජනා කළ හැකි අතර, අනෙක් පුද්ගලයා එය පිළිගැනීම හෝ ප්‍රතික්ෂේප කිරීම කරයි. කාර්යය දින, සේවා සපයන්නාට අමතර කාලයක් හෝ අමතර වැඩක් ඉල්ලිය හැකිය. ඔබ එය අනුමත කර යෙදුම තුළ ගෙවන්නේ නැත්නම් කිසිවක් එක් නොවේ.",
  },
  {
    q: "කාර්යය නිසි ලෙස සිදු නොකළේ නම් කුමක් කළ යුතුද?",
    a: "වෙන්කිරීමෙන් ගැටලුවක් වාර්තා කරන්න. කාර්යයෙන් පසු, ඔබට තවමත් වාර්තා කළ හැකි වන පරිදි සේවා සපයන්නාගේ ගෙවීම පැය 72ක් රඳවා තබා ගනී. Sewa සෑම වාර්තාවක්ම සමාලෝචනය කරන අතර, සම්පූර්ණ හෝ කොටසක් ආපසු ගෙවිය හැකිය.",
  },
  {
    q: "මුදල් ආපසු ලැබීමට කොපමණ කාලයක් ගතවේද?",
    a: "ආපසු ගෙවීම් යන්නේ ඔබ ගෙවූ කාඩ්පතට හෝ ගිණුමට ය. මුදල ඔබට ලැබීමට වැඩ කරන දින කිහිපයක් ගත විය හැකිය.",
  },
  {
    q: "කෙනෙකු වාර්තා කරන්නේ හෝ අවහිර කරන්නේ කෙසේද?",
    a: "උදව් විවෘත කර “ගැටලුවක් වාර්තා කරන්න” තෝරන්න, නැත්නම් වෙන්කිරීමෙන් වාර්තා කරන්න. කතාබහක දී ඔබට අනෙක් පුද්ගලයා අවහිර කළ හැකි අතර, එවිට ඔබ දෙදෙනාටම එහි නව පණිවිඩ යැවිය නොහැක. ඔබ වාර්තා කරන පුද්ගලයාට වාර්තා කළේ කවුදැයි නොකියයි.",
  },
  {
    q: "සේවා සපයන්නෙකු වන්නේ කෙසේද?",
    a: "ගිණුම වෙත ගොස් “විකුණුම්කරුවෙකු වන්න” තෝරන්න. සැලැස්මක් තෝරා ජාතික හැඳුනුම්පත් පරීක්ෂාව සම්පූර්ණ කරන්න. ඔබේ හැඳුනුම්පත් ඡායාරූප භාවිත කරන්නේ පරීක්ෂාවට පමණක් වන අතර තීරණයෙන් පසු මකා දමයි. සමාලෝචනය කළ පසු ඔබේ දැන්වීම් පළ වේ.",
  },
  {
    q: "සේවා සපයන්නන්ට මුදල් ලැබෙන්නේ කවදාද?",
    a: "කාර්යය අවසන් වූ විට, ඔබේ සැලැස්මට අදාළ Sewa කොමිස් මුදල අඩු කළ ගෙවීම, පාරිභෝගිකයා ගැටලුවක් වාර්තා කළොත් සඳහා පැය 72ක් රඳවා තබා ගනී. ඉන්පසු එය ඔබේ පසුම්බියට යයි. පසුම්බියේ පෙන්වන අවම මුදලට ළඟා වූ පසු, සඳුදා සහ බ්‍රහස්පතින්දා දිනවල ඔබේ බැංකු ගිණුමට මුදල් ගෙවේ.",
  },
  {
    q: "දඬුවම් ලකුණු යනු මොනවාද?",
    a: "පිළිගත් කාර්යයක් අවලංගු කිරීම, කාර්යයකට නොපැමිණීම, සහ දින 90ක් තුළ 3 වතාවක් පමා වීම යන සෑම එකකටම සේවා සපයන්නාට දඬුවම් ලකුණක් ලැබේ. දින 90ක් තුළ දඬුවම් ලකුණු 3ක් ලැබුණොත් විකුණුම්කරු ගිණුම නවතා දමයි.",
  },
  {
    q: "ඉහළට ගෙන ආ දැන්වීමක් යනු කුමක්ද?",
    a: "සේවා සපයන්නන්ට දින ගණනක් සඳහා දැන්වීමක් ඉහළට ගෙන ඒමට ගෙවිය හැකිය. ඉහළට ගෙන ආ දැන්වීම් මුලින්ම පෙන්වන අතර අනුග්‍රහය ලෙස සලකුණු කර ඇති නිසා, පාරිභෝගිකයන්ට ඒවා සැමවිටම වෙන්කර හඳුනාගත හැකිය.",
  },
  {
    q: "Sewa සිංහලෙන් හෝ දෙමළෙන් භාවිත කළ හැකිද?",
    a: "ඔව්. Sewa ඉංග්‍රීසි, සිංහල සහ දෙමළ භාෂාවලින් ක්‍රියා කරයි. ගිණුම, ඉන්පසු භාෂාව යටතේ ඕනෑම වේලාවක වෙනස් කරන්න. දැනුම්දීම් සහ ඊමේල් ලැබෙන්නේ ඔබ තෝරන භාෂාවෙනි.",
  },
  {
    q: "මගේ ගිණුම මකා දමන්නේ කෙසේද?",
    a: "සැකසුම් විවෘත කර “ගිණුම මකන්න” තෝරන්න. කාර්යයක් විවෘතව ඇති විට හෝ ඔබට තවමත් මුදල් ලැබිය යුතු විට ගිණුමක් මකා දැමිය නොහැක. නීතියෙන් අවශ්‍ය නිසා, වෙන්කිරීම් සහ ගෙවීම් වාර්තා ඔබේ නම නොමැතිව තබා ගනී.",
  },
];

const ta: Faq[] = [
  {
    q: "Sewa எப்படி வேலை செய்கிறது?",
    a: "ஒரு சேவையைத் தேடி, நேரத்தைத் தேர்ந்தெடுத்து, செயலியில் பணம் செலுத்துங்கள். சேவை வழங்குநர் ஏற்க 24 மணிநேரம் உள்ளது. அவர் ஏற்காவிட்டால் அல்லது மறுத்தால், உங்களுக்கு முழுத் தொகையும் தானாகவே திருப்பியளிக்கப்படும். வேலை முடியும் வரை Sewa உங்கள் பணத்தை வைத்திருக்கும்.",
  },
  {
    q: "ஒரு வேலையை எப்போது முன்பதிவு செய்யலாம்?",
    a: "வேலைகள் காலை 7:00 முதல் இரவு 8:00 வரை தொடங்கி, கூடுதல் நேரம் உட்பட இரவு 10:00 க்குள் முடிய வேண்டும் (இலங்கை நேரம்). சேவை வழங்குநர்கள் இதைவிடக் குறைவான வேலை நேரங்களையும் விடுமுறை நாட்களையும் அமைக்கலாம், அவற்றுக்குப் பொருந்தும் நேரங்களை மட்டுமே செயலி காட்டும். இந்த நேரங்களுக்கு வெளியே அல்லது செயலிக்கு வெளியே ஏற்பாடு செய்யப்படும் வேலைகளுக்கு Sewa பொறுப்பல்ல.",
  },
  {
    q: "பணப் பாதுகாப்பு எப்படி வேலை செய்கிறது?",
    a: "முன்பதிவு செய்யும்போது நீங்கள் பணம் செலுத்துகிறீர்கள், Sewa அதை வைத்திருக்கும். வேலை முடிந்ததும் நீங்கள் உங்கள் முடிவு PIN-ஐக் கொடுத்த பிறகே சேவை வழங்குநருக்கு அது கிடைக்கும். அட்டைப் பணம் PayHere-இன் பாதுகாப்பான பக்கத்தில் செலுத்தப்படுகிறது, Sewa உங்கள் அட்டை எண்ணை ஒருபோதும் பார்ப்பதில்லை.",
  },
  {
    q: "தொடக்க PIN மற்றும் முடிவு PIN என்றால் என்ன?",
    a: "பணம் உறுதியானதும் உங்கள் முன்பதிவில் இரண்டு PIN-கள் தோன்றும். சேவை வழங்குநர் வந்ததும் தொடக்க PIN-ஐயும், வேலை முடிந்த பிறகு மட்டுமே முடிவு PIN-ஐயும் கொடுங்கள். மணிநேர வேலைகளுக்கு, நேரம் தொடக்க PIN முதல் முடிவு PIN வரை கணக்கிடப்பட்டு, அருகிலுள்ள 30 நிமிடங்களுக்குச் சரிசெய்யப்படும்; பயன்படுத்தாத மணிநேரங்களுக்கான பணம் தானாகவே திருப்பியளிக்கப்படும்.",
  },
  {
    q: "சேவை வழங்குநருக்கு எப்போது செய்தி அனுப்பலாம்?",
    a: "முன்பதிவு உறுதியான பிறகு, வேலை முடிந்து 7 நாட்கள் வரை. தொலைபேசி எண்களும் சரியான முகவரிகளும் உறுதியான முன்பதிவுக்கு மட்டுமே பகிரப்படும். பணத்தை செயலியிலேயே செலுத்துங்கள்: அதற்கு வெளியே செலுத்தப்படும் பணத்தில் Sewa உதவ முடியாது.",
  },
  {
    q: "எப்படி ரத்து செய்வது, கட்டணம் உண்டா?",
    a: "முன்பதிவிலிருந்து ரத்து செய்யுங்கள். வேலைக்கு 24 மணிநேரத்துக்கு முன்பு வரை இலவசம். 24 மணிநேரத்துக்குள் 25% கட்டணமும், சேவை வழங்குநர் வந்த பிறகு 50% கட்டணமும் விதிக்கப்படும். சேவை வழங்குநர் ரத்து செய்தால் அல்லது மறுத்தால், உங்களுக்கு முழுத் தொகையும் திருப்பியளிக்கப்படும்.",
  },
  {
    q: "சேவை வழங்குநர் தாமதமானால் அல்லது வராவிட்டால் என்ன?",
    a: "அவர் தாமதமாக வந்தால், அவர் வரும் புதிய நேரத்தை செயலி உங்களுக்குத் தெரிவிக்கும்; நீங்கள் காத்திருக்கலாம், அல்லது முழுத் தொகையும் திரும்பப் பெற்று இலவசமாக ரத்து செய்யலாம். அவர் வரவே இல்லையென்றால், முன்பதிவில் “சேவை வழங்குநர் வரவில்லை” என்பதைத் தேர்ந்தெடுங்கள். உங்களுக்கு முழுத் தொகையும் திருப்பியளிக்கப்படும், சேவை வழங்குநருக்கு ஒரு எச்சரிக்கைப் புள்ளி வழங்கப்படும்.",
  },
  {
    q: "சேவை வழங்குநர் வரும்போது நான் இல்லையென்றால் என்ன?",
    a: "சேவை வழங்குநர் 30 நிமிடங்கள் காத்திருந்தும் உங்களைத் தொடர்புகொள்ள முடியாவிட்டால், முன்பதிவு ரத்தாகும். 50% கட்டணம் அவரது பயணச் செலவுக்குச் செல்லும், மீதி உங்களுக்குத் திருப்பியளிக்கப்படும். இது தவறு என்றால், 72 மணிநேரத்துக்குள் முன்பதிவில் பிரச்சினையைப் புகாரளியுங்கள்.",
  },
  {
    q: "நேரத்தை மாற்றலாமா, அல்லது கூடுதல் நேரம் அல்லது கூடுதல் வேலைகளைச் சேர்க்கலாமா?",
    a: "உங்களில் எவரும் முன்பதிவில் புதிய நேரத்தைப் பரிந்துரைக்கலாம், மற்றவர் அதை ஏற்கலாம் அல்லது மறுக்கலாம். வேலை நாளில், சேவை வழங்குநர் கூடுதல் நேரம் அல்லது கூடுதல் வேலையைக் கேட்கலாம். நீங்கள் ஒப்புதல் அளித்து செயலியில் பணம் செலுத்தாவிட்டால் எதுவும் சேர்க்கப்படாது.",
  },
  {
    q: "வேலை சரியாகச் செய்யப்படவில்லை என்றால் என்ன?",
    a: "முன்பதிவில் பிரச்சினையைப் புகாரளியுங்கள். வேலைக்குப் பிறகும் நீங்கள் புகாரளிக்க முடியும் என்பதற்காக, சேவை வழங்குநரின் பணம் 72 மணிநேரம் வைத்திருக்கப்படும். Sewa ஒவ்வொரு புகாரையும் ஆய்வு செய்து, முழுமையாகவோ பகுதியாகவோ பணத்தைத் திருப்பியளிக்கலாம்.",
  },
  {
    q: "பணம் திரும்பக் கிடைக்க எவ்வளவு காலம் ஆகும்?",
    a: "நீங்கள் பணம் செலுத்திய அட்டைக்கு அல்லது கணக்குக்கே பணம் திருப்பியளிக்கப்படும். அது உங்களை வந்தடைய சில வேலை நாட்கள் ஆகலாம்.",
  },
  {
    q: "ஒருவரைப் புகாரளிப்பது அல்லது தடுப்பது எப்படி?",
    a: "உதவியைத் திறந்து “சிக்கலைப் புகாரளி” என்பதைத் தேர்ந்தெடுங்கள், அல்லது முன்பதிவிலிருந்து புகாரளியுங்கள். உரையாடலில் மற்றவரைத் தடுக்கவும் முடியும், அப்போது இருவரும் அங்கு புதிய செய்திகளை அனுப்ப முடியாது. நீங்கள் புகாரளிக்கும் நபருக்கு யார் புகாரளித்தார் என்று சொல்லப்படாது.",
  },
  {
    q: "சேவை வழங்குநராவது எப்படி?",
    a: "கணக்கு பகுதிக்குச் சென்று “விற்பனையாளராகுங்கள்” என்பதைத் தேர்ந்தெடுங்கள். ஒரு திட்டத்தைத் தேர்ந்தெடுத்து தேசிய அடையாள அட்டைச் சரிபார்ப்பை முடியுங்கள். உங்கள் அடையாள அட்டைப் படங்கள் சரிபார்ப்புக்கு மட்டுமே பயன்படுத்தப்பட்டு, முடிவுக்குப் பிறகு நீக்கப்படும். ஆய்வு செய்யப்பட்டதும் உங்கள் விளம்பரங்கள் வெளியாகும்.",
  },
  {
    q: "சேவை வழங்குநர்களுக்கு எப்போது பணம் கிடைக்கும்?",
    a: "வேலை முடிந்ததும், உங்கள் திட்டத்துக்கான Sewa கமிஷன் கழிக்கப்பட்ட பணம், வாடிக்கையாளர் பிரச்சினையைப் புகாரளித்தால் என்பதற்காக 72 மணிநேரம் வைத்திருக்கப்படும். பின்னர் அது உங்கள் பணப்பைக்குச் செல்லும். பணப்பையில் காட்டப்படும் குறைந்தபட்சத் தொகையை எட்டியதும், திங்கள் மற்றும் வியாழக்கிழமைகளில் உங்கள் வங்கிக் கணக்குக்குப் பணம் அனுப்பப்படும்.",
  },
  {
    q: "எச்சரிக்கைப் புள்ளிகள் என்றால் என்ன?",
    a: "ஏற்றுக்கொண்ட வேலையை ரத்து செய்வது, வேலைக்கு வராமல் இருப்பது, 90 நாட்களில் 3 முறை தாமதமாக வருவது ஆகிய ஒவ்வொன்றுக்கும் சேவை வழங்குநருக்கு ஒரு எச்சரிக்கைப் புள்ளி வழங்கப்படும். 90 நாட்களில் 3 எச்சரிக்கைப் புள்ளிகள் பெற்றால் விற்பனையாளர் கணக்கு இடைநிறுத்தப்படும்.",
  },
  {
    q: "முன்னிலைப்படுத்திய விளம்பரம் என்றால் என்ன?",
    a: "சேவை வழங்குநர்கள் சில நாட்களுக்கு ஒரு விளம்பரத்தை முன்னிலைப்படுத்தப் பணம் செலுத்தலாம். முன்னிலைப்படுத்திய விளம்பரங்கள் முதலில் காட்டப்பட்டு, அனுசரணை எனக் குறிக்கப்படும், எனவே வாடிக்கையாளர்கள் அவற்றை எப்போதும் வேறுபடுத்தி அறியலாம்.",
  },
  {
    q: "Sewa-வைச் சிங்களத்தில் அல்லது தமிழில் பயன்படுத்தலாமா?",
    a: "ஆம். Sewa ஆங்கிலம், சிங்களம், தமிழ் ஆகிய மொழிகளில் வேலை செய்கிறது. கணக்கு, பின்னர் மொழி என்பதில் எப்போது வேண்டுமானாலும் மாற்றலாம். அறிவிப்புகளும் மின்னஞ்சல்களும் நீங்கள் தேர்ந்தெடுக்கும் மொழியில் வரும்.",
  },
  {
    q: "என் கணக்கை எப்படி நீக்குவது?",
    a: "அமைப்புகளைத் திறந்து “கணக்கை நீக்கு” என்பதைத் தேர்ந்தெடுங்கள். ஒரு வேலை திறந்திருக்கும்போது அல்லது உங்களுக்கு இன்னும் பணம் வர வேண்டியிருக்கும்போது கணக்கை நீக்க முடியாது. சட்டப்படி தேவைப்படுவதால், முன்பதிவு மற்றும் பணப் பதிவுகள் உங்கள் பெயர் இல்லாமல் வைத்திருக்கப்படும்.",
  },
];

export const HELP_FAQS: Record<Locale, Faq[]> = { en, si, ta };

export const SUPPORT_EMAIL = "support@sewa.lk";

/** The policy pages, public and in English for now, in the order Help lists them. */
export const POLICY_LINKS = [
  { href: "/refund-policy", icon: "payments", key: "refundPolicy", title: "Refund and Cancellation Policy" },
  { href: "/safety", icon: "verified_user", key: "safety", title: "Safety" },
  { href: "/community-guidelines", icon: "group", key: "guidelines", title: "Community Guidelines" },
  { href: "/privacy", icon: "lock", key: "privacy", title: "Privacy Policy" },
  { href: "/terms", icon: "gavel", key: "terms", title: "Terms of Service" },
] as const;
