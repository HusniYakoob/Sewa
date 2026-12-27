/**
 * Ready reasons for console actions, one list per kind of decision. The
 * admin picks one (and can still edit it) or types their own. Lists that
 * say "shown to" are read by the person, so they are written to them.
 */

/** NIC check rejected (shown to the seller). */
export const NIC_REJECT = [
  "The photo of your NIC is blurred or hard to read. Please upload a clear photo.",
  "Part of the NIC is cut off. Please show the whole card, front and back.",
  "The name on your NIC does not match the name on your account.",
  "The selfie does not clearly match the NIC photo. Please take a new selfie in good light.",
  "The NIC number you entered does not match the card.",
  "The NIC looks damaged, expired or not genuine.",
  "Please upload your Sri Lankan National Identity Card, not another document.",
] as const;

/** Ad sent back for changes (shown to the seller). */
export const AD_CHANGES = [
  "Please use photos of your own work. Stock or downloaded images are not allowed.",
  "Please remove phone numbers, emails, links and social media names from the ad.",
  "Please give the ad a title that names the service clearly.",
  "Please say what each package includes and what it does not.",
  "Please check the price and whether it is per job or per hour.",
  "The ad is in the wrong category. Please choose the right category and service type.",
  "Please describe the service in more detail: your experience, tools and the areas you cover.",
] as const;

/** Ad removed (shown to the seller). */
export const AD_REMOVE = [
  "This service is not allowed on Sewa.",
  "The ad asks people to contact or pay you outside Sewa.",
  "The photos are not your own work or are not suitable.",
  "This ad repeats another of your ads.",
  "The ad or its price is misleading.",
  "The changes we asked for were not made.",
] as const;

/** Ad hidden while Sewa looks into it. Shown to the seller. */
export const AD_HIDE = [
  "We are looking into a report about this ad.",
  "We are checking the photos in this ad.",
  "We are checking the prices in this ad.",
  "We are checking that this service is allowed on Sewa.",
  "Buyers have raised concerns about jobs from this ad.",
] as const;

/** Ad shown again after a hide. Kept in the console log. */
export const AD_SHOW = [
  "Checked and the ad is fine.",
  "The seller fixed the problem.",
  "The ad was hidden by mistake.",
] as const;

/** Removed ad put back. Kept in the console log. */
export const AD_RESTORE = [
  "The ad was removed by mistake.",
  "The seller appealed and we agreed.",
  "The seller fixed the problem.",
] as const;

/** Seller paused. */
export const SELLER_PAUSE = [
  "Too many cancellations",
  "Did not turn up for jobs",
  "Customer complaints under review",
  "Asked for contact or payment outside Sewa",
  "Identity check under review",
  "Asked by the seller",
] as const;

/** Account or seller banned. */
export const BAN = [
  "Fraud or a scam",
  "Asked for payment outside Sewa",
  "Harassment, threats or abuse",
  "Fake identity or someone else's NIC",
  "Repeated no-shows or cancellations after warnings",
  "Fake reviews or bookings",
  "Spam",
] as const;

/** Company account not approved (shown to the buyer). */
export const COMPANY_REJECT = [
  "The business registration document is unclear or missing.",
  "The business name does not match the registration document.",
  "We could not verify the registration number.",
  "The registration document has expired.",
] as const;

/** Payout marked failed. */
export const PAYOUT_FAILED = [
  "Account number is wrong",
  "Account name does not match",
  "Bank or branch is wrong",
  "Account is closed or dormant",
  "Bank returned the transfer",
] as const;

/** Booking cancelled by the console (shown to both). */
export const BOOKING_CANCEL = [
  "The provider cannot attend, and the customer agreed to cancel.",
  "The customer asked to cancel, and the provider agreed.",
  "The job could not be done safely or as described.",
  "There was a problem with the payment for this booking.",
  "The booking was made by mistake or twice.",
  "Cancelled after we reviewed a report.",
] as const;

/** Booking marked done by the console. */
export const BOOKING_DONE = [
  "The customer confirmed by phone that the job is done.",
  "The provider sent photos of the finished job.",
  "The customer did not answer and the job is well past its time.",
] as const;

