// Sample data for the local stand-in. Names, places and prices are made up.
const H = 3600000, D = 86400000;
const now = Date.now();
const at = (ms) => new Date(now + ms).toISOString();
// Steady, real-looking ids: the same number always gives the same id.
const id = (n) => {
  const h = require("crypto").createHash("md5").update("sewa-" + n).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

const U = { newbuyer: id(1), newseller: id(2), buyer: id(3), seller: id(4), admin: id(5), seller2: id(6), seller3: id(7), buyer2: id(8) };
const SP = { newseller: id(102), seller: id(104), seller2: id(106), seller3: id(107) };
const PLAN = { starter: id(201), pro: id(202), business: id(203) };

const users = {
  newbuyer: { id: U.newbuyer, email: "amaya@example.com", full_name: "Amaya Jayasinghe", created_at: at(-H) },
  newseller: { id: U.newseller, email: "ruwan@example.com", full_name: "Ruwan Bandara", created_at: at(-H) },
  buyer: { id: U.buyer, email: "nimal@example.com", phone: "+94712345678", full_name: "Nimal Perera" },
  seller: { id: U.seller, email: "fathima@example.com", phone: "+94771234567", full_name: "Fathima Rizwan" },
  admin: { id: U.admin, email: "owner@example.com", full_name: "Sewa Owner" },
  buyer2: { id: U.buyer2, email: "dilan@example.com", phone: "+94763456789", full_name: "Dilan Wickramasinghe" },
};

const profiles = [
  { id: U.newbuyer, role: "buyer", full_name: "Amaya Jayasinghe", email: "amaya@example.com", active_context: "buyer", onboarding_completed: false, created_at: at(-H) },
  { id: U.newseller, role: "seller", full_name: "Ruwan Bandara", email: "ruwan@example.com", phone: "+94785551234", phone_verified: true, active_context: "seller", onboarding_completed: true, created_at: at(-H) },
  { id: U.buyer, role: "buyer", full_name: "Nimal Perera", email: "nimal@example.com", phone: "+94712345678", phone_verified: true, active_context: "buyer", onboarding_completed: true },
  { id: U.seller, role: "seller", full_name: "Fathima Rizwan", email: "fathima@example.com", phone: "+94771234567", phone_verified: true, active_context: "seller", onboarding_completed: true },
  { id: U.admin, role: "admin", staff_roles: ["owner"], full_name: "Sewa Owner", email: "owner@example.com", active_context: "buyer", onboarding_completed: true, created_at: at(-200 * D) },
  { id: id(1870), role: "admin", staff_roles: ["support", "trust"], full_name: "Nadeesha Fernando", email: "nadeesha@example.com", active_context: "buyer", onboarding_completed: true, created_at: at(-60 * D) },
  { id: U.seller2, role: "seller", full_name: "Kasun Silva", active_context: "seller", onboarding_completed: true },
  { id: U.seller3, role: "seller", full_name: "Tharushi Fernando", active_context: "seller", onboarding_completed: true },
  { id: U.buyer2, role: "buyer", full_name: "Dilan Wickramasinghe", active_context: "buyer", onboarding_completed: true },
];

const plans = [
  { task_offers_per_day: 5, id: PLAN.starter, key: "starter", name: "Starter", price_lkr: "0.00", commission_rate: "0.100", ad_limit: 6, sort_order: 1, portfolio_limit: 4 },
  { id: PLAN.pro, key: "pro", name: "Pro", price_lkr: "1490.00", commission_rate: "0.080", ad_limit: 10, sort_order: 2, portfolio_limit: 20 },
  { id: PLAN.business, key: "business", name: "Business", price_lkr: "3990.00", commission_rate: "0.060", ad_limit: 30, sort_order: 3, portfolio_limit: 40 },
];

const seller_profiles = [
  { id: SP.newseller, user_id: U.newseller, plan_id: PLAN.starter, commission_rate: "0.100", rating: "0.00", service_areas: [] },
  { id: SP.seller, user_id: U.seller, gender: "woman", plan_id: PLAN.starter, commission_rate: "0.100", rating: "4.80", total_reviews: 23, total_bookings: 41, nic_verified: true, nic_verified_at: at(-60 * D), description: "Home deep cleaning with my own equipment. Careful, on time, and happy to work around children and pets.", service_areas: ["Colombo 05", "Nugegoda", "Rajagiriya"], created_at: at(-200 * D), handle: "fathima-rizwan-3f2a1", headline: "Home deep cleaning across Colombo, 6 years", profile_public: true, badges: ["top_rated", "quick_reply"], ranked_at: at(-6 * 60000), rank_parts: { quality: 0.912, reliability: 0.947, response: 0.84, profile: 0.8, lift: 1, penalty: 1, score: 0.8901, asked30: 14, quick30: 13, done90: 17, failed90: 0, photo: true, about: true, work_photos: false, areas: true, bank: true } },
  { id: SP.seller2, user_id: U.seller2, gender: "man", plan_id: PLAN.starter, commission_rate: "0.100", rating: "4.60", total_reviews: 12, total_bookings: 19, nic_verified: true, service_areas: ["Dehiwala"] },
  { id: SP.seller3, user_id: U.seller3, plan_id: PLAN.pro, is_pro: true, commission_rate: "0.100", rating: "4.90", total_reviews: 31, total_bookings: 52, nic_verified: true, service_areas: ["Kotte"] },
];

const catList = [["Cleaning", "cleaning", "cleaning_services"], ["Plumbing", "plumbing", "plumbing"], ["Electrical", "electrical", "electrical_services"], ["AC Repair", "ac-repair", "mode_fan"], ["Painting", "painting", "format_paint"], ["Gardening", "gardening", "yard"], ["Pest Control", "pest-control", "pest_control"], ["Handyman", "handyman", "handyman"], ["Other Services", "other", "more_horiz"]];
const REMIND = { cleaning: 3, "ac-repair": 6, "pest-control": 3, gardening: 1 };
const categories = catList.map(([name, slug, icon], i) => ({ id: id(300 + i), name, slug, icon, is_active: true, sort_order: i + 1, description: name, remind_months: REMIND[slug] ?? null }));
const subcategories = [{ id: id(350), category_id: id(300), name: "Deep Cleaning", slug: "deep-cleaning", is_active: true, sort_order: 1, remind_months: 3 }];

const svc = (n, seller, cat, title, price, area, extra = {}) => ({ id: id(400 + n), seller_id: seller, category_id: id(300 + cat), title, description: "Careful, on time work with my own tools. Message me before booking if you are unsure what you need.", price: String(price), price_unit: "job", location_area: area, status: "active", rating: "4.8", total_bookings: 12, created_at: at(-30 * D), ...extra });
const services = [
  svc(1, SP.seller, 0, "Full House Deep Cleaning", 8500, "Colombo 05"),
  svc(2, SP.seller, 0, "Kitchen and Bathroom Clean", 4500, "Nugegoda"),
  svc(3, SP.seller2, 3, "AC Service and Gas Top Up", 6500, "Dehiwala"),
  svc(4, SP.seller3, 1, "Leak and Tap Repairs", 3500, "Kotte"),
  svc(5, SP.seller2, 2, "Wiring, Sockets and Lights", 4000, "Dehiwala"),
  svc(6, SP.seller3, 5, "Garden Clean Up", 5000, "Kotte"),
  svc(7, SP.seller, 0, "Home Help by the Hour", 2000, "Colombo 05", { price_unit: "hour", min_hours: "2" }),
  svc(8, SP.seller, 4, "Interior Wall Painting", 12000, "Nugegoda", { status: "draft", review_status: "pending", submitted_at: at(-3 * H), description: "Two coats on interior walls with filling of small cracks. I bring my own ladders, rollers and drop sheets, and I clean up when done." }),
  svc(9, SP.newseller, 8, "Water Tank Cleaning", 6000, "Maharagama", { status: "draft", review_status: "pending", submitted_at: at(-50 * 60000), custom_category: "Water Tank Cleaning", custom_subcategory: null, description: "Cleaning of concrete and plastic water tanks up to 2,000 litres, with a safe rinse after." }),
  svc(10, SP.seller2, 3, "AC Gas Refill", 7000, "Dehiwala", { review_status: "approved", edited_at: at(-2 * H) }),
  svc(11, SP.newseller, 1, "Bathroom Tap Fixing", 3000, "Maharagama", { status: "draft", review_status: "draft", description: "" }),
  svc(12, SP.newseller, 6, "Termite Treatment", 9000, "Maharagama", { status: "draft", review_status: "changes_needed", review_note: "Please add a photo of your own work and say which chemicals you use.", reviewed_at: at(-D) }),
  svc(13, SP.seller, 0, "Sofa and Carpet Shampoo", 7000, "Colombo 05", { status: "paused", hidden_at: at(-5 * H), hidden_reason: "We are looking into a report about this ad.", hidden_by: U.admin }),
  svc(14, SP.seller2, 2, "Cheap Rewiring Today", 1500, "Dehiwala", { status: "draft", review_status: "removed", review_note: "The ad asks people to contact or pay you outside Sewa.", reviewed_at: at(-2 * D) }),
];
const service_areas = [
  { id: id(480), service_id: id(408), place_id: null, district: "Colombo", name: "Colombo District", sort_order: 0 },
  { id: id(481), service_id: id(409), place_id: null, district: null, name: "Maharagama", lat: 6.848, lng: 79.926, sort_order: 0 },
  { id: id(482), service_id: id(409), place_id: null, district: null, name: "Kottawa", lat: 6.841, lng: 79.965, sort_order: 1 },
];
const blocked_words = [{ word: "scam deal", created_at: at(-5 * D) }];
const service_packages = services.flatMap((s, i) => [
  { id: id(500 + i * 3), service_id: s.id, tier: "basic", name: "Basic", description: "The essentials", price: s.price, price_unit: s.price_unit, sort_order: 1 },
  { id: id(501 + i * 3), service_id: s.id, tier: "standard", name: "Standard", description: "Most chosen", price: String(Number(s.price) * 1.5), price_unit: s.price_unit, sort_order: 2 },
]);

// Bookings in every state the screens need.
const bk = (n, status, schedOffset, extra = {}) => ({
  id: id(600 + n), buyer_id: U.buyer, seller_id: SP.seller, service_id: services[0].id, package_id: service_packages[0].id,
  status, scheduled_at: at(schedOffset), duration_hours: "3", location: "No. 24, Flower Road, Colombo 07", notes: "Two bedrooms, one bathroom. Gate code 2580.",
  service_amount: "8500.00", buyer_fee: "425.00", total_charged: "8925.00", seller_commission: "850.00", seller_net: "7650.00", platform_net: "1275.00",
  paid_at: at(Math.min(schedOffset - 2 * D, -H)), created_at: at(Math.min(schedOffset - 2 * D, -H)), request_expires_at: at(20 * H), ...extra,
});
const hourly = {
  service_id: id(407), package_id: id(518), price_unit: "hour", hourly_rate: "2000.00", min_hours: "2", paid_hours: "3", duration_hours: "3",
  service_amount: "6000.00", buyer_fee: "300.00", total_charged: "6300.00", seller_commission: "600.00", seller_net: "5400.00", platform_net: "900.00",
};
const bookings = [
  bk(1, "pending", 2 * D, { paid_at: at(-1 * H), created_at: at(-1 * H), request_expires_at: at(23 * H) }),
  bk(2, "accepted", 26 * H, { accepted_at: at(-20 * H), seller_approved_at: at(-20 * H) }),
  bk(3, "accepted", -40 * 60000, { accepted_at: at(-D), seller_approved_at: at(-D) }), // seller now 40 minutes late
  bk(4, "arrived", -50 * 60000, { accepted_at: at(-D), arrived_at: at(-35 * 60000) }), // seller waiting 35 minutes for the buyer
  bk(5, "in_progress", -2 * H, { accepted_at: at(-D), arrived_at: at(-2 * H), started_at: at(-115 * 60000) }),
  bk(6, "completed", -3 * D, { accepted_at: at(-4 * D), arrived_at: at(-3 * D), started_at: at(-3 * D), completed_at: at(-3 * D + 3 * H) }),
  bk(7, "accepted", 3 * D, { accepted_at: at(-D), reschedule_proposed_at: at(4 * D), reschedule_requested_by: "buyer", reschedule_note: "Could we move to Saturday morning? Visitors on Friday." }),
  bk(8, "cancelled", -6 * D, { cancelled_at: at(-7 * D), cancelled_by: "buyer", cancel_reason: "Plans changed.", cancellation_fee: "0", outcome: "buyer_cancelled" }),
  bk(9, "accepted", 70 * 60000, { accepted_at: at(-D), seller_approved_at: at(-D), notes: "Blue gate, please park on the road. The dog is friendly." }), // within 3 hours: Running Late shows
  bk(10, "cancelled", -3 * H, { accepted_at: at(-D), arrived_at: at(-3 * H), cancelled_at: at(-2 * H), cancelled_by: "seller", cancel_reason: "The customer was not there.", cancellation_fee: "4462.50", outcome: "customer_absent" }),
  bk(11, "accepted", -5 * 60000, { accepted_at: at(-D), late_reported_at: at(-40 * 60000), late_eta_at: at(25 * 60000) }), // seller said 30 minutes late
  // Hourly (0022): 3 hours at LKR 2,000, shortest booking 2 hours.
  bk(12, "in_progress", -2 * H, { ...hourly, accepted_at: at(-D), arrived_at: at(-2 * H), started_at: at(-100 * 60000) }), // buyer has a More Time request
  bk(13, "in_progress", -H, { ...hourly, accepted_at: at(-D), arrived_at: at(-H), started_at: at(-40 * 60000) }), // nothing asked yet
  bk(14, "completed", -2 * D, { ...hourly, paid_hours: "4", billed_hours: "3", worked_minutes: 165, final_service_amount: "7000.00", final_seller_net: "6300.00", unused_refund: "2100.00", accepted_at: at(-3 * D), arrived_at: at(-2 * D), started_at: at(-2 * D), completed_at: at(-2 * D + 165 * 60000) }),
  bk(15, "accepted", 20 * 60000, { accepted_at: at(-D), seller_approved_at: at(-D), on_way_at: at(-10 * 60000), on_way_eta: at(20 * 60000), notes: "Second floor, flat 4B. Ring twice." }), // seller on the way
  bk(16, "pending", 3 * D, { paid_at: null, request_expires_at: null, credit_used: "2000.00", notes: "Please bring a ladder for the ceiling fans." }), // not paid yet, part by Sewa Credit
  // Sewa Credit (0038): a small job the credit covers in full, and an AC service done in September.
  bk(17, "pending", 4 * D, { paid_at: null, request_expires_at: null, service_id: id(404), service_amount: "2000.00", buyer_fee: "100.00", total_charged: "2100.00", seller_commission: "200.00", seller_net: "1800.00", platform_net: "300.00", credit_used: "2100.00", notes: "Just the kitchen sink." }),
  bk(18, "completed", -92 * D, { service_id: id(404), accepted_at: at(-93 * D), arrived_at: at(-92 * D), started_at: at(-92 * D), completed_at: at(-92 * D + 2 * H), paid_at: at(-94 * D), created_at: at(-94 * D) }),
];
// Every booking is at the customer's pinned Flower Road address; PINs were entered close by.
for (const b of bookings) { b.location_lat = 6.91472; b.location_lng = 79.85731; }
const booking_pins = bookings.map((b, i) => ({
  id: id(700 + i), booking_id: b.id, start_pin: "482913", end_pin: "730551",
  start_pin_verified_at: b.started_at || null, end_pin_verified_at: b.completed_at || null,
  start_pin_lat: b.started_at ? 6.91491 : null, start_pin_lng: b.started_at ? 79.85712 : null, start_pin_accuracy: b.started_at ? 12 : null,
  end_pin_lat: b.completed_at ? 6.91478 : null, end_pin_lng: b.completed_at ? 79.85745 : null, end_pin_accuracy: b.completed_at ? 9 : null,
}));
// Chargebacks: two open (one for a job, one for a plan), one settled.
// System health (0043): grouped errors and the alerts sent about them.
const app_error_groups = [
  { fingerprint: "e1", source: "client", path: "/chats/9b2c", message: "Failed to fetch", times: 5, people: 3, first_at: at(-20 * H), last_at: at(-35 * 60000), stack: null },
  { fingerprint: "e2", source: "email", path: "outbox", message: "Email service answered 429: too many requests", times: 2, people: 0, first_at: at(-6 * H), last_at: at(-5 * H), stack: null },
  { fingerprint: "e3", source: "server", path: "GET /booking/[id]", message: "Cannot read properties of null (reading 'scheduled_at')", times: 1, people: 1, first_at: at(-4 * D), last_at: at(-4 * D), stack: "TypeError: Cannot read properties of null (reading 'scheduled_at')\n    at BookingPage (src/app/(app)/booking/[id]/page.tsx:212:31)\n    at renderWithHooks (react-dom-server.js:1)" },
];
const system_alerts = [
  { alert_key: "new_errors", reason: "1 new kind of error in the last 10 minutes, for example: Email service answered 429: too many requests", times: 2, first_at: at(-3 * D), last_sent_at: at(-6 * H) },
];
// Fraud flags (0042): what fraud_flags() would find, and two already checked.
const fraud_flags = [
  { kind: "shared_device", flag_key: "shared_device:a1", people: [U.seller2, U.buyer2], strength: "high", detail: { devices: 1, device: "Samsung Galaxy A15", booked_each_other: true, invited_each_other: false }, last_at: at(-5 * H) },
  { kind: "pair_cancels", flag_key: "pair_cancels:b1", people: [U.buyer, U.seller3], strength: "medium", detail: { cancels: 4, by_customer: 1, by_provider: 3 }, last_at: at(-D) },
  { kind: "refund_pattern", flag_key: "refund_pattern:c1", people: [U.buyer2], strength: "medium", detail: { reports_90_days: 3, refunded_jobs: 2, jobs: 4 }, last_at: at(-2 * D) },
  { kind: "shared_device", flag_key: "shared_device:d1", people: [U.buyer, U.newbuyer], strength: "medium", detail: { devices: 1, device: "Chrome on Windows", booked_each_other: false, invited_each_other: false }, last_at: at(-9 * D) },
];
const fraud_flag_checks = [
  { flag_key: "shared_device:d1", kind: "shared_device", note: "Father and son on the family computer. Called both, no harm.", checked_by: U.admin, checked_at: at(-8 * D) },
  { flag_key: "pair_cancels:z9", kind: "pair_cancels", note: "Rain on three Saturdays in a row. Gardening jobs moved, not paid outside.", checked_by: U.admin, checked_at: at(-20 * D) },
];
const app_versions = [
  { platform: "android", latest: "1.1.0", minimum: "1.0.0", store_url: "https://play.google.com/store/apps/details?id=lk.sewa.app", updated_at: new Date(Date.now() - 2 * 86400000).toISOString(), updated_by: null },
  { platform: "ios", latest: "1.1.0", minimum: "1.0.0", store_url: null, updated_at: new Date(Date.now() - 2 * 86400000).toISOString(), updated_by: null },
];
const customer_prefs = [{ user_id: U.buyer, provider_gender: "women", updated_at: new Date(Date.now() - 3 * 86400000).toISOString() }];
const privacy_requests = [
  { id: id(2601), user_id: U.buyer, kind: "erase", details: "Please erase the old address in Kandy from my saved places and from my past bookings if you can.", status: "open", due_at: at(16 * D), reply: null, created_at: at(-5 * D), resolved_at: null, resolved_by: null },
  { id: id(2602), user_id: U.buyer2, kind: "correct", details: "My name is spelt wrong on my account. It should be Dilan Wickramasinghe, not Dilan Wickramasinha.", status: "open", due_at: at(2 * D), reply: null, created_at: at(-19 * D), resolved_at: null, resolved_by: null },
  { id: id(2603), user_id: U.seller2, kind: "object", details: "I do not want my profile to appear in the top providers list on the home page.", status: "open", due_at: at(-3 * D), reply: null, created_at: at(-24 * D), resolved_at: null, resolved_by: null },
  { id: id(2604), user_id: U.buyer, kind: "copy", details: "Please send me the photos the provider took of my house on the cleaning job.", status: "done", due_at: at(-20 * D), reply: "The before and after photos from your 14 Nov cleaning job are now in Download My Data, under your bookings.", created_at: at(-40 * D), resolved_at: at(-33 * D), resolved_by: U.admin },
  { id: id(2605), user_id: U.buyer, kind: "erase", details: "Please delete the payment record of my AC repair.", status: "refused", due_at: at(-50 * D), reply: "Payment records must be kept for accounting under tax law. Your name has been removed from it where the law allows.", created_at: at(-70 * D), resolved_at: at(-62 * D), resolved_by: U.admin },
];
const data_incidents = [
  { id: id(2651), title: "Payout file sent to the wrong address", what_happened: "A payout file for one run was emailed to a staff member's personal address instead of the work address. It was deleted from that inbox the same hour.", data_kinds: "Provider names, bank account numbers", people_affected: 6, serious: false, found_at: at(-12 * D), authority_told_at: null, people_told_at: null, status: "closed", notes: "Owner decided it was not serious: one trusted reader, deleted at once. Payout files now go only through the console.", created_by: U.admin, decided_by: U.admin, created_at: at(-12 * D), closed_at: at(-11 * D) },
  { id: id(2652), title: "Unknown sign-in attempts on the console", what_happened: "Many failed sign-in attempts on one staff account from an address abroad. No sign-in succeeded; two-step sign-in held.", data_kinds: "None known", people_affected: 0, serious: null, found_at: at(-1 * D), authority_told_at: null, people_told_at: null, status: "open", notes: null, created_by: U.admin, decided_by: null, created_at: at(-1 * D), closed_at: null },
];
const retention_runs = [0, 1, 2, 3, 4].map((n) => ({ id: id(2680 + n), ran_at: at(-n * D - 3 * H), counts: { devices: [2, 0, 1, 0, 3][n], attempt_counters: [148, 132, 160, 121, 139][n], pin_places: [0, 1, 0, 0, 2][n], unsent_messages: [1, 0, 0, 2, 0][n], help_chats: [0, 0, 1, 0, 0][n] } }));
const chargebacks = [
  { id: id(1901), order_id: bookings[5]?.id ?? id(1999), kind: "booking", booking_id: bookings[5]?.id ?? null, seller_id: SP.seller, amount: 6300, payhere_payment_id: "320025118734", status: "open", note: null, taken_back: 0, created_at: at(-2 * D), resolved_at: null, resolved_by: null },
  { id: id(1902), order_id: "plan_" + id(1950), kind: "plan", booking_id: null, seller_id: SP.seller2, amount: 1490, payhere_payment_id: "320025090112", status: "open", note: null, taken_back: 0, created_at: at(-6 * H), resolved_at: null, resolved_by: null },
  { id: id(1903), order_id: bookings[6]?.id ?? id(1998), kind: "booking", booking_id: bookings[6]?.id ?? null, seller_id: SP.seller, amount: 4200, payhere_payment_id: "320024977310", status: "won", note: "Bank accepted the PIN and photo proof.", taken_back: 0, created_at: at(-20 * D), resolved_at: at(-12 * D), resolved_by: U.admin },
];
const ch = (n, b, kind, status, service, extra = {}) => ({
  id: id(1300 + n), booking_id: b.id, kind, title: null, hours: null, service_amount: String(service), buyer_fee: String(service * 0.05),
  total: String(service * 1.05), seller_commission: String(service * 0.1), seller_net: String(service * 0.9), status,
  requested_at: at(-30 * 60000), answered_at: status === "requested" ? null : at(-20 * 60000), paid_at: status === "paid" ? at(-20 * 60000) : null, created_at: at(-30 * 60000), ...extra,
});
const booking_charges = [
  ch(1, bookings[4], "extra", "requested", 1200, { title: "Replace the broken tap washer" }),
  ch(2, bookings[11], "extra", "paid", 1500, { title: "Cleaning supplies for the oven", requested_at: at(-80 * 60000) }),
  ch(3, bookings[11], "time", "requested", 2000, { hours: "1" }),
  ch(4, bookings[13], "time", "paid", 2000, { hours: "1", requested_at: at(-2 * D + 2 * H) }),
  ch(5, bookings[13], "extra", "paid", 1000, { title: "Curtain wash" }),
  ch(6, bookings[13], "extra", "declined", 3000, { title: "Window grill painting" }),
];
const payments = bookings.filter((b) => b.paid_at).map((b, i) => ({ id: id(800 + i), booking_id: b.id, buyer_id: b.buyer_id, seller_id: b.seller_id, amount: b.total_charged, credit_amount: b.id === id(606) ? "1500.00" : "0", currency: "LKR", status: "succeeded", escrow_status: b.status === "completed" ? "released" : "held", payhere_order_id: b.id, payhere_payment_id: "320025" + i, payment_method: "VISA" })).concat(
  booking_charges.filter((c) => c.status === "paid").map((c, i) => {
    const b = bookings.find((x) => x.id === c.booking_id);
    return { id: id(850 + i), booking_id: b.id, charge_id: c.id, buyer_id: b.buyer_id, seller_id: b.seller_id, amount: c.total, currency: "LKR", status: "succeeded", escrow_status: "held", payhere_order_id: "charge_" + c.id, payhere_payment_id: "320090" + i, payment_method: "VISA" };
  }),
);

const conversations = [
  { id: id(900), buyer_id: U.buyer, seller_id: SP.seller, booking_id: bookings[1].id, created_at: at(-D), updated_at: at(-4 * 60000), buyer_last_read_at: at(-6 * 60000), seller_last_read_at: at(-3 * 60000) },
  { id: id(902), buyer_id: U.buyer2, seller_id: SP.seller2, booking_id: null, created_at: at(-3 * D), updated_at: at(-2 * D), buyer_last_read_at: at(-2 * D), seller_last_read_at: at(-2 * D) },
];
const mins = (n) => at(-n * 60000);
const messages = [
  { id: id(950), conversation_id: id(900), sender_id: U.buyer, type: "text", body: "Hi Fathima, is it fine if I leave the key with the security guard?", created_at: at(-3 * H) },
  { id: id(951), conversation_id: id(900), sender_id: U.seller, type: "text", body: "Yes, that is fine. I will message when I reach.", created_at: at(-3 * H + 4 * 60000) },
  { id: id(952), conversation_id: id(900), sender_id: U.buyer, type: "photo", photo_url: id(900) + "/home-organization.jpg", created_at: at(-3 * H + 6 * 60000) },
  { id: id(953), conversation_id: id(900), sender_id: U.buyer, type: "text", body: "This is the cupboard I mentioned, please start with it.", created_at: at(-3 * H + 7 * 60000) },
  { id: id(954), conversation_id: id(900), sender_id: U.seller, type: "text", body: "Noted. Next time you can pay me directly by bank transfer, it is cheaper without the app.", warning: "pay_outside", created_at: mins(40) },
  { id: id(955), conversation_id: id(900), sender_id: U.buyer, type: "text", body: null, unsent_at: mins(33), created_at: mins(35) },
  { id: id(956), conversation_id: id(900), sender_id: U.buyer, type: "text", body: "I prefer to pay in the app, thank you.", created_at: mins(30) },
  { id: id(957), conversation_id: id(900), sender_id: U.seller, type: "text", body: "Sure, no problem. See you tomorrow at 9.", created_at: mins(4) },
  { id: id(960), conversation_id: id(902), sender_id: U.buyer2, type: "text", body: "Can you come a little earlier on Saturday?", created_at: at(-2 * D - H) },
  { id: id(961), conversation_id: id(902), sender_id: U.seller2, type: "text", body: "Yes, I can be there by 8 in the morning.", created_at: at(-2 * D) },
];
const message_unsent = [{ message_id: id(955), conversation_id: id(900), sender_id: U.buyer, type: "text", body: "Ok how much if I pay cash?", sent_at: mins(35), unsent_at: mins(33) }];
const message_hides = [];
// Reviews (0037): shown, one with a reply, one waiting to show, one hidden.
const rv = (n, extra) => ({ id: id(980 + n), booking_id: id(1980 + n), reviewer_id: U.buyer2, seller_id: SP.seller, service_id: services[0].id, tags: [], reply: null, replied_at: null, hidden_at: null, hidden_by: null, hidden_reason: null, ...extra });
const reviews = [
  rv(0, { booking_id: bookings[5].id, reviewer_id: U.buyer, rating: 5, comment: "Very thorough and on time. The kitchen looks new.", tags: ["on_time", "tidy", "great_work"], created_at: at(-2 * D), visible_at: at(-2 * D) }),
  rv(1, { rating: 5, comment: "Fathima came early, brought everything and left the house spotless. Booking again next month.", tags: ["on_time", "friendly", "tidy"], created_at: at(-9 * D), visible_at: at(-8 * D), reply: "Thank you Dilan, it was a pleasure. See you next month.", replied_at: at(-8 * D + 3 * H) }),
  rv(2, { reviewer_id: U.newbuyer, rating: 4, comment: "Good clean, a little late because of traffic but she messaged ahead.", tags: ["kept_me_updated", "good_value"], created_at: at(-16 * D), visible_at: at(-15 * D) }),
  rv(3, { reviewer_id: U.newbuyer, rating: 3, comment: "The bathroom tiles needed more work.", created_at: at(-24 * D), visible_at: at(-23 * D) }),
  rv(4, { rating: 5, comment: "Careful with the furniture and very polite.", tags: ["friendly"], created_at: at(-12 * H), visible_at: at(13 * D) }),
  rv(5, { reviewer_id: U.newbuyer, rating: 1, comment: "Call me on 077 123 4567 for the real story.", created_at: at(-30 * D), visible_at: at(-29 * D), hidden_at: at(-28 * D), hidden_by: U.admin, hidden_reason: "Has a phone number, link or contact details" }),
];
// Private ratings providers gave customers (0037). Customers never read these.
const buyer_ratings = [
  { id: id(1990), booking_id: bookings[5].id, seller_id: SP.seller, buyer_id: U.buyer, rating: 5, tags: ["ready_on_time", "clear_instructions"], note: null, created_at: at(-2 * D) },
  { id: id(1991), booking_id: id(1995), seller_id: SP.seller2, buyer_id: U.buyer, rating: 4, tags: ["respectful"], note: "Gate code changed on the day, otherwise easy.", created_at: at(-20 * D) },
];

const ev = (n, b, actor, kind, offset, data = {}) => ({ id: 5000 + n, booking_id: b.id, actor, actor_id: null, kind, data, created_at: at(offset) });
const booking_events = [
  ev(31, bookings[1], "seller", "accepted", -20 * H, { from: "pending" }),
  ev(32, bookings[5], "seller", "accepted", -4 * D, { from: "pending" }),
  ev(33, bookings[5], "seller", "on_way", -3 * D - 30 * 60000, {}),
  ev(34, bookings[5], "seller", "arrived", -3 * D, { from: "accepted" }),
  ev(35, bookings[5], "seller", "in_progress", -3 * D + 5 * 60000, { from: "arrived" }),
  ev(36, bookings[5], "seller", "completed", -3 * D + 3 * H, { from: "in_progress" }),
  ev(1, bookings[2], "buyer", "requested", -2 * D, { total: 8925 }),
  ev(2, bookings[2], "buyer", "paid", -2 * D + 60000, { total: 8925 }),
  ev(3, bookings[2], "seller", "accepted", -D, { from: "pending" }),
  ev(4, bookings[9], "buyer", "requested", -2 * D),
  ev(5, bookings[9], "buyer", "paid", -2 * D + 60000, { total: 8925 }),
  ev(6, bookings[9], "seller", "accepted", -D, { from: "pending" }),
  ev(7, bookings[9], "seller", "arrived", -3 * H, { from: "accepted" }),
  ev(8, bookings[9], "seller", "cancelled", -2 * H, { from: "arrived", outcome: "customer_absent", reason: "The customer was not there.", fee: 4462.5 }),
  ev(9, bookings[9], "admin", "note", -H, { text: "Called the customer, no answer." }),
  ev(10, bookings[13], "seller", "in_progress", -2 * D, { from: "arrived" }),
  ev(11, bookings[13], "seller", "charge_requested", -2 * D + 60 * 60000, { kind: "time", hours: 1, total: 2100 }),
  ev(12, bookings[13], "buyer", "charge_paid", -2 * D + 65 * 60000, { kind: "time", hours: 1, total: 2100 }),
  ev(13, bookings[13], "seller", "charge_requested", -2 * D + 90 * 60000, { kind: "extra", title: "Window grill painting", total: 3150 }),
  ev(14, bookings[13], "buyer", "charge_declined", -2 * D + 95 * 60000, { kind: "extra", total: 3150 }),
  ev(15, bookings[13], "seller", "completed", -2 * D + 165 * 60000, { from: "in_progress" }),
  ev(16, bookings[13], "system", "billed", -2 * D + 165 * 60000, { minutes: 165, hours: 3, paid_hours: 4, refund: 2100 }),
];
const refunds = [
  { id: id(1200), payment_id: id(809), booking_id: bookings[9].id, requester_id: U.buyer, amount: "4462.50", reason: "other", explanation: "Refund less the 50% late fee: the customer was not there after 30 minutes.", status: "completed", refund_method: "original", kind: "customer_absent", sent_reference: "PH-RF-58213", sent_at: at(-H), processed_at: at(-H), created_at: at(-2 * H) },
  { id: id(1201), payment_id: id(852), booking_id: bookings[13].id, requester_id: U.buyer, amount: "1050.00", reason: "other", explanation: "Unused hours on an hourly job.", status: "approved", refund_method: "original", kind: "unused_time", created_at: at(-2 * D + 165 * 60000) },
  { id: id(1202), payment_id: id(851), booking_id: bookings[13].id, requester_id: U.buyer, amount: "1050.00", credit_amount: "400.00", reason: "other", explanation: "Unused hours on an hourly job.", status: "approved", refund_method: "original", kind: "unused_time", created_at: at(-2 * D + 165 * 60000) },
];
const app_settings = ["signups", "bookings", "payments", "corporate"].map((k) => ({ key: k, enabled: true, updated_at: at(-D) })).concat(["boosts", "pro_plans", "maintenance", "sms_alerts"].map((k) => ({ key: k, enabled: false, updated_at: at(-D) })));
const notifications = [
  { id: id(990), user_id: U.buyer, kind: "booking_accepted", data: { service: "Full House Deep Cleaning", seller_name: "Fathima Rizwan", scheduled_at: bookings[1].scheduled_at }, link: "/booking/" + bookings[1].id, created_at: at(-2 * H) },
  { id: id(991), user_id: U.buyer, kind: "task_offer", data: { task: "Fix a leaking kitchen tap", name: "Kasun Perera", amount: 4500 }, link: "/tasks", created_at: at(-5 * H), read_at: at(-4 * H) },
  { id: id(992), user_id: U.buyer, kind: "refund_sent", data: { amount: 2500, service: "AC Service" }, link: "/bookings", created_at: at(-26 * H) },
  { id: id(993), user_id: U.buyer, kind: "new_sign_in", data: { browser: "Chrome", os: "Windows", at: at(-4 * 24 * H), city: "Kandy", country: "LK" }, link: null, created_at: at(-4 * 24 * H), read_at: at(-4 * 24 * H) },
  { id: id(985), user_id: U.buyer, kind: "job_review_nudge", data: { service: "AC Service and Gas Top Up", seller_name: "Ruwan Jayasinghe", step: 1 }, link: "/booking/" + bookings[0].id, created_at: at(-40 * 60000) },
  { id: id(986), user_id: U.buyer, kind: "privacy_done", data: { kind: "copy" }, link: "/settings/privacy/requests", created_at: at(-33 * 24 * H), read_at: at(-33 * 24 * H) },
  { id: id(987), user_id: U.seller, kind: "job_rate_customer", data: { service: "Full House Deep Cleaning", buyer_name: "Nimal Perera", step: 2 }, link: "/booking/" + bookings[0].id, created_at: at(-3 * H) },
  { id: id(988), user_id: U.buyer, kind: "job_review_last", data: { service: "Garden Clean Up", seller_name: "Nimal Silva", step: 3, until: at(2 * 24 * H) }, link: "/bookings", created_at: at(-7 * 24 * H), read_at: at(-7 * 24 * H) },
  { id: id(994), user_id: U.buyer, kind: "job_completed", data: { service: "Garden Clean Up", seller_name: "Nimal Silva" }, link: "/bookings", created_at: at(-12 * 24 * H), read_at: at(-12 * 24 * H) },
];
notifications.push(
  { id: id(1860), user_id: U.seller, kind: "booking_request", data: { service: "Full House Deep Cleaning", buyer_name: "Nimal Perera", scheduled_at: at(2 * D) }, link: "/booking/" + id(601), created_at: at(-H) },
  { id: id(1861), user_id: U.seller, kind: "job_completed_seller", data: { service: "Full House Deep Cleaning", amount: 7650 }, link: "/booking/" + id(606), created_at: at(-3 * D + 3 * H) },
  { id: id(1862), user_id: U.seller, kind: "payout_paid", data: { amount: 18000, reference: "CB-TRF-77120" }, link: "/earnings/payouts/" + id(1300), created_at: at(-2 * D), read_at: at(-2 * D) },
  { id: id(1863), user_id: U.seller, kind: "bank_changed", data: { bank: "Commercial Bank", last4: "5678", until: at(40 * H) }, link: "/earnings/bank", created_at: at(-8 * H), read_at: at(-7 * H) },
);
const wallet_entries = [{ id: id(995), seller_id: SP.seller, booking_id: bookings[5].id, type: "earning", amount: "7650.00", status: "pending", available_at: at(-3 * D + 75 * H) }];

const wh = { "0": null, "1": { open: "08:00", close: "18:00" }, "2": { open: "08:00", close: "18:00" }, "3": { open: "08:00", close: "18:00" }, "4": { open: "08:00", close: "18:00" }, "5": { open: "08:00", close: "18:00" }, "6": { open: "09:00", close: "13:00" } };
seller_profiles.forEach((s) => { s.working_hours = wh; });
const seller_holidays = [{ seller_id: SP.seller, starts_on: "2026-12-24", ends_on: "2026-12-26", note: "Christmas with family" }];

const nic_verifications = [{ id: id(1401), user_id: U.newseller, nic_masked: "*********456V", full_name: "Ruwan Bandara", date_of_birth: "1995-09-02", document_url: "nic/ruwan/handyman.jpg", selfie_url: "nic/ruwan/guest.jpg", status: "pending", nic_last4: "456V", created_at: at(-2 * H), updated_at: at(-2 * H) }, { id: id(1400), user_id: U.seller, nic_masked: "*********123V", full_name: "Fathima Rizwan", date_of_birth: "1992-04-18", status: "approved", nic_last4: "123V", created_at: at(-40 * D), reviewed_at: at(-39 * D), documents_deleted_at: at(-39 * D) }];
const seller_payout_accounts = [{ seller_id: SP.seller, account_name: "F Rizwan", account_number: "0012345678", bank_name: "Commercial Bank of Ceylon PLC", branch: "Wellawatte", bank_code: "7056", branch_code: "010", verified_at: null, updated_at: at(-5 * D), hold_until: at(40 * H) }];
const payouts = [{ id: id(1300), seller_id: SP.seller, amount: "18000.00", status: "completed", bank_account_name: "F Rizwan", bank_account_number: "0012345678", bank_name: "Commercial Bank", bank_branch: "Wellawatte", bank_reference: "CB-TRF-77120", requested_at: at(-3 * D), processed_at: at(-2 * D), created_at: at(-3 * D) }];
const booking_photos = [
  { id: id(1501), booking_id: id(605), stage: "before", path: "jobs/a/laundry.jpg", uploaded_by: U.seller, created_at: at(-110 * 60000) },
  { id: id(1502), booking_id: id(605), stage: "before", path: "jobs/a/home-organization.jpg", uploaded_by: U.seller, created_at: at(-109 * 60000) },
  { id: id(1503), booking_id: id(605), stage: "after", path: "jobs/a/cleaning.jpg", uploaded_by: U.seller, created_at: at(-10 * 60000) },
  { id: id(1504), booking_id: id(606), stage: "before", path: "jobs/b/home-organization.jpg", uploaded_by: U.seller, created_at: at(-3 * D) },
  { id: id(1505), booking_id: id(606), stage: "after", path: "jobs/b/cleaning.jpg", uploaded_by: U.seller, created_at: at(-3 * D + 2 * H) },
];
const saved_addresses = [
  { id: id(1601), user_id: U.buyer, label: "Home", address: "No. 24, Flower Road, Colombo 07", notes: "Blue gate, please park on the road.", created_at: at(-20 * D), last_used_at: at(-2 * D), lat: 6.91472, lng: 79.85731 },
  { id: id(1602), user_id: U.buyer, label: "Amma's House", address: "15 Temple Lane, Nugegoda", notes: "", created_at: at(-40 * D), last_used_at: at(-15 * D) },
];
const money_checks = [{ id: id(901), ran_at: at(-6 * H), problems: [{ check: "stuck_refunds", count: 1 }, { check: "failed_messages", count: 2 }] }];
const known_devices = [
  { user_id: U.seller, device_hash: "a".repeat(64), label: "Chrome on Android", browser: "Chrome", os: "Android", city: "Colombo", country: "LK", first_seen_at: at(-40 * D), last_seen_at: at(-2 * H) },
  { user_id: U.seller, device_hash: "b".repeat(64), label: "Safari on iPhone", browser: "Safari", os: "iOS", city: "Dehiwala", country: "LK", first_seen_at: at(-10 * D), last_seen_at: at(-3 * D) },
];
const STAFF = id(1870);
const support_tickets = [
  { id: id(1800), user_id: U.buyer, booking_id: bookings[1].id, topic: "refund", queue: "money", status: "waiting", assigned_to: STAFF, last_message_at: mins(50), last_user_message_at: at(-3 * H), user_read_at: mins(70), created_at: at(-3 * H) },
  { id: id(1801), user_id: U.buyer2, booking_id: null, topic: "unsafe", queue: "safety", status: "open", assigned_to: null, last_message_at: mins(12), last_user_message_at: mins(12), user_read_at: mins(12), created_at: mins(15) },
  { id: id(1802), user_id: U.seller, booking_id: bookings[1].id, topic: "not_home", queue: "general", status: "solved", assigned_to: U.admin, rating: null, last_message_at: at(-2 * D), last_user_message_at: at(-2 * D - H), user_read_at: at(-2 * D), solved_at: at(-2 * D), created_at: at(-2 * D - 2 * H) },
  { id: id(1803), user_id: U.newbuyer, booking_id: null, topic: "account", queue: "general", status: "open", assigned_to: null, last_message_at: at(-5 * H), last_user_message_at: at(-5 * H), user_read_at: at(-5 * H), created_at: at(-5 * H) },
];
const support_messages = [
  { id: id(1820), ticket_id: id(1800), sender_id: U.buyer, from_staff: false, internal: false, body: "I cancelled the cleaning I booked for last week but I have not seen the refund on my card yet.", created_at: at(-3 * H) },
  { id: id(1821), ticket_id: id(1800), sender_id: STAFF, from_staff: false, internal: true, body: "PayHere shows the refund was sent on Monday. Reference checked.", created_at: mins(55) },
  { id: id(1822), ticket_id: id(1800), sender_id: STAFF, from_staff: true, internal: false, body: "Your refund was sent on Monday. It can take a few working days to reach your card. You can follow it in Refunds.", created_at: mins(50) },
  { id: id(1830), ticket_id: id(1801), sender_id: U.buyer2, from_staff: false, internal: false, body: "I pressed SOS on this booking.\nMy place: https://maps.google.com/?q=6.90123,79.85321", created_at: mins(15) },
  { id: id(1831), ticket_id: id(1801), sender_id: U.buyer2, from_staff: false, internal: false, body: "The person who came is not the provider on the app and is refusing to leave.", created_at: mins(12) },
  { id: id(1840), ticket_id: id(1802), sender_id: U.seller, from_staff: false, internal: false, body: "I waited 30 minutes at the house and nobody answered the gate.", created_at: at(-2 * D - 2 * H) },
  { id: id(1841), ticket_id: id(1802), sender_id: STAFF, from_staff: true, internal: false, body: "Thank you for waiting. You can mark the customer as not available on the booking; your share of the fee is paid after 72 hours.", created_at: at(-2 * D) },
  { id: id(1850), ticket_id: id(1803), sender_id: U.newbuyer, from_staff: false, internal: false, body: "Please change my email address to my new work email.", created_at: at(-5 * H) },
];
// A closed SOS alert (an open one would show its red bar on every console screen).
const sos_alerts = [{ id: id(1860), user_id: U.buyer2, booking_id: null, ticket_id: id(1801), lat: 6.90123, lng: 79.85321, handled_at: mins(5), handled_by: STAFF, handled_note: "Called her; the person left. Police were not needed.", created_at: mins(15) }];
const reports = [{ id: id(1500), reporter_id: U.buyer, reported_user_id: U.seller, booking_id: null, category: "Late", subject: "Came 40 minutes late", details: "Arrived late without a message.", status: "open", created_at: at(-4 * D) }, { id: id(1502), reporter_id: U.buyer, reported_user_id: U.seller, booking_id: bookings[1].id, category: "chat_message", subject: "pay_outside", details: "Asked me to pay outside the app.", message_id: id(954), message_body: "Noted. Next time you can pay me directly by bank transfer, it is cheaper without the app.", status: "open", created_at: mins(25) }];
const audit_logs = [
  { id: id(1600), admin_id: U.admin, action: "approved_nic", entity_type: "profile", entity_id: U.seller, note: null, created_at: at(-39 * D) },
  { id: id(1601), admin_id: U.admin, action: "set_plan", entity_type: "seller_profile", entity_id: SP.seller, note: null, created_at: at(-12 * D) },
  { id: id(1602), admin_id: U.admin, action: "opened_chat", entity_type: "conversation", entity_id: id(900), note: "Looking into a report about this chat.", created_at: mins(20) },
];
const notification_settings = [{ user_id: U.seller, bookings: true, messages: true, promo: false }];

// Post a Task
const T = { review: id(1600), open: id(1601), near: id(1602), changes: id(1603) };
const task = (tid, buyer, status, title, extra = {}) => ({ id: tid, buyer_id: buyer, category_id: id(300), subcategory_id: null, title, details: "Two bedroom flat, about 900 square feet. Kitchen needs a deep clean and the bathroom tiles need scrubbing. Parking is on the road.", place_id: "gn-1232807", area_name: "Nugegoda", district: "Colombo", lat: 6.8649, lng: 79.8997, when_type: "before", when_date: new Date(now + 6 * D).toISOString().slice(0, 10), time_of_day: "morning", budget: "9000", budget_unit: "job", status, review_note: null, reviewed_at: null, reviewed_by: null, submitted_at: at(-3 * H), opened_at: null, expires_at: null, closed_at: null, accepted_offer_id: null, booking_id: null, created_at: at(-3 * H), updated_at: at(-3 * H), ...extra });
const tasks = [
  task(T.review, U.buyer, "review", "Deep Clean a Two Bedroom Flat"),
  task(T.open, U.buyer, "open", "Clean Before Moving Out", { opened_at: at(-20 * H), expires_at: at(52 * H), reviewed_at: at(-20 * H), created_at: at(-D), submitted_at: at(-D) }),
  task(T.near, U.buyer2, "open", "Sofa and Carpet Shampoo in Nugegoda", { budget: null, when_type: "flexible", when_date: null, time_of_day: "any", opened_at: at(-5 * H), expires_at: at(67 * H), created_at: at(-6 * H) }),
  task(T.changes, U.buyer, "changes", "Garden Clean Up", { category_id: id(305), review_note: "Please describe the job in more detail: size, materials and access.", reviewed_at: at(-2 * H), created_at: at(-2 * D) }),
];
const task_photos = [];
const seller_photos = ["cleaning", "home-organization", "laundry", "cooking", "elderly-care", "baby-care"].slice(0, 4).map((n, i) => ({ id: id(1800 + i), seller_id: SP.seller, path: `${SP.seller}/${n}.jpg`, caption: null, sort_order: i + 1, created_at: at(-(10 + i) * D) }));
const service_photos = [
  ...["cleaning", "home-organization", "laundry"].map((n, i) => ({ id: id(1820 + i), service_id: id(401), path: `${id(401)}/${n}.jpg`, sort_order: i + 1, created_at: at(-30 * D) })),
  { id: id(1830), service_id: id(408), path: `${id(408)}/painting.jpg`, sort_order: 1, created_at: at(-3 * H) },
];
const companies = [{ id: id(1850), name: "Lanka Office Solutions (Pvt) Ltd", br_number: "PV 00123456", contact_name: "Shehan Gunawardena", contact_phone: "+94112345678", contact_email: "office@example.com", billing_address: "45 Galle Road, Colombo 03", status: "pending", rejection_reason: null, created_by: U.buyer2, created_at: at(-5 * H), updated_at: at(-5 * H) }];
const task_questions = [
  { id: id(1650), task_id: T.open, seller_id: SP.seller2, question: "Is there water and power in the flat on the day?", answer: "Yes, both are on until the end of the month.", answered_at: at(-10 * H), hidden_at: null, hidden_by: null, created_at: at(-15 * H) },
  { id: id(1651), task_id: T.open, seller_id: SP.seller3, question: "Do you need the windows done on the outside too?", answer: null, answered_at: null, hidden_at: null, hidden_by: null, created_at: at(-4 * H) },
];
const task_offers = [
  { id: id(1700), task_id: T.open, seller_id: SP.seller2, service_id: id(403), price_unit: "job", amount: "8500", hours: null, message: "I can bring two people and finish in one morning. Products and equipment included.", start_at: at(3 * D), status: "active", low_price: false, removed_reason: null, created_at: at(-12 * H), updated_at: at(-12 * H) },
  { id: id(1701), task_id: T.open, seller_id: SP.seller3, service_id: id(404), price_unit: "hour", amount: "1500", hours: 4, message: "Hourly, so you only pay for the time it takes. I have done many move out cleans.", start_at: at(2 * D), status: "active", low_price: false, removed_reason: null, created_at: at(-6 * H), updated_at: at(-6 * H) },
  { id: id(1702), task_id: T.open, seller_id: SP.seller, service_id: id(401), price_unit: "job", amount: "3000", hours: null, message: "Quick clean at a low price, available this week.", start_at: at(4 * D), status: "active", low_price: true, removed_reason: null, created_at: at(-2 * H), updated_at: at(-2 * H) },
];

// Sewa Credit, Invite Friends and Remind Me (0038).
const REF = { dilan: id(2001), amaya: id(2002), tharushi: id(2003) };
const credit_entries = [
  { id: id(2100), user_id: U.buyer, amount: "500.00", kind: "referral", referral_id: REF.dilan, created_at: at(-20 * D) },
  { id: id(2101), user_id: U.buyer, amount: "1000.00", kind: "admin", note: "Goodwill for a job that did not go well.", created_by: STAFF, created_at: at(-10 * D) },
  { id: id(2102), user_id: U.buyer, amount: "3500.00", kind: "refund", booking_id: id(608), refund_id: null, created_at: at(-6 * D) },
  { id: id(2103), user_id: U.buyer, amount: "-1500.00", kind: "spend", booking_id: id(606), created_at: at(-4 * D) },
  { id: id(2104), user_id: U.buyer2, amount: "500.00", kind: "referral", referral_id: REF.dilan, created_at: at(-20 * D) },
];
const referral_rules = [{ id: 1, enabled: true, referrer_amount: 500, friend_amount: 500, min_cash: 2000, yearly_cap: 10, window_days: 90, updated_at: at(-12 * D), updated_by: U.admin }];
const referral_codes = [{ user_id: U.buyer, code: "NPX7KQ", created_at: at(-40 * D) }];
const referrals = [
  { id: REF.dilan, code: "NPX7KQ", referrer_id: U.buyer, friend_id: U.buyer2, status: "rewarded", referrer_amount: 500, friend_amount: 500, booking_id: id(1981), expires_at: at(60 * D), decided_at: at(-20 * D), created_at: at(-30 * D) },
  { id: REF.amaya, code: "NPX7KQ", referrer_id: U.buyer, friend_id: U.newbuyer, status: "waiting", referrer_amount: 500, friend_amount: 500, expires_at: at(90 * D - H), created_at: at(-H) },
  { id: REF.tharushi, code: "NPX7KQ", referrer_id: U.buyer, friend_id: U.seller3, status: "blocked", blocked_reason: "phone_used", referrer_amount: 500, friend_amount: 500, expires_at: at(70 * D), decided_at: at(-5 * D), created_at: at(-20 * D) },
];
const reminders = [
  { id: id(2200), user_id: U.buyer, booking_id: id(606), service_id: services[0].id, months: 3, remind_on: new Date(now + 87 * D).toISOString().slice(0, 10), status: "waiting", created_at: at(-3 * D) },
  { id: id(2201), user_id: U.buyer, booking_id: id(618), service_id: id(404), months: 3, remind_on: new Date(now - D).toISOString().slice(0, 10), status: "sent", sent_at: at(-D + 3 * H), created_at: at(-92 * D) },
];

module.exports = {
  id,
  users,
  tables: { app_versions, customer_prefs, app_error_groups, system_alerts, fraud_flags, fraud_flag_checks, privacy_requests, data_incidents, retention_runs, chargebacks, buyer_ratings, seller_holidays, booking_charges, booking_events, refunds, profiles, plans, seller_profiles, categories, subcategories, services, service_areas, blocked_words, service_packages, bookings, booking_pins, payments, conversations, messages, message_unsent, message_hides, support_tickets, support_messages, sos_alerts, reviews, app_settings, notifications, wallet_entries, nic_verifications, seller_payout_accounts, known_devices, reports, audit_logs, notification_settings, tasks, task_photos, seller_photos, task_questions, task_offers, money_checks, payouts, booking_photos, saved_addresses, service_photos, companies, credit_entries, referral_rules, referral_codes, referrals, reminders },
};
