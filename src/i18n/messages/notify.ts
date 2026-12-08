/**
 * Notification words: the in-app list, emails and text messages.
 * Each kind has a title (also the email subject), a body (list and email) and,
 * for urgent kinds, an sms. Placeholders: {name} the other person, {service},
 * {date}, {amount}, {reference}, {reason}, {company}, {device}, {place}.
 * Text messages stay short (one SMS is 160 Latin or 70 Sinhala/Tamil letters).
 */
type Notice = { title: string; body: string; sms?: string };

const en = {
  ui: {
    title: "Notifications",
    intro: "Booking, payout and account updates.",
    manage: "Manage Notifications",
    new: "New",
    empty: "No notifications yet.",
    markAllRead: "Mark All Read",
    open: "Open Sewa",
    hello: "Hello {name},",
    footer: "You get these emails about your activity on Sewa. To change them, open Settings, then Notifications, in the app.",
    bell: "Notifications",
    unread: "{count} unread",
    device: "{browser} on {os}",
    unknownDevice: "an unknown device",
    place: "Approximate place: {place}.",
  },
  kinds: {
    booking_request: {
      title: "New Booking Request",
      body: "{name} booked {service} for {date} and has paid. Accept within 24 hours, or the request closes and the customer is refunded.",
      sms: "Sewa: New booking request for {service} on {date}. Please accept it in the app within 24 hours.",
    },
    request_expiring: {
      title: "Request Closing Soon",
      body: "The request for {service} on {date} closes in less than 6 hours. Please accept or decline it now.",
      sms: "Sewa: The request for {service} on {date} closes in less than 6 hours. Please answer it in the app.",
    },
    request_missed: {
      title: "Request Closed",
      body: "You did not answer the request for {service} on {date} in time, so it has closed and the customer has been refunded.",
    },
    booking_accepted: {
      title: "Booking Confirmed",
      body: "{name} accepted your booking for {service} on {date}.",
      sms: "Sewa: {name} confirmed your booking for {service} on {date}.",
    },
    booking_declined: {
      title: "Booking Declined",
      body: "{name} cannot take your booking for {service} on {date}. You will get a full refund of {amount}.",
    },
    booking_expired: {
      title: "Booking Not Accepted",
      body: "The provider did not answer your request for {service} on {date} in time. You will get a full refund of {amount}.",
      sms: "Sewa: Your request for {service} was not answered in time. A full refund of {amount} is on its way.",
    },
    cancelled_by_buyer: {
      title: "Booking Cancelled",
      body: "{name} cancelled the booking for {service} on {date}.",
    },
    cancelled_by_seller: {
      title: "Booking Cancelled",
      body: "{name} cancelled your booking for {service} on {date}. You will get a full refund of {amount}.",
    },
    job_reminder: {
      title: "Upcoming Job",
      body: "A reminder that {service} is booked for {date}.",
    },
    seller_arrived: {
      title: "Your Provider Has Arrived",
      body: "{name} has arrived for {service}. Read out your Start PIN when you are ready.",
      sms: "Sewa: {name} has arrived for {service}. Open the app to see your Start PIN.",
    },
    job_completed: {
      title: "Job Completed",
      body: "{service} is done. Please leave a review for {name}. If something is wrong, report it within 72 hours.",
    },
    job_completed_seller: {
      title: "Job Completed",
      body: "Well done. Your {amount} for {service} is held for 72 hours and then paid on the next payout day.",
    },
    refund_sent: {
      title: "Refund Sent",
      body: "Your refund of {amount} for {service} has been sent. It can take a few working days to reach your card or account.",
    },
    payout_paid: {
      title: "Payout Sent",
      body: "{amount} has been sent to your bank account. Bank reference: {reference}.",
    },
    dispute_opened: {
      title: "Problem Reported",
      body: "The customer reported a problem with {service} on {date}. Sewa will review it, and your payment is held until then.",
    },
    dispute_refunded: {
      title: "Refund Approved",
      body: "We reviewed your report about {service} and approved a refund of {amount}.",
    },
    dispute_refunded_seller: {
      title: "Customer Refunded",
      body: "After reviewing the report about {service}, Sewa refunded the customer {amount}.",
    },
    dispute_closed: {
      title: "Report Reviewed",
      body: "We reviewed your report about {service}. No refund was approved this time. Please contact support if you have questions.",
    },
    dispute_closed_seller: {
      title: "Report Closed",
      body: "The report about {service} was closed. Your payment is released as normal.",
    },
    nic_approved: {
      title: "Identity Verified",
      body: "Your NIC is verified. You can now publish ads and receive payouts.",
    },
    nic_rejected: {
      title: "Identity Not Verified",
      body: "We could not verify your NIC. {reason} Please submit it again.",
    },
    strike_added: {
      title: "Cancellation Strike",
      body: "You received a strike for cancelling an accepted booking. 3 strikes in 90 days pause your seller account.",
    },
    seller_paused: {
      title: "Seller Account Paused",
      body: "Your seller account is paused. {reason} Please contact support if you have questions.",
    },
    company_approved: {
      title: "Company Account Approved",
      body: "{company} is now active. Your team can book for the company.",
    },
    company_rejected: {
      title: "Company Application Not Approved",
      body: "{company} was not approved. {reason}",
    },
    new_message: {
      title: "New Message",
      body: "{name} sent you a message on Sewa.",
    },
    new_sign_in: {
      title: "New Sign-In to Your Sewa Account",
      body: "There was a new sign-in to your Sewa account from {device} on {date}. {place} If this was not you, change your password and sign out of other devices in Settings, Signed-In Devices.",
    },
  } satisfies Record<string, Notice>,
};