/** Note on a booking (admins only). */
export const BOOKING_NOTE = [
  "Called the provider",
  "Called the customer",
  "The provider is on the way",
  "Waiting for the customer to answer",
  "Asked both for photos",
] as const;

/** Refund or dispute decision note. */
export const REFUND_NOTE = [
  "Refund agreed after review.",
  "Part refund agreed with the customer.",
  "Refund sent by bank transfer.",
  "Not refunded: the job was done as booked.",
] as const;

/** Account details edited in the console (kept in the log). */
export const USER_EDIT = [
  "Asked by the person through Support",
  "Name changed to match their NIC",
  "Phone number or link removed from the text",
  "Offensive or misleading words removed",
  "Spelling corrected",
] as const;

/** Sign-in email or mobile number changed (kept in the log). */
export const CONTACT_CHANGE = [
  "Lost access to the old email, identity checked by Support",
  "Lost the old SIM, identity checked by Support",
  "Typing mistake when signing up",
] as const;

/** Profile photo taken down (kept in the log). */
export const PHOTO_REMOVE = [
  "Not a photo of the person",
  "Offensive or inappropriate photo",
  "Contains a phone number, logo or advert",
  "Asked by the person",
] as const;

/** Every session ended (kept in the log). */
export const SIGN_OUT = [
  "Phone or computer lost or stolen",
  "Someone else may have used the account",
  "Asked by the person",
] as const;

/** Task sent back for changes (shown to the buyer). */
export const TASK_CHANGES = [
  "Please remove phone numbers, emails, links and social media names from the task.",
  "Please give the task a title that says what needs doing.",
  "Please describe the job in more detail: size, materials and access.",
  "The task is in the wrong category. Please choose the right one.",
  "Please use photos of the job itself.",
  "Please check the budget and whether it is for the job or each hour.",
] as const;

/** Task removed (shown to the buyer). */
export const TASK_REMOVE = [
  "This job is not allowed on Sewa.",
  "The task asks providers to contact or pay outside Sewa.",
  "This task repeats another of your tasks.",
  "The task or its photos are not suitable.",
  "The changes we asked for were not made.",
] as const;

/** Task closed by the console (shown to the buyer). */
export const TASK_CLOSE = [
  "The job has been done outside this task.",
  "You asked Sewa to close it.",
  "The date for the job has passed.",
] as const;

/** Offer removed from a task (shown to the provider). */
export const OFFER_REMOVE = [
  "The offer asks the customer to contact or pay outside Sewa.",
  "The price in the offer is misleading.",
  "The offer does not match the task.",
  "The message is not suitable.",
] as const;

/** Question hidden on a task. Kept in the console log. */
export const QUESTION_HIDE = [
  "The question shares contact details.",
  "The question is not suitable.",
  "The question is not about the task.",
] as const;

/** Why a private chat is opened in the console (kept in the log, not shown to the people). */
export const CHAT_OPEN = [
  "Looking into a report about this chat.",
  "Settling a payment or refund dispute on this booking.",
  "Safety check after a warning in this chat.",
  "The customer or provider asked us to look at this chat.",
  "Quality check on this provider's conversations.",
] as const;

/** Review hidden from public pages (kept in the log). */
export const REVIEW_HIDE = [
  "Has a phone number, link or contact details",
  "Abusive, hateful or threatening words",
  "Not about this job or this provider",
  "Written by someone tied to the provider",
  "Personal details about someone",
  "The job is in a dispute that Sewa found in the provider's favour",
] as const;

/** Provider's reply removed (kept in the log). */
export const REPLY_REMOVE = [
  "Has a phone number, link or contact details",
  "Abusive or threatening words",
  "Shares the customer's personal details",
  "Asked by the provider",
] as const;

/** Sewa Credit added or removed by the console (the note is shown to the person). */
export const CREDIT_ADJUST = [
  "Goodwill for a job that did not go well.",
  "Make-up for a problem with the app.",
  "Correction of a credit added by mistake.",
  "Referral credit added by hand after a check.",
  "Promotion credit.",
] as const;
