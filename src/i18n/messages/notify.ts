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
    unusedRefund: "{refund} for time not used is on its way back to you.",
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
    ad_approved: {
      title: "Your Ad is Live",
      body: "{service} is approved and live on Sewa.",
    },
    ad_approved_nic: {
      title: "Ad Approved",
      body: "{service} is approved. It goes live as soon as your NIC is verified.",
    },
    ad_changes: {
      title: "Changes Needed on Your Ad",
      body: "Sewa asked for changes to {service}: {reason}",
    },
    ad_removed: {
      title: "Ad Removed",
      body: "Sewa removed {service}: {reason}",
    },
    ad_hidden: {
      title: "Your Ad is Hidden",
      body: "Sewa has hidden {service} from buyers while we look into it: {reason}",
    },
    ad_restored: {
      title: "Your Ad is Back",
      body: "Sewa has put {service} back. Buyers can see it again once it is live.",
    },
    nic_approved: {
      title: "Identity Verified",
      body: "Your NIC is verified. Your approved ads are live, and you can receive payouts.",
    },
    nic_rejected: {
      title: "Identity Not Verified",
      body: "We could not verify your NIC. {reason} Please submit it again.",
    },
    strike_added: {
      title: "Strike on Your Account",
      body: "You received a strike. Cancelling an accepted job, not coming to a job, and being late 3 times in 90 days each give a strike. 3 strikes in 90 days pause your seller account.",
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
    booking_running_late: {
      title: "Your Provider is Running Late",
      body: "{name} is running late for {service} and now expects to arrive by {eta}. You can wait, or cancel free with a full refund.",
      sms: "Sewa: {name} is running late and expects to arrive by {eta}. You can wait or cancel free in the app.",
    },
    booking_provider_late: {
      title: "Your Provider Has Not Arrived",
      body: "{name} has not arrived for {service} on {date}. If they do not come, open the booking and tap Provider Did Not Come for a full refund.",
      sms: "Sewa: {name} has not arrived for {service}. Open the booking to wait or get a full refund.",
    },
    job_seller_overdue: {
      title: "You are Late for a Job",
      body: "The customer is waiting for {service} on {date}. Tap Arrived when you get there. If you cannot come, cancel now so the customer can book someone else.",
    },
    booking_no_show: {
      title: "Provider Did Not Come",
      body: "We are sorry {name} did not come for {service} on {date}. Your booking is cancelled and you will get a full refund of {amount}. You can book another provider in the app.",
      sms: "Sewa: The provider did not come for {service}. A full refund of {amount} is on its way.",
    },
    booking_customer_absent: {
      title: "Booking Cancelled: You were Not There",
      body: "{name} arrived for {service} and waited 30 minutes but could not reach you. The 50% late fee of {fee} pays for their trip, and {amount} will be refunded. If this is wrong, report a problem on the booking within 72 hours.",
      sms: "Sewa: {service} was cancelled after the provider waited 30 minutes. {amount} will be refunded. Report a problem in the app within 72 hours if this is wrong.",
    },
    booking_cancelled_late: {
      title: "Booking Cancelled",
      body: "{name} cancelled {service} on {date} because you were late. They get a full refund, and you get a late mark.",
    },
    booking_time_proposed: {
      title: "New Time Requested",
      body: "{name} asked to move {service} to {proposed}. Please accept or decline it on the booking page.",
    },
    booking_time_accepted: {
      title: "New Time Confirmed",
      body: "{name} accepted the new time for {service}. The booking is now on {date}.",
    },
    booking_time_declined: {
      title: "New Time Declined",
      body: "{name} cannot make the new time you asked for {service}, so the booking stays on {date}. You can keep it or cancel under the usual rules.",
    },
    booking_cancelled_admin: {
      title: "Booking Cancelled by Sewa",
      body: "Sewa cancelled your booking for {service} on {date}. A refund of {amount} is on its way. Please contact support if you have questions.",
    },
    booking_cancelled_admin_seller: {
      title: "Booking Cancelled by Sewa",
      body: "Sewa cancelled the booking for {service} on {date}. Please contact support if you have questions.",
    },
    job_not_started: {
      title: "Job Not Started",
      body: "{service} on {date} has not started 3 hours after the provider arrived. If the job is going ahead, use the Start PIN. If there is a problem, contact Sewa from Help.",
    },
    job_confirm_done: {
      title: "Is the Job Done?",
      body: "{name} has not closed {service} with the End PIN. If the job is done, tap Confirm Job Done on the booking. If not, report a problem. Without an answer, it completes by itself in 48 hours.",
    },
    late_mark: {
      title: "Late Mark",
      body: "You were marked late for a job. This is late mark {count} of 3 in 90 days, and 3 late marks count as one strike.",
    },
    plan_expiring: {
      title: "Your {plan} Plan Ends Soon",
      body: "Your {plan} plan ends on {date}. Renew it on the Plans page to keep its benefits, or your account moves to Starter.",
    },
    plan_expired: {
      title: "You are Now on Starter",
      body: "Your {plan} plan has ended, so your account is back on Starter. You can choose a plan again on the Plans page at any time.",
    },
    admin_job_stuck: {
      title: "Job Not Started",
      body: "{service} on {date} for {name} has not started 3 hours after the provider arrived. Please check it in the console.",
    },
    admin_dispute_overdue: {
      title: "Report Waiting 5 Days",
      body: "The report about {service} on {date} has been waiting 5 days. Please decide it in the console.",
    },
    charge_time_requested: {
      title: "More Time Requested",
      body: "{name} asks for {hours} more on {service}. Open the booking to approve and pay {amount}, or decline. Any time not used is refunded when the job ends.",
      sms: "Sewa: {name} asks for {hours} more time for {amount}. Open the booking to approve or decline.",
    },
    charge_extra_requested: {
      title: "Extra Requested",
      body: "{name} asks you to pay {amount} for {title} on {service}. Open the booking to approve and pay, or decline.",
      sms: "Sewa: {name} asks you to pay {amount} for {title}. Open the booking to approve or decline.",
    },
    charge_paid: {
      title: "Customer Paid",
      body: "{name} paid {amount} for {service}. It is added to your earnings for this job.",
    },
    charge_declined: {
      title: "Request Declined",
      body: "{name} declined your request for {amount} on {service}. You can finish the job with the End PIN.",
    },
  } satisfies Record<string, Notice>,
  /** The email button for each kind, worded for where it leads. */
  buttons: {
    booking_request: "Accept or Decline",
    request_expiring: "Answer the Request",
    request_missed: "View Your Bookings",
    booking_accepted: "View the Booking",
    booking_declined: "View Your Bookings",
    booking_expired: "View Your Bookings",
    cancelled_by_buyer: "View the Booking",
    cancelled_by_seller: "View the Booking",
    job_reminder: "View the Booking",
    seller_arrived: "Show the Start PIN",
    job_completed: "Rate Your Provider",
    job_completed_seller: "View the Job",
    refund_sent: "View Your Bookings",
    payout_paid: "View Your Earnings",
    dispute_opened: "View the Report",
    dispute_refunded: "View the Booking",
    dispute_refunded_seller: "View the Booking",
    dispute_closed: "View the Booking",
    dispute_closed_seller: "View the Booking",
    ad_approved: "View Your Ad",
    ad_approved_nic: "Verify Your NIC",
    ad_changes: "Edit Your Ad",
    ad_removed: "View Your Ads",
    ad_hidden: "View Your Ads",
    ad_restored: "View Your Ads",
    nic_approved: "View Your Ads",
    nic_rejected: "Send Your NIC Again",
    strike_added: "Get Help",
    seller_paused: "Get Help",
    company_approved: "Open Company Account",
    company_rejected: "View Company Account",
    new_message: "Read the Message",
    new_sign_in: "Check Your Devices",
    booking_running_late: "Wait or Cancel",
    booking_provider_late: "See Your Options",
    job_seller_overdue: "Open the Job",
    booking_no_show: "View the Booking",
    booking_customer_absent: "View the Booking",
    booking_cancelled_late: "View the Booking",
    booking_time_proposed: "Accept or Decline",
    booking_time_accepted: "View the Booking",
    booking_time_declined: "View the Booking",
    booking_cancelled_admin: "View the Booking",
    booking_cancelled_admin_seller: "View Your Bookings",
    job_not_started: "Open the Job",
    job_confirm_done: "Answer Now",
    late_mark: "Read the Late Rules",
    plan_expiring: "Renew Your Plan",
    plan_expired: "Choose a Plan",
    admin_job_stuck: "Open in the Console",
    admin_dispute_overdue: "Open Refunds",
    charge_time_requested: "Approve or Decline",
    charge_extra_requested: "Approve or Decline",
    charge_paid: "View the Job",
    charge_declined: "View the Job",
  } as Record<string, string>,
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
    unusedRefund: "භාවිත නොකළ කාලය සඳහා {refund} ඔබට ආපසු එවමින් පවතී.",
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
    ad_approved: {
      title: "ඔබේ දැන්වීම සජීවීයි",
      body: "{service} අනුමත වී Sewa හි සජීවීයි.",
    },
    ad_approved_nic: {
      title: "දැන්වීම අනුමතයි",
      body: "{service} අනුමතයි. ඔබේ NIC තහවුරු වූ වහාම එය සජීවී වේ.",
    },
    ad_changes: {
      title: "ඔබේ දැන්වීමට වෙනස්කම් අවශ්‍යයි",
      body: "Sewa {service} සඳහා වෙනස්කම් ඉල්ලා ඇත: {reason}",
    },
    ad_removed: {
      title: "දැන්වීම ඉවත් කළා",
      body: "Sewa {service} ඉවත් කළා: {reason}",
    },
    ad_hidden: {
      title: "ඔබේ දැන්වීම සඟවා ඇත",
      body: "අපි සොයා බලන අතරතුර Sewa {service} ගැනුම්කරුවන්ගෙන් සඟවා ඇත: {reason}",
    },
    ad_restored: {
      title: "ඔබේ දැන්වීම නැවත ඇත",
      body: "Sewa {service} නැවත තැබුවා. එය සජීවී වූ පසු ගැනුම්කරුවන්ට නැවත දැකිය හැක.",
    },
    nic_approved: {
      title: "අනන්‍යතාවය තහවුරුයි",
      body: "ඔබේ NIC තහවුරු කළා. ඔබේ අනුමත දැන්වීම් දැන් සජීවීයි, ඔබට ගෙවීම් ලබා ගත හැක.",
    },
    nic_rejected: {
      title: "අනන්‍යතාවය තහවුරු නොවීය",
      body: "අපට ඔබේ NIC තහවුරු කළ නොහැකි විය. {reason} කරුණාකර නැවත ඉදිරිපත් කරන්න.",
    },
    strike_added: {
      title: "ඔබේ ගිණුමට දඬුවම් ලකුණක්",
      body: "ඔබට දඬුවම් ලකුණක් ලැබුණා. පිළිගත් රැකියාවක් අවලංගු කිරීම, රැකියාවකට නොපැමිණීම සහ දින 90ක් තුළ 3 වරක් ප්‍රමාද වීම යන එක් එක් කරුණට දඬුවම් ලකුණක් ලැබේ. දින 90ක් තුළ ලකුණු 3ක් ලැබුණොත් ඔබේ විකුණුම් ගිණුම නවතී.",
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
    booking_running_late: {
      title: "ඔබේ සේවා සපයන්නා ප්‍රමාද වේ",
      body: "{service} සඳහා {name} ප්‍රමාද වන අතර {eta} වන විට පැමිණීමට බලාපොරොත්තු වේ. ඔබට රැඳී සිටිය හැක, නැතහොත් සම්පූර්ණ මුදල් ආපසු ලබා නොමිලේ අවලංගු කළ හැක.",
      sms: "Sewa: {name} ප්‍රමාද වේ, {eta} වන විට පැමිණේ. රැඳී සිටින්න හෝ app එකෙන් නොමිලේ අවලංගු කරන්න.",
    },
    booking_provider_late: {
      title: "ඔබේ සේවා සපයන්නා තවම පැමිණ නැත",
      body: "{date} {service} සඳහා {name} තවම පැමිණ නැත. ඔවුන් නොපැමිණියහොත්, වෙන්කිරීම විවෘත කර සේවා සපයන්නා පැමිණියේ නැත ඔබා සම්පූර්ණ මුදල් ආපසු ලබාගන්න.",
      sms: "Sewa: {service} සඳහා {name} තවම පැමිණ නැත. රැඳී සිටීමට හෝ මුදල් ආපසු ලබාගැනීමට app එක විවෘත කරන්න.",
    },
    job_seller_overdue: {
      title: "ඔබ රැකියාවකට ප්‍රමාදයි",
      body: "{date} {service} සඳහා පාරිභෝගිකයා රැඳී සිටී. ඔබ ළඟා වූ විට පැමිණියා ඔබන්න. පැමිණිය නොහැකි නම්, පාරිභෝගිකයාට වෙනත් අයෙකු වෙන්කර ගැනීමට හැකි වන සේ දැන්ම අවලංගු කරන්න.",
    },
    booking_no_show: {
      title: "සේවා සපයන්නා පැමිණියේ නැත",
      body: "{date} {service} සඳහා {name} නොපැමිණීම ගැන අපි කනගාටු වෙමු. ඔබේ වෙන්කිරීම අවලංගු කර ඇති අතර {amount} ක සම්පූර්ණ මුදල ආපසු ලැබේ. ඔබට app එකෙන් වෙනත් සේවා සපයන්නෙකු වෙන්කර ගත හැක.",
      sms: "Sewa: {service} සඳහා සේවා සපයන්නා පැමිණියේ නැත. {amount} ක සම්පූර්ණ මුදල ආපසු එවේ.",
    },
    booking_customer_absent: {
      title: "වෙන්කිරීම අවලංගුයි: ඔබ සිටියේ නැත",
      body: "{name} {service} සඳහා පැමිණ විනාඩි 30ක් රැඳී සිටියත් ඔබව සම්බන්ධ කර ගත නොහැකි විය. {fee} ක 50% ප්‍රමාද ගාස්තුව ඔවුන්ගේ ගමනට ගෙවන අතර {amount} ආපසු ලැබේ. මෙය වැරදි නම්, පැය 72ක් ඇතුළත වෙන්කිරීමෙන් ගැටලුවක් වාර්තා කරන්න.",
      sms: "Sewa: විනාඩි 30ක් රැඳී සිටීමෙන් පසු {service} අවලංගු කළා. {amount} ආපසු ලැබේ. වැරදි නම් පැය 72ක් ඇතුළත app එකෙන් වාර්තා කරන්න.",
    },
    booking_cancelled_late: {
      title: "වෙන්කිරීම අවලංගුයි",
      body: "ඔබ ප්‍රමාද වූ නිසා {name} {date} {service} අවලංගු කළා. ඔවුන්ට සම්පූර්ණ මුදල ආපසු ලැබෙන අතර ඔබට ප්‍රමාද ලකුණක් ලැබේ.",
    },
    booking_time_proposed: {
      title: "නව වේලාවක් ඉල්ලා ඇත",
      body: "{service} {proposed} ට වෙනස් කරන්නැයි {name} ඉල්ලා ඇත. කරුණාකර වෙන්කිරීමේ පිටුවෙන් එය පිළිගන්න හෝ ප්‍රතික්ෂේප කරන්න.",
    },
    booking_time_accepted: {
      title: "නව වේලාව තහවුරුයි",
      body: "{service} සඳහා නව වේලාව {name} පිළිගත්තා. වෙන්කිරීම දැන් {date} ට ය.",
    },
    booking_time_declined: {
      title: "නව වේලාව ප්‍රතික්ෂේපිතයි",
      body: "ඔබ ඉල්ලූ {service} සඳහා නව වේලාවට {name} හට පැමිණිය නොහැක, එබැවින් වෙන්කිරීම {date} ට ම පවතී. ඔබට එය තබාගත හැක, නැතහොත් සාමාන්‍ය නීති අනුව අවලංගු කළ හැක.",
    },
    booking_cancelled_admin: {
      title: "Sewa විසින් වෙන්කිරීම අවලංගු කළා",
      body: "{date} {service} සඳහා ඔබේ වෙන්කිරීම Sewa විසින් අවලංගු කළා. {amount} ක මුදල ආපසු එවේ. ප්‍රශ්න ඇත්නම් සහාය අමතන්න.",
    },
    booking_cancelled_admin_seller: {
      title: "Sewa විසින් වෙන්කිරීම අවලංගු කළා",
      body: "{date} {service} සඳහා වෙන්කිරීම Sewa විසින් අවලංගු කළා. ප්‍රශ්න ඇත්නම් සහාය අමතන්න.",
    },
    job_not_started: {
      title: "රැකියාව ආරම්භ වී නැත",
      body: "සේවා සපයන්නා පැමිණ පැය 3කට පසුවත් {date} {service} ආරම්භ වී නැත. රැකියාව සිදු වන්නේ නම්, ආරම්භක PIN එක භාවිත කරන්න. ගැටලුවක් ඇත්නම්, උදව් වෙතින් Sewa අමතන්න.",
    },
    job_confirm_done: {
      title: "රැකියාව අවසන්ද?",
      body: "{name} අවසන් PIN එකෙන් {service} වසා නැත. රැකියාව අවසන් නම්, වෙන්කිරීමේ රැකියාව අවසන් බව තහවුරු කරන්න ඔබන්න. නැත්නම්, ගැටලුවක් වාර්තා කරන්න. පිළිතුරක් නැත්නම්, පැය 48කින් එය ස්වයංක්‍රීයව අවසන් වේ.",
    },
    late_mark: {
      title: "ප්‍රමාද ලකුණක්",
      body: "රැකියාවකට ප්‍රමාද වූ බවට ඔබට ලකුණක් ලැබුණා. මෙය දින 90ක් තුළ ප්‍රමාද ලකුණු 3න් {count} වැන්නයි. ප්‍රමාද ලකුණු 3ක් එක් දඬුවම් ලකුණකට සමානයි.",
    },
    plan_expiring: {
      title: "ඔබේ {plan} සැලැස්ම ඉක්මනින් අවසන් වේ",
      body: "ඔබේ {plan} සැලැස්ම {date} දින අවසන් වේ. එහි වාසි තබා ගැනීමට සැලසුම් පිටුවෙන් එය අලුත් කරන්න, නැත්නම් ඔබේ ගිණුම Starter වෙත මාරු වේ.",
    },
    plan_expired: {
      title: "ඔබ දැන් Starter හි සිටී",
      body: "ඔබේ {plan} සැලැස්ම අවසන් වූ නිසා ඔබේ ගිණුම නැවත Starter වෙත පැමිණියා. ඕනෑම වේලාවක සැලසුම් පිටුවෙන් නැවත සැලැස්මක් තෝරාගත හැක.",
    },
    admin_job_stuck: {
      title: "රැකියාව ආරම්භ වී නැත",
      body: "සේවා සපයන්නා පැමිණ පැය 3කට පසුවත් {name} සඳහා {date} {service} ආරම්භ වී නැත. කරුණාකර කොන්සෝලයේ පරීක්ෂා කරන්න.",
    },
    admin_dispute_overdue: {
      title: "දින 5ක් රැඳී ඇති වාර්තාවක්",
      body: "{date} {service} පිළිබඳ වාර්තාව දින 5ක් රැඳී ඇත. කරුණාකර කොන්සෝලයේ තීරණය කරන්න.",
    },
    charge_time_requested: {
      title: "වැඩි කාලයක් ඉල්ලා ඇත",
      body: "{name} {service} සඳහා තවත් {hours}ක් ඉල්ලයි. {amount} අනුමත කර ගෙවීමට හෝ ප්‍රතික්ෂේප කිරීමට වෙන්කිරීම විවෘත කරන්න. භාවිත නොකළ කාලය සඳහා මුදල කාර්යය අවසානයේ ආපසු ලැබේ.",
      sms: "Sewa: {name} {amount}කට තවත් {hours}ක් ඉල්ලයි. අනුමත හෝ ප්‍රතික්ෂේප කිරීමට වෙන්කිරීම විවෘත කරන්න.",
    },
    charge_extra_requested: {
      title: "අමතරයක් ඉල්ලා ඇත",
      body: "{name} {service} හි {title} සඳහා {amount} ගෙවන ලෙස ඉල්ලයි. අනුමත කර ගෙවීමට හෝ ප්‍රතික්ෂේප කිරීමට වෙන්කිරීම විවෘත කරන්න.",
      sms: "Sewa: {name} {title} සඳහා {amount} ඉල්ලයි. අනුමත හෝ ප්‍රතික්ෂේප කිරීමට වෙන්කිරීම විවෘත කරන්න.",
    },
    charge_paid: {
      title: "පාරිභෝගිකයා ගෙවා ඇත",
      body: "{name} {service} සඳහා {amount} ගෙවා ඇත. එය මෙම කාර්යයේ ඔබේ ඉපැයීම්වලට එක් වේ.",
    },
    charge_declined: {
      title: "ඉල්ලීම ප්‍රතික්ෂේප විය",
      body: "{name} {service} සඳහා {amount}ක ඔබේ ඉල්ලීම ප්‍රතික්ෂේප කළේය. අවසාන PIN මගින් ඔබට කාර්යය අවසන් කළ හැක.",
    },
  },
  buttons: {
    booking_request: "පිළිගන්න හෝ ප්‍රතික්ෂේප කරන්න",
    request_expiring: "ඉල්ලීමට පිළිතුරු දෙන්න",
    request_missed: "ඔබේ වෙන්කිරීම් බලන්න",
    booking_accepted: "වෙන්කිරීම බලන්න",
    booking_declined: "ඔබේ වෙන්කිරීම් බලන්න",
    booking_expired: "ඔබේ වෙන්කිරීම් බලන්න",
    cancelled_by_buyer: "වෙන්කිරීම බලන්න",
    cancelled_by_seller: "වෙන්කිරීම බලන්න",
    job_reminder: "වෙන්කිරීම බලන්න",
    seller_arrived: "ආරම්භක PIN පෙන්වන්න",
    job_completed: "සේවා සපයන්නා අගයන්න",
    job_completed_seller: "කාර්යය බලන්න",
    refund_sent: "ඔබේ වෙන්කිරීම් බලන්න",
    payout_paid: "ඔබේ ඉපැයීම් බලන්න",
    dispute_opened: "වාර්තාව බලන්න",
    dispute_refunded: "වෙන්කිරීම බලන්න",
    dispute_refunded_seller: "වෙන්කිරීම බලන්න",
    dispute_closed: "වෙන්කිරීම බලන්න",
    dispute_closed_seller: "වෙන්කිරීම බලන්න",
    ad_approved: "ඔබේ දැන්වීම බලන්න",
    ad_approved_nic: "ඔබේ NIC තහවුරු කරන්න",
    ad_changes: "ඔබේ දැන්වීම සංස්කරණය කරන්න",
    ad_removed: "ඔබේ දැන්වීම් බලන්න",
    ad_hidden: "ඔබේ දැන්වීම් බලන්න",
    ad_restored: "ඔබේ දැන්වීම් බලන්න",
    nic_approved: "ඔබේ දැන්වීම් බලන්න",
    nic_rejected: "ඔබේ NIC නැවත යවන්න",
    strike_added: "උදවු ලබා ගන්න",
    seller_paused: "උදවු ලබා ගන්න",
    company_approved: "සමාගම් ගිණුම විවෘත කරන්න",
    company_rejected: "සමාගම් ගිණුම බලන්න",
    new_message: "පණිවිඩය කියවන්න",
    new_sign_in: "ඔබේ උපාංග පරීක්ෂා කරන්න",
    booking_running_late: "රැඳී සිටින්න හෝ අවලංගු කරන්න",
    booking_provider_late: "ඔබේ විකල්ප බලන්න",
    job_seller_overdue: "කාර්යය විවෘත කරන්න",
    booking_no_show: "වෙන්කිරීම බලන්න",
    booking_customer_absent: "වෙන්කිරීම බලන්න",
    booking_cancelled_late: "වෙන්කිරීම බලන්න",
    booking_time_proposed: "පිළිගන්න හෝ ප්‍රතික්ෂේප කරන්න",
    booking_time_accepted: "වෙන්කිරීම බලන්න",
    booking_time_declined: "වෙන්කිරීම බලන්න",
    booking_cancelled_admin: "වෙන්කිරීම බලන්න",
    booking_cancelled_admin_seller: "ඔබේ වෙන්කිරීම් බලන්න",
    job_not_started: "කාර්යය විවෘත කරන්න",
    job_confirm_done: "දැන් පිළිතුරු දෙන්න",
    late_mark: "ප්‍රමාද නීති කියවන්න",
    plan_expiring: "ඔබේ සැලැස්ම අලුත් කරන්න",
    plan_expired: "සැලැස්මක් තෝරන්න",
    admin_job_stuck: "කොන්සෝලයේ විවෘත කරන්න",
    admin_dispute_overdue: "ආපසු ගෙවීම් විවෘත කරන්න",
    charge_time_requested: "අනුමත කරන්න හෝ ප්‍රතික්ෂේප කරන්න",
    charge_extra_requested: "අනුමත කරන්න හෝ ප්‍රතික්ෂේප කරන්න",
    charge_paid: "කාර්යය බලන්න",
    charge_declined: "කාර්යය බලන්න",
  } as Record<string, string>,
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
    unusedRefund: "பயன்படுத்தாத நேரத்துக்கான {refund} உங்களுக்குத் திருப்பி அனுப்பப்படுகிறது.",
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
    ad_approved: {
      title: "உங்கள் விளம்பரம் நேரலையில் உள்ளது",
      body: "{service} அங்கீகரிக்கப்பட்டு Sewa-வில் நேரலையில் உள்ளது.",
    },
    ad_approved_nic: {
      title: "விளம்பரம் அங்கீகரிக்கப்பட்டது",
      body: "{service} அங்கீகரிக்கப்பட்டது. உங்கள் NIC உறுதிசெய்யப்பட்டவுடன் இது நேரலைக்கு வரும்.",
    },
    ad_changes: {
      title: "உங்கள் விளம்பரத்தில் மாற்றங்கள் தேவை",
      body: "Sewa {service} இல் மாற்றங்களைக் கேட்டுள்ளது: {reason}",
    },
    ad_removed: {
      title: "விளம்பரம் நீக்கப்பட்டது",
      body: "Sewa {service} ஐ நீக்கியது: {reason}",
    },
    ad_hidden: {
      title: "உங்கள் விளம்பரம் மறைக்கப்பட்டது",
      body: "நாங்கள் சரிபார்க்கும் வரை Sewa {service} ஐ வாங்குபவர்களிடமிருந்து மறைத்துள்ளது: {reason}",
    },
    ad_restored: {
      title: "உங்கள் விளம்பரம் மீண்டும் வந்துள்ளது",
      body: "Sewa {service} ஐ மீண்டும் வைத்துள்ளது. நேரலைக்கு வந்ததும் வாங்குபவர்கள் மீண்டும் பார்க்கலாம்.",
    },
    nic_approved: {
      title: "அடையாளம் உறுதிசெய்யப்பட்டது",
      body: "உங்கள் NIC உறுதிசெய்யப்பட்டது. அங்கீகரிக்கப்பட்ட உங்கள் விளம்பரங்கள் இப்போது நேரலையில் உள்ளன, நீங்கள் கொடுப்பனவுகளைப் பெறலாம்.",
    },
    nic_rejected: {
      title: "அடையாளம் உறுதிசெய்யப்படவில்லை",
      body: "உங்கள் NIC-ஐ உறுதிசெய்ய முடியவில்லை. {reason} மீண்டும் சமர்ப்பிக்கவும்.",
    },
    strike_added: {
      title: "உங்கள் கணக்கில் எச்சரிக்கைப் புள்ளி",
      body: "உங்களுக்கு ஒரு எச்சரிக்கைப் புள்ளி கிடைத்தது. ஏற்ற வேலையை ரத்துசெய்தல், வேலைக்கு வராமை, 90 நாட்களில் 3 முறை தாமதம் ஆகிய ஒவ்வொன்றுக்கும் ஒரு புள்ளி. 90 நாட்களில் 3 புள்ளிகள் கிடைத்தால் உங்கள் விற்பனையாளர் கணக்கு நிறுத்தப்படும்.",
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
    booking_running_late: {
      title: "உங்கள் சேவை வழங்குநர் தாமதமாகிறார்",
      body: "{service} க்கு {name} தாமதமாகிறார், {eta} க்குள் வர எதிர்பார்க்கிறார். நீங்கள் காத்திருக்கலாம், அல்லது முழுப் பணத்தைத் திரும்பப் பெற்று இலவசமாக ரத்துசெய்யலாம்.",
      sms: "Sewa: {name} தாமதமாகிறார், {eta} க்குள் வருவார். காத்திருங்கள் அல்லது app இல் இலவசமாக ரத்துசெய்யுங்கள்.",
    },
    booking_provider_late: {
      title: "உங்கள் சேவை வழங்குநர் இன்னும் வரவில்லை",
      body: "{date} {service} க்கு {name} இன்னும் வரவில்லை. அவர் வராவிட்டால், முன்பதிவைத் திறந்து சேவை வழங்குநர் வரவில்லை என்பதைத் தட்டி முழுப் பணத்தையும் திரும்பப் பெறுங்கள்.",
      sms: "Sewa: {service} க்கு {name} இன்னும் வரவில்லை. காத்திருக்க அல்லது பணத்தைத் திரும்பப் பெற app ஐத் திறக்கவும்.",
    },
    job_seller_overdue: {
      title: "நீங்கள் ஒரு வேலைக்குத் தாமதம்",
      body: "{date} {service} க்காக வாடிக்கையாளர் காத்திருக்கிறார். அங்கு சென்றதும் வந்துவிட்டேன் என்பதைத் தட்டுங்கள். வர முடியாவிட்டால், வாடிக்கையாளர் வேறொருவரை முன்பதிவு செய்ய இப்போதே ரத்துசெய்யுங்கள்.",
    },
    booking_no_show: {
      title: "சேவை வழங்குநர் வரவில்லை",
      body: "{date} {service} க்கு {name} வராததற்கு வருந்துகிறோம். உங்கள் முன்பதிவு ரத்துசெய்யப்பட்டது, {amount} முழுவதும் திரும்ப வழங்கப்படும். app இல் வேறொரு சேவை வழங்குநரை முன்பதிவு செய்யலாம்.",
      sms: "Sewa: {service} க்கு சேவை வழங்குநர் வரவில்லை. {amount} முழுவதும் திரும்ப அனுப்பப்படுகிறது.",
    },
    booking_customer_absent: {
      title: "முன்பதிவு ரத்து: நீங்கள் இல்லை",
      body: "{name} {service} க்கு வந்து 30 நிமிடங்கள் காத்திருந்தும் உங்களைத் தொடர்புகொள்ள முடியவில்லை. {fee} 50% தாமதக் கட்டணம் அவரது பயணத்துக்குச் செல்லும், {amount} திரும்ப வழங்கப்படும். இது தவறு என்றால், 72 மணி நேரத்துக்குள் முன்பதிவில் சிக்கலைப் புகாரளியுங்கள்.",
      sms: "Sewa: 30 நிமிடக் காத்திருப்புக்குப் பின் {service} ரத்துசெய்யப்பட்டது. {amount} திரும்ப வழங்கப்படும். தவறு என்றால் 72 மணி நேரத்துக்குள் app இல் புகாரளியுங்கள்.",
    },
    booking_cancelled_late: {
      title: "முன்பதிவு ரத்துசெய்யப்பட்டது",
      body: "நீங்கள் தாமதமானதால் {name} {date} {service} ஐ ரத்துசெய்தார். அவருக்கு முழுப் பணமும் திரும்பக் கிடைக்கும், உங்களுக்கு ஒரு தாமதக் குறி வழங்கப்படும்.",
    },
    booking_time_proposed: {
      title: "புதிய நேரம் கோரப்பட்டது",
      body: "{service} ஐ {proposed} க்கு மாற்ற {name} கேட்டுள்ளார். முன்பதிவுப் பக்கத்தில் ஏற்கவும் அல்லது மறுக்கவும்.",
    },
    booking_time_accepted: {
      title: "புதிய நேரம் உறுதிசெய்யப்பட்டது",
      body: "{service} க்கான புதிய நேரத்தை {name} ஏற்றுக்கொண்டார். முன்பதிவு இப்போது {date} அன்று.",
    },
    booking_time_declined: {
      title: "புதிய நேரம் மறுக்கப்பட்டது",
      body: "நீங்கள் கேட்ட {service} க்கான புதிய நேரத்தில் {name} வர முடியாது, எனவே முன்பதிவு {date} அன்றே இருக்கும். அதை வைத்துக்கொள்ளலாம், அல்லது வழக்கமான விதிகளின்படி ரத்துசெய்யலாம்.",
    },
    booking_cancelled_admin: {
      title: "Sewa முன்பதிவை ரத்துசெய்தது",
      body: "{date} {service} க்கான உங்கள் முன்பதிவை Sewa ரத்துசெய்தது. {amount} திரும்ப அனுப்பப்படுகிறது. கேள்விகள் இருந்தால் உதவியைத் தொடர்புகொள்ளுங்கள்.",
    },
    booking_cancelled_admin_seller: {
      title: "Sewa முன்பதிவை ரத்துசெய்தது",
      body: "{date} {service} க்கான முன்பதிவை Sewa ரத்துசெய்தது. கேள்விகள் இருந்தால் உதவியைத் தொடர்புகொள்ளுங்கள்.",
    },
    job_not_started: {
      title: "வேலை தொடங்கவில்லை",
      body: "சேவை வழங்குநர் வந்து 3 மணி நேரமாகியும் {date} {service} தொடங்கவில்லை. வேலை நடக்கிறது என்றால், தொடக்க PIN ஐப் பயன்படுத்துங்கள். சிக்கல் இருந்தால், உதவி வழியாக Sewa வைத் தொடர்புகொள்ளுங்கள்.",
    },
    job_confirm_done: {
      title: "வேலை முடிந்ததா?",
      body: "{name} முடிவு PIN மூலம் {service} ஐ மூடவில்லை. வேலை முடிந்துவிட்டால், முன்பதிவில் வேலை முடிந்தது என உறுதிசெய்யுங்கள் என்பதைத் தட்டுங்கள். இல்லையென்றால், சிக்கலைப் புகாரளியுங்கள். பதில் இல்லையென்றால், 48 மணி நேரத்தில் தானாக முடிவடையும்.",
    },
    late_mark: {
      title: "தாமதக் குறி",
      body: "ஒரு வேலைக்குத் தாமதமாக வந்ததாக உங்களுக்குக் குறி வழங்கப்பட்டது. 90 நாட்களில் 3 இல் இது {count} ஆவது தாமதக் குறி, 3 தாமதக் குறிகள் ஒரு எச்சரிக்கைப் புள்ளிக்குச் சமம்.",
    },
    plan_expiring: {
      title: "உங்கள் {plan} திட்டம் விரைவில் முடிகிறது",
      body: "உங்கள் {plan} திட்டம் {date} அன்று முடிகிறது. அதன் நன்மைகளைத் தொடர திட்டங்கள் பக்கத்தில் புதுப்பியுங்கள், இல்லையென்றால் உங்கள் கணக்கு Starter க்கு மாறும்.",
    },
    plan_expired: {
      title: "நீங்கள் இப்போது Starter இல் உள்ளீர்கள்",
      body: "உங்கள் {plan} திட்டம் முடிந்ததால் உங்கள் கணக்கு மீண்டும் Starter இல் உள்ளது. எப்போது வேண்டுமானாலும் திட்டங்கள் பக்கத்தில் மீண்டும் திட்டத்தைத் தேர்வுசெய்யலாம்.",
    },
    admin_job_stuck: {
      title: "வேலை தொடங்கவில்லை",
      body: "சேவை வழங்குநர் வந்து 3 மணி நேரமாகியும் {name} க்கான {date} {service} தொடங்கவில்லை. கன்சோலில் சரிபாருங்கள்.",
    },
    admin_dispute_overdue: {
      title: "5 நாட்களாகக் காத்திருக்கும் புகார்",
      body: "{date} {service} பற்றிய புகார் 5 நாட்களாகக் காத்திருக்கிறது. கன்சோலில் முடிவெடுங்கள்.",
    },
    charge_time_requested: {
      title: "கூடுதல் நேரம் கோரப்பட்டுள்ளது",
      body: "{name} {service}-க்கு இன்னும் {hours} கேட்கிறார். {amount} ஒப்புக்கொண்டு செலுத்த அல்லது நிராகரிக்க முன்பதிவைத் திறக்கவும். பயன்படுத்தாத நேரத்துக்கான பணம் வேலை முடிந்ததும் திருப்பித் தரப்படும்.",
      sms: "Sewa: {name} {amount}-க்கு இன்னும் {hours} நேரம் கேட்கிறார். ஒப்புக்கொள்ள அல்லது நிராகரிக்க முன்பதிவைத் திறக்கவும்.",
    },
    charge_extra_requested: {
      title: "கூடுதல் செலவு கோரப்பட்டுள்ளது",
      body: "{name} {service}-இல் {title}-க்கு {amount} செலுத்தக் கேட்கிறார். ஒப்புக்கொண்டு செலுத்த அல்லது நிராகரிக்க முன்பதிவைத் திறக்கவும்.",
      sms: "Sewa: {name} {title}-க்கு {amount} கேட்கிறார். ஒப்புக்கொள்ள அல்லது நிராகரிக்க முன்பதிவைத் திறக்கவும்.",
    },
    charge_paid: {
      title: "வாடிக்கையாளர் செலுத்தினார்",
      body: "{name} {service}-க்கு {amount} செலுத்தினார். இது இந்த வேலைக்கான உங்கள் வருவாயில் சேர்க்கப்படும்.",
    },
    charge_declined: {
      title: "கோரிக்கை நிராகரிக்கப்பட்டது",
      body: "{name} {service}-இல் {amount}-க்கான உங்கள் கோரிக்கையை நிராகரித்தார். முடிவு PIN மூலம் வேலையை முடிக்கலாம்.",
    },
  },
  buttons: {
    booking_request: "ஏற்கவும் அல்லது நிராகரிக்கவும்",
    request_expiring: "கோரிக்கைக்குப் பதிலளிக்கவும்",
    request_missed: "உங்கள் முன்பதிவுகளைப் பார்க்கவும்",
    booking_accepted: "முன்பதிவைப் பார்க்கவும்",
    booking_declined: "உங்கள் முன்பதிவுகளைப் பார்க்கவும்",
    booking_expired: "உங்கள் முன்பதிவுகளைப் பார்க்கவும்",
    cancelled_by_buyer: "முன்பதிவைப் பார்க்கவும்",
    cancelled_by_seller: "முன்பதிவைப் பார்க்கவும்",
    job_reminder: "முன்பதிவைப் பார்க்கவும்",
    seller_arrived: "தொடக்க PIN-ஐக் காட்டவும்",
    job_completed: "சேவை வழங்குநரை மதிப்பிடவும்",
    job_completed_seller: "வேலையைப் பார்க்கவும்",
    refund_sent: "உங்கள் முன்பதிவுகளைப் பார்க்கவும்",
    payout_paid: "உங்கள் வருமானத்தைப் பார்க்கவும்",
    dispute_opened: "புகாரைப் பார்க்கவும்",
    dispute_refunded: "முன்பதிவைப் பார்க்கவும்",
    dispute_refunded_seller: "முன்பதிவைப் பார்க்கவும்",
    dispute_closed: "முன்பதிவைப் பார்க்கவும்",
    dispute_closed_seller: "முன்பதிவைப் பார்க்கவும்",
    ad_approved: "உங்கள் விளம்பரத்தைப் பார்க்கவும்",
    ad_approved_nic: "உங்கள் NIC-ஐ உறுதிசெய்யவும்",
    ad_changes: "உங்கள் விளம்பரத்தைத் திருத்தவும்",
    ad_removed: "உங்கள் விளம்பரங்களைப் பார்க்கவும்",
    ad_hidden: "உங்கள் விளம்பரங்களைப் பார்க்கவும்",
    ad_restored: "உங்கள் விளம்பரங்களைப் பார்க்கவும்",
    nic_approved: "உங்கள் விளம்பரங்களைப் பார்க்கவும்",
    nic_rejected: "உங்கள் NIC-ஐ மீண்டும் அனுப்பவும்",
    strike_added: "உதவி பெறவும்",
    seller_paused: "உதவி பெறவும்",
    company_approved: "நிறுவனக் கணக்கைத் திறக்கவும்",
    company_rejected: "நிறுவனக் கணக்கைப் பார்க்கவும்",
    new_message: "செய்தியைப் படிக்கவும்",
    new_sign_in: "உங்கள் சாதனங்களைச் சரிபார்க்கவும்",
    booking_running_late: "காத்திருக்கவும் அல்லது ரத்துசெய்யவும்",
    booking_provider_late: "உங்கள் தேர்வுகளைப் பார்க்கவும்",
    job_seller_overdue: "வேலையைத் திறக்கவும்",
    booking_no_show: "முன்பதிவைப் பார்க்கவும்",
    booking_customer_absent: "முன்பதிவைப் பார்க்கவும்",
    booking_cancelled_late: "முன்பதிவைப் பார்க்கவும்",
    booking_time_proposed: "ஏற்கவும் அல்லது நிராகரிக்கவும்",
    booking_time_accepted: "முன்பதிவைப் பார்க்கவும்",
    booking_time_declined: "முன்பதிவைப் பார்க்கவும்",
    booking_cancelled_admin: "முன்பதிவைப் பார்க்கவும்",
    booking_cancelled_admin_seller: "உங்கள் முன்பதிவுகளைப் பார்க்கவும்",
    job_not_started: "வேலையைத் திறக்கவும்",
    job_confirm_done: "இப்போது பதிலளிக்கவும்",
    late_mark: "தாமத விதிகளைப் படிக்கவும்",
    plan_expiring: "உங்கள் திட்டத்தைப் புதுப்பிக்கவும்",
    plan_expired: "ஒரு திட்டத்தைத் தேர்ந்தெடுக்கவும்",
    admin_job_stuck: "கன்சோலில் திறக்கவும்",
    admin_dispute_overdue: "பணத்திருப்பங்களைத் திறக்கவும்",
    charge_time_requested: "அங்கீகரிக்கவும் அல்லது நிராகரிக்கவும்",
    charge_extra_requested: "அங்கீகரிக்கவும் அல்லது நிராகரிக்கவும்",
    charge_paid: "வேலையைப் பார்க்கவும்",
    charge_declined: "வேலையைப் பார்க்கவும்",
  } as Record<string, string>,
};

export const notify = { en, si, ta };
export type NoticeKind = keyof typeof en.kinds;