const si: typeof en = {
  ui: {
    title: "දැනුම්දීම්",
    intro: "වෙන්කිරීම්, ගෙවීම් සහ ගිණුම් යාවත්කාලීන.",
    manage: "දැනුම්දීම් කළමනාකරණය",
    new: "නව",
    empty: "තවම දැනුම්දීම් නැත.",
    markAllRead: "සියල්ල කියවූ ලෙස සලකුණු කරන්න",
    open: "Sewa විවෘත කරන්න",
    hello: "ආයුබෝවන් {name},",
    footer: "Sewa හි ඔබේ ක්‍රියාකාරකම් ගැන ඔබට මෙම ඊමේල් ලැබේ. ඒවා වෙනස් කිරීමට, යෙදුමේ සැකසුම් තුළ දැනුම්දීම් විවෘත කරන්න.",
    bell: "දැනුම්දීම්",
    unread: "නොකියවූ {count}",
    device: "{os} හි {browser}",
    unknownDevice: "නොදන්නා උපාංගයක්",
    place: "ආසන්න ස්ථානය: {place}.",
  },
  kinds: {
    booking_request: {
      title: "නව වෙන්කිරීමේ ඉල්ලීමක්",
      body: "{name} {date} සඳහා {service} වෙන් කර ගෙවා ඇත. පැය 24ක් ඇතුළත පිළිගන්න, නැතහොත් ඉල්ලීම වැසී පාරිභෝගිකයාට මුදල් ආපසු ලැබේ.",
      sms: "Sewa: {date} {service} සඳහා නව වෙන්කිරීමක්. පැය 24ක් ඇතුළත යෙදුමෙන් පිළිගන්න.",
    },
    request_expiring: {
      title: "ඉල්ලීම ඉක්මනින් වැසේ",
      body: "{date} {service} සඳහා වූ ඉල්ලීම පැය 6කට අඩු කාලයකින් වැසේ. කරුණාකර දැන්ම පිළිගන්න හෝ ප්‍රතික්ෂේප කරන්න.",
      sms: "Sewa: {date} {service} ඉල්ලීම පැය 6කින් වැසේ. යෙදුමෙන් පිළිතුරු දෙන්න.",
    },
    request_missed: {
      title: "ඉල්ලීම වැසිණි",
      body: "{date} {service} සඳහා වූ ඉල්ලීමට ඔබ නියමිත කාලය තුළ පිළිතුරු නොදුන් බැවින් එය වැසී, පාරිභෝගිකයාට මුදල් ආපසු ගෙවා ඇත.",
    },
    booking_accepted: {
      title: "වෙන්කිරීම තහවුරුයි",
      body: "{name} ඔබේ {date} {service} වෙන්කිරීම පිළිගත්තා.",
      sms: "Sewa: {name} ඔබේ {date} {service} වෙන්කිරීම තහවුරු කළා.",
    },
    booking_declined: {
      title: "වෙන්කිරීම ප්‍රතික්ෂේප විය",
      body: "{name}ට ඔබේ {date} {service} වෙන්කිරීම භාර ගත නොහැක. ඔබට {amount} සම්පූර්ණයෙන්ම ආපසු ලැබේ.",
    },
    booking_expired: {
      title: "වෙන්කිරීම පිළිගත්තේ නැත",
      body: "ඔබේ {date} {service} ඉල්ලීමට සේවා සපයන්නා නියමිත කාලය තුළ පිළිතුරු දුන්නේ නැත. ඔබට {amount} සම්පූර්ණයෙන්ම ආපසු ලැබේ.",
      sms: "Sewa: ඔබේ {service} ඉල්ලීමට පිළිතුරක් නොලැබිණි. {amount} සම්පූර්ණ ආපසු ගෙවීම ලැබේ.",
    },
    cancelled_by_buyer: {
      title: "වෙන්කිරීම අවලංගු විය",
      body: "{name} {date} {service} වෙන්කිරීම අවලංගු කළා.",
    },
    cancelled_by_seller: {
      title: "වෙන්කිරීම අවලංගු විය",
      body: "{name} ඔබේ {date} {service} වෙන්කිරීම අවලංගු කළා. ඔබට {amount} සම්පූර්ණයෙන්ම ආපසු ලැබේ.",
    },
    job_reminder: {
      title: "ඉදිරි කාර්යය",
      body: "{service} {date} සඳහා වෙන් කර ඇති බව සිහිපත් කිරීමක්.",
    },
    seller_arrived: {
      title: "සේවා සපයන්නා පැමිණියා",
      body: "{name} {service} සඳහා පැමිණ ඇත. සූදානම් වූ විට ඔබේ ආරම්භක PIN කියවන්න.",
      sms: "Sewa: {name} {service} සඳහා පැමිණියා. ආරම්භක PIN බැලීමට යෙදුම විවෘත කරන්න.",
    },
    job_completed: {
      title: "කාර්යය අවසන්",
      body: "{service} අවසන්. කරුණාකර {name}ට සමාලෝචනයක් දෙන්න. යම් ගැටලුවක් ඇත්නම් පැය 72ක් ඇතුළත දන්වන්න.",
    },
    job_completed_seller: {
      title: "කාර්යය අවසන්",
      body: "ඉතා හොඳයි. {service} සඳහා ඔබේ {amount} පැය 72ක් රඳවා, ඊළඟ ගෙවීම් දිනයේ ගෙවනු ලැබේ.",
    },
    refund_sent: {
      title: "මුදල් ආපසු යවා ඇත",
      body: "{service} සඳහා {amount} ආපසු ගෙවීම යවා ඇත. ඔබේ කාඩ්පතට හෝ ගිණුමට ලැබීමට වැඩ කරන දින කිහිපයක් ගත විය හැක.",
    },
    payout_paid: {
      title: "ගෙවීම යවා ඇත",
      body: "{amount} ඔබේ බැංකු ගිණුමට යවා ඇත. බැංකු යොමුව: {reference}.",
    },
    dispute_opened: {
      title: "ගැටලුවක් දන්වා ඇත",
      body: "{date} {service} ගැන පාරිභෝගිකයා ගැටලුවක් දන්වා ඇත. Sewa එය සමාලෝචනය කරන අතර, ඒ දක්වා ඔබේ ගෙවීම රඳවා තබයි.",
    },
    dispute_refunded: {
      title: "ආපසු ගෙවීම අනුමතයි",
      body: "{service} ගැන ඔබේ පැමිණිල්ල සමාලෝචනය කර {amount} ආපසු ගෙවීමක් අනුමත කළා.",
    },
    dispute_refunded_seller: {
      title: "පාරිභෝගිකයාට මුදල් ආපසු ගෙවිණි",
      body: "{service} ගැන වූ පැමිණිල්ල සමාලෝචනය කිරීමෙන් පසු Sewa පාරිභෝගිකයාට {amount} ආපසු ගෙවුවා.",
    },
    dispute_closed: {
      title: "පැමිණිල්ල සමාලෝචනය කළා",
      body: "{service} ගැන ඔබේ පැමිණිල්ල සමාලෝචනය කළා. මෙවර ආපසු ගෙවීමක් අනුමත වූයේ නැත. ප්‍රශ්න ඇත්නම් සහාය අමතන්න.",
    },
    dispute_closed_seller: {
      title: "පැමිණිල්ල වසා දැමිණි",
      body: "{service} ගැන වූ පැමිණිල්ල වසා දැමිණි. ඔබේ ගෙවීම සාමාන්‍ය පරිදි නිදහස් කෙරේ.",
    },
    nic_approved: {
      title: "අනන්‍යතාවය තහවුරුයි",
      body: "ඔබේ NIC තහවුරු කළා. දැන් ඔබට දැන්වීම් පළ කර ගෙවීම් ලබා ගත හැක.",
    },
    nic_rejected: {
      title: "අනන්‍යතාවය තහවුරු නොවීය",
      body: "අපට ඔබේ NIC තහවුරු කළ නොහැකි විය. {reason} කරුණාකර නැවත ඉදිරිපත් කරන්න.",
    },
    strike_added: {
      title: "අවලංගු කිරීමේ දඬුවමක්",
      body: "පිළිගත් වෙන්කිරීමක් අවලංගු කිරීම නිසා ඔබට දඬුවම් ලකුණක් ලැබුණා. දින 90ක් තුළ ලකුණු 3ක් ලැබුණොත් ඔබේ විකුණුම් ගිණුම නවතී.",
    },
    seller_paused: {
      title: "විකුණුම් ගිණුම නවතා ඇත",
      body: "ඔබේ විකුණුම් ගිණුම නවතා ඇත. {reason} ප්‍රශ්න ඇත්නම් සහාය අමතන්න.",
    },
    company_approved: {
      title: "සමාගම් ගිණුම අනුමතයි",
      body: "{company} දැන් සක්‍රියයි. ඔබේ කණ්ඩායමට සමාගම වෙනුවෙන් වෙන් කළ හැක.",
    },
    company_rejected: {
      title: "සමාගම් අයදුම්පත අනුමත නොවීය",
      body: "{company} අනුමත වූයේ නැත. {reason}",
    },
    new_message: {
      title: "නව පණිවිඩයක්",
      body: "{name} Sewa හි ඔබට පණිවිඩයක් එවා ඇත.",
    },
    new_sign_in: {
      title: "ඔබේ Sewa ගිණුමට නව පිවිසීමක්",
      body: "{date} දින {device} මගින් ඔබේ Sewa ගිණුමට පිවිසී ඇත. {place} මෙය ඔබ නොවේ නම්, ඔබේ මුරපදය වෙනස් කර, සැකසුම් තුළ පිවිසී ඇති උපාංග වෙතින් අනෙක් උපාංගවලින් ඉවත් වන්න.",
    },
  },
};

const ta: typeof en = {
  ui: {
    title: "அறிவிப்புகள்",
    intro: "முன்பதிவு, கொடுப்பனவு மற்றும் கணக்கு புதுப்பிப்புகள்.",
    manage: "அறிவிப்புகளை நிர்வகி",
    new: "புதியது",
    empty: "இன்னும் அறிவிப்புகள் இல்லை.",
    markAllRead: "அனைத்தையும் படித்ததாகக் குறி",
    open: "Sewa-வைத் திறக்கவும்",
    hello: "வணக்கம் {name},",
    footer: "Sewa-வில் உங்கள் செயல்பாடுகள் பற்றி இந்த மின்னஞ்சல்கள் உங்களுக்கு வருகின்றன. மாற்ற, செயலியில் அமைப்புகள், பின்னர் அறிவிப்புகளைத் திறக்கவும்.",
    bell: "அறிவிப்புகள்",
    unread: "{count} படிக்கப்படாதவை",
    device: "{os}-இல் {browser}",
    unknownDevice: "அறியப்படாத சாதனம்",
    place: "தோராயமான இடம்: {place}.",
  },
  kinds: {
    booking_request: {
      title: "புதிய முன்பதிவு கோரிக்கை",
      body: "{name} {date} அன்று {service} முன்பதிவு செய்து பணம் செலுத்தியுள்ளார். 24 மணி நேரத்திற்குள் ஏற்றுக்கொள்ளுங்கள், இல்லையெனில் கோரிக்கை மூடப்பட்டு வாடிக்கையாளருக்குப் பணம் திருப்பி அளிக்கப்படும்.",
      sms: "Sewa: {date} {service} புதிய முன்பதிவு. 24 மணி நேரத்தில் செயலியில் ஏற்கவும்.",
    },
    request_expiring: {
      title: "கோரிக்கை விரைவில் மூடப்படும்",
      body: "{date} {service} கோரிக்கை 6 மணி நேரத்திற்குள் மூடப்படும். இப்போதே ஏற்றுக்கொள்ளுங்கள் அல்லது நிராகரியுங்கள்.",
      sms: "Sewa: {date} {service} கோரிக்கை 6 மணி நேரத்தில் மூடப்படும். செயலியில் பதிலளிக்கவும்.",
    },
    request_missed: {
      title: "கோரிக்கை மூடப்பட்டது",
      body: "{date} {service} கோரிக்கைக்கு நீங்கள் நேரத்தில் பதிலளிக்காததால் அது மூடப்பட்டு, வாடிக்கையாளருக்குப் பணம் திருப்பி அளிக்கப்பட்டது.",
    },
    booking_accepted: {
      title: "முன்பதிவு உறுதிசெய்யப்பட்டது",
      body: "{name} உங்கள் {date} {service} முன்பதிவை ஏற்றுக்கொண்டார்.",
      sms: "Sewa: {name} உங்கள் {date} {service} முன்பதிவை உறுதிசெய்தார்.",
    },
    booking_declined: {
      title: "முன்பதிவு நிராகரிக்கப்பட்டது",
      body: "{name} உங்கள் {date} {service} முன்பதிவை ஏற்க முடியாது. {amount} முழுமையாகத் திருப்பி அளிக்கப்படும்.",
    },
    booking_expired: {
      title: "முன்பதிவு ஏற்கப்படவில்லை",
      body: "உங்கள் {date} {service} கோரிக்கைக்கு சேவை வழங்குநர் நேரத்தில் பதிலளிக்கவில்லை. {amount} முழுமையாகத் திருப்பி அளிக்கப்படும்.",
      sms: "Sewa: உங்கள் {service} கோரிக்கைக்கு பதில் வரவில்லை. {amount} முழுமையாகத் திருப்பி அளிக்கப்படும்.",
    },
    cancelled_by_buyer: {
      title: "முன்பதிவு ரத்துசெய்யப்பட்டது",
      body: "{name} {date} {service} முன்பதிவை ரத்துசெய்தார்.",
    },
    cancelled_by_seller: {
      title: "முன்பதிவு ரத்துசெய்யப்பட்டது",
      body: "{name} உங்கள் {date} {service} முன்பதிவை ரத்துசெய்தார். {amount} முழுமையாகத் திருப்பி அளிக்கப்படும்.",
    },
    job_reminder: {
      title: "வரவிருக்கும் வேலை",
      body: "{service} {date} அன்று முன்பதிவு செய்யப்பட்டுள்ளது என்பதற்கான நினைவூட்டல்.",
    },
    seller_arrived: {
      title: "சேவை வழங்குநர் வந்துவிட்டார்",
      body: "{name} {service}-க்காக வந்துவிட்டார். தயாரானதும் உங்கள் தொடக்க PIN-ஐச் சொல்லுங்கள்.",
      sms: "Sewa: {name} {service}-க்காக வந்துவிட்டார். தொடக்க PIN-ஐப் பார்க்க செயலியைத் திறக்கவும்.",
    },
    job_completed: {
      title: "வேலை முடிந்தது",
      body: "{service} முடிந்தது. {name}-க்கு ஒரு மதிப்பாய்வை வழங்குங்கள். ஏதேனும் பிரச்சினை இருந்தால் 72 மணி நேரத்திற்குள் தெரிவியுங்கள்.",
    },
    job_completed_seller: {
      title: "வேலை முடிந்தது",
      body: "நன்று. {service}-க்கான உங்கள் {amount} 72 மணி நேரம் வைத்திருக்கப்பட்டு, அடுத்த கொடுப்பனவு நாளில் செலுத்தப்படும்.",
    },
    refund_sent: {
      title: "பணம் திருப்பி அனுப்பப்பட்டது",
      body: "{service}-க்கான {amount} திருப்பி அனுப்பப்பட்டது. உங்கள் அட்டை அல்லது கணக்கை அடைய சில வேலை நாட்கள் ஆகலாம்.",
    },
    payout_paid: {
      title: "கொடுப்பனவு அனுப்பப்பட்டது",
      body: "{amount} உங்கள் வங்கிக் கணக்கிற்கு அனுப்பப்பட்டது. வங்கிக் குறிப்பு: {reference}.",
    },
    dispute_opened: {
      title: "பிரச்சினை தெரிவிக்கப்பட்டது",
      body: "{date} {service} பற்றி வாடிக்கையாளர் ஒரு பிரச்சினையைத் தெரிவித்துள்ளார். Sewa அதைப் பரிசீலிக்கும், அதுவரை உங்கள் கொடுப்பனவு வைத்திருக்கப்படும்.",
    },
    dispute_refunded: {
      title: "பணம் திருப்புதல் அனுமதிக்கப்பட்டது",
      body: "{service} பற்றிய உங்கள் புகாரைப் பரிசீலித்து {amount} திருப்பி அளிக்க அனுமதித்தோம்.",
    },
    dispute_refunded_seller: {
      title: "வாடிக்கையாளருக்குப் பணம் திருப்பப்பட்டது",
      body: "{service} பற்றிய புகாரைப் பரிசீலித்த பின், Sewa வாடிக்கையாளருக்கு {amount} திருப்பி அளித்தது.",
    },
    dispute_closed: {
      title: "புகார் பரிசீலிக்கப்பட்டது",
      body: "{service} பற்றிய உங்கள் புகாரைப் பரிசீலித்தோம். இம்முறை பணம் திருப்புதல் அனுமதிக்கப்படவில்லை. கேள்விகள் இருந்தால் உதவியைத் தொடர்புகொள்ளுங்கள்.",
    },
    dispute_closed_seller: {
      title: "புகார் மூடப்பட்டது",
      body: "{service} பற்றிய புகார் மூடப்பட்டது. உங்கள் கொடுப்பனவு வழக்கம்போல் விடுவிக்கப்படும்.",
    },
    nic_approved: {
      title: "அடையாளம் உறுதிசெய்யப்பட்டது",
      body: "உங்கள் NIC உறுதிசெய்யப்பட்டது. இப்போது விளம்பரங்களை வெளியிட்டு கொடுப்பனவுகளைப் பெறலாம்.",
    },
    nic_rejected: {
      title: "அடையாளம் உறுதிசெய்யப்படவில்லை",
      body: "உங்கள் NIC-ஐ உறுதிசெய்ய முடியவில்லை. {reason} மீண்டும் சமர்ப்பிக்கவும்.",
    },
    strike_added: {
      title: "ரத்து எச்சரிக்கை",
      body: "ஏற்ற முன்பதிவை ரத்துசெய்ததால் உங்களுக்கு ஒரு எச்சரிக்கைப் புள்ளி கிடைத்தது. 90 நாட்களில் 3 புள்ளிகள் கிடைத்தால் உங்கள் விற்பனையாளர் கணக்கு நிறுத்தப்படும்.",
    },
    seller_paused: {
      title: "விற்பனையாளர் கணக்கு நிறுத்தப்பட்டது",
      body: "உங்கள் விற்பனையாளர் கணக்கு நிறுத்தப்பட்டுள்ளது. {reason} கேள்விகள் இருந்தால் உதவியைத் தொடர்புகொள்ளுங்கள்.",
    },
    company_approved: {
      title: "நிறுவனக் கணக்கு அனுமதிக்கப்பட்டது",
      body: "{company} இப்போது செயலில் உள்ளது. உங்கள் குழு நிறுவனத்திற்காக முன்பதிவு செய்யலாம்.",
    },
    company_rejected: {
      title: "நிறுவன விண்ணப்பம் அனுமதிக்கப்படவில்லை",
      body: "{company} அனுமதிக்கப்படவில்லை. {reason}",
    },
    new_message: {
      title: "புதிய செய்தி",
      body: "{name} Sewa-வில் உங்களுக்கு ஒரு செய்தி அனுப்பியுள்ளார்.",
    },
    new_sign_in: {
      title: "உங்கள் Sewa கணக்கில் புதிய உள்நுழைவு",
      body: "{date} அன்று {device} மூலம் உங்கள் Sewa கணக்கில் உள்நுழைவு நடந்தது. {place} இது நீங்கள் இல்லையென்றால், உங்கள் கடவுச்சொல்லை மாற்றி, அமைப்புகளில் உள்நுழைந்த சாதனங்கள் பகுதியில் மற்ற சாதனங்களிலிருந்து வெளியேறுங்கள்.",
    },
  },
};

export const notify = { en, si, ta };
export type NoticeKind = keyof typeof en.kinds;
