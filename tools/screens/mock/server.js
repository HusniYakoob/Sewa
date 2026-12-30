// Local stand-in for Supabase (auth, REST, storage) so Sewa's real pages can be
// checked as different people. Relationships come from the real schema (fks.txt),
// columns and defaults from cols.txt, data from fixtures.js. Writes are kept in
// memory so flows can be clicked through. Not for anything but local checking.
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.MOCK_PORT || 54399);
const DIR = __dirname;
const CTX_FILE = path.join(DIR, "ctx.txt");
const LOG = process.env.MOCK_LOG === "1";

// ---------- schema ----------
const fks = fs.readFileSync(path.join(DIR, "fks.txt"), "utf8").trim().split("\n").map((l) => {
  const [name, table, column, ref, refcol] = l.split("|");
  return { name, table, column, ref, refcol };
});
const cols = {};
for (const l of fs.readFileSync(path.join(DIR, "cols.txt"), "utf8").trim().split("\n")) {
  const [t, c, type, nullable, def] = l.split("|");
  (cols[t] ||= []).push({ c, type, nullable: nullable === "YES", def });
}
function defaultFor(col) {
  const d = col.def;
  if (/^gen_random_uuid|uuid_generate/.test(d)) return crypto.randomUUID();
  if (/now\(\)/.test(d)) return new Date().toISOString();
  if (/^'(.*)'::/.test(d)) { const v = d.match(/^'(.*)'::/)[1]; return col.type === "ARRAY" ? [] : col.type === "jsonb" ? JSON.parse(v || "{}") : v; }
  if (/^-?\d+(\.\d+)?$/.test(d)) return col.type === "integer" || col.type === "bigint" || col.type === "numeric" ? Number(d) : d;
  if (d === "true" || d === "false") return d === "true";
  if (col.nullable) return null;
  if (col.type === "boolean") return false;
  if (col.type === "numeric") return 0;
  if (col.type === "integer" || col.type === "bigint") return 0;
  if (col.type === "ARRAY") return [];
  if (col.type === "jsonb") return {};
  return null;
}
function fill(table, row) {
  const out = Object.assign({}, row);
  for (const col of cols[table] || []) {
    out[col.c] = col.c in row ? row[col.c] : defaultFor(col);
    // PostgREST sends numeric columns as JSON numbers.
    if (col.type === "numeric" && typeof out[col.c] === "string") out[col.c] = Number(out[col.c]);
  }
  return out;
}

// ---------- data ----------
const db = {};
function load() {
  delete require.cache[require.resolve("./fixtures.js")];
  const fx = require("./fixtures.js");
  for (const t of Object.keys(cols)) db[t] = [];
  for (const [t, rows] of Object.entries(fx.tables)) db[t] = rows.map((r) => fill(t, r));
  db.__users = fx.users;
}
load();
const who = () => { try { return fs.readFileSync(CTX_FILE, "utf8").trim() || "buyer"; } catch { return "buyer"; } };

// ---------- select parsing ----------
function splitTop(s, sep = ",") {
  const out = []; let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === sep && depth === 0) { out.push(cur); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}
function parseSelect(s) {
  return splitTop((s || "*").replace(/\s+/g, " ")).map((item) => {
    const m = item.match(/^(?:([\w]+):)?([\w]+)(?:!([\w]+))?(?:!([\w]+))?\s*\((.*)\)$/s);
    if (m) {
      const hints = [m[3], m[4]].filter(Boolean);
      return { embed: true, alias: m[1] || m[2], table: m[2], inner: hints.includes("inner"), hint: hints.find((h) => h !== "inner" && h !== "left"), sub: parseSelect(m[5]) };
    }
    const a = item.match(/^(?:([\w]+):)?([\w*]+)(?:::\w+)?$/);
    return a ? { col: a[2], alias: a[1] || a[2] } : { col: item, alias: item };
  });
}
function relate(parent, target, alias, hint) {
  const many1 = fks.filter((f) => f.table === parent && f.ref === target);
  const manyHint = hint && fks.find((x) => x.table === target && x.ref === parent && x.name === hint);
  if (manyHint) return { kind: "many", local: manyHint.refcol, remote: manyHint.column };
  let f = many1.find((x) => hint && (x.name === hint || x.column === hint)) || many1.find((x) => x.column === alias + "_id") || (many1.length === 1 ? many1[0] : null);
  if (f) return { kind: "one", local: f.column, remote: f.refcol };
  const many = fks.filter((x) => x.table === target && x.ref === parent);
  f = many.find((x) => hint && (x.name === hint || x.column === hint)) || many[0];
  if (f) return { kind: "many", local: f.refcol, remote: f.column };
  if (many1.length) return { kind: "one", local: many1[0].column, remote: many1[0].refcol };
  return null;
}
function project(table, row, sel) {
  const out = {};
  for (const it of sel) {
    if (it.embed) {
      const r = relate(table, it.table, it.alias, it.hint);
      if (!r) { out[it.alias] = null; continue; }
      const rows = (db[it.table] || []).filter((x) => x[r.remote] === row[r.local] && row[r.local] != null);
      out[it.alias] = r.kind === "one" ? (rows[0] ? project(it.table, rows[0], it.sub) : null) : rows.map((x) => project(it.table, x, it.sub));
    } else if (it.col === "*") Object.assign(out, row);
    else out[it.alias] = row[it.col];
  }
  return out;
}

function widen(sel) { return sel.map((it) => (it.embed ? { ...it, sub: [{ col: "*" }, ...widen(it.sub)] } : it)); }

// ---------- filters ----------
function getPath(obj, p) { return p.split(".").reduce((o, k) => (o == null ? undefined : Array.isArray(o) ? o.map((x) => x?.[k]) : o[k]), obj); }
function cmp(v, op, raw) {
  const val = raw === "null" ? null : raw;
  const num = (x) => (x != null && !isNaN(Number(x)) && typeof x !== "boolean" ? Number(x) : x);
  if (Array.isArray(v) && op !== "cs" && op !== "cd" && op !== "ov") return v.some((x) => cmp(x, op, raw));
  switch (op) {
    case "eq": return String(v) === String(val);
    case "neq": return String(v) !== String(val);
    case "gt": return v != null && num(v) > num(val);
    case "gte": return v != null && num(v) >= num(val);
    case "lt": return v != null && num(v) < num(val);
    case "lte": return v != null && num(v) <= num(val);
    case "is": return val === null ? v == null : String(v) === String(val);
    case "in": { const list = raw.replace(/^\(|\)$/g, "").split(",").map((x) => x.replace(/^"|"$/g, "")); return list.includes(String(v)); }
    case "like": case "ilike": { const re = new RegExp("^" + raw.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/[*%]/g, ".*") + "$", op === "ilike" ? "i" : ""); return v != null && re.test(String(v)); }
    case "cs": { const want = raw.replace(/^\{|\}$/g, "").split(",").filter(Boolean); return Array.isArray(v) && want.every((w) => v.includes(w.replace(/^"|"$/g, ""))); }
    case "ov": { const want = raw.replace(/^\{|\}$/g, "").split(","); return Array.isArray(v) && want.some((w) => v.includes(w)); }
    default: return true;
  }
}
function test(row, col, expr) {
  let neg = false; let e = expr;
  if (e.startsWith("not.")) { neg = true; e = e.slice(4); }
  const i = e.indexOf("."); const op = e.slice(0, i); let raw = e.slice(i + 1); try { raw = decodeURIComponent(raw); } catch {}
  const r = cmp(getPath(row, col), op, raw);
  return neg ? !r : r;
}
function orTest(row, expr) {
  const parts = splitTop(expr.replace(/^\(|\)$/g, ""));
  return parts.some((p) => {
    const m = p.match(/^(and|or)\((.*)\)$/);
    if (m) return m[1] === "and" ? splitTop(m[2]).every((q) => single(row, q)) : orTest(row, "(" + m[2] + ")");
    return single(row, p);
  });
}
function single(row, p) { const i = p.indexOf("."); return test(row, p.slice(0, i), p.slice(i + 1)); }

// ---------- rpc ----------
const rpc = {
  hit_rate_limit: () => true,
  run_money_check: () => [],
  is_admin: () => who() === "admin",
  current_seller_id: () => db.seller_profiles.find((s) => s.user_id === userId())?.id ?? null,
  my_sessions: () => [{ id: "s1", created_at: new Date(Date.now() - 86400000).toISOString(), updated_at: new Date().toISOString(), user_agent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari", ip: "112.134.0.1", current: true }],
  revoke_my_session: () => null, end_user_sessions: () => null,
  booking_contact: () => [{ phone: "+94 71 234 5678", email: "nimal@example.com" }],
  seller_balances: () => db.seller_profiles.map((s) => ({ seller_id: s.id, held: 9500, available: 18000 })),
  money_summary: () => ({ collected_bookings: 152400, collected_plans: 0, collected_boosts: 0, refunds_sent: 4200, refunds_to_send: 3150, refunds_to_send_count: 1, disputes_open: 6300, disputes_open_count: 1, payouts_paid: 88000, payouts_in_run: 0, seller_earnings: 128000, seller_clawbacks: 0, seller_held: 9500, seller_available: 18000, held_for_upcoming: 21000, profit_moved: 0, credit_held: 18500, credit_people: 14, credit_from_referrals: 9000, credit_from_refunds: 11500, credit_from_console: 2500, credit_spent: 4500 }),
  services_near: () => db.services.filter((s) => s.status === "active").map((s) => ({ id: s.id, km: 2.4 })),
  phone_in_use: () => false, queue_notification: () => null, booking_notice_data: () => ({}),
  claim_outbox: () => [], refresh_seller_rank: () => null, recount_seller_strikes: () => null, add_seller_strike: () => null,
  create_payout_run: () => crypto.randomUUID(), monthly_statement: () => [],
  leave_review: () => crypto.randomUUID(), rate_buyer: () => null, reply_to_review: () => null, refresh_all_ranks: () => null,
  buyer_rating_summary: () => [{ rating: 4.7, ratings: 6 }],
  // Sewa Credit, Invite Friends and Remind Me (0038).
  credit_balance_of: (b) => db.credit_entries.filter((e) => e.user_id === b.p_user).reduce((n, e) => n + Number(e.amount), 0),
  my_credit: () => rpc.credit_balance_of({ p_user: userId() }),
  booking_set_credit: (b) => {
    const bk = db.bookings.find((x) => x.id === b.p_booking);
    if (!bk) return { error: "not_found" };
    bk.credit_used = b.p_use ? Math.min(rpc.my_credit(), Number(bk.total_charged)) : 0;
    return { ok: true, credit_used: bk.credit_used, to_pay: Number(bk.total_charged) - bk.credit_used, balance: rpc.my_credit() };
  },
  apply_booking_payment: () => ({ ok: true, payment_id: crypto.randomUUID() }),
  take_refund_as_credit: () => ({ ok: true }),
  admin_adjust_credit: () => ({ ok: true, balance: 0 }),
  my_referral_code: () => db.referral_codes.find((c) => c.user_id === userId())?.code ?? "K7M2QD",
  claim_referral: () => ({ ok: true }),
  my_referrals: () => db.referrals.filter((r) => r.referrer_id === userId()).map((r) => ({
    id: r.id,
    friend_name: (db.profiles.find((x) => x.id === r.friend_id)?.full_name || "").split(" ")[0],
    status: r.status === "blocked" ? "not_eligible" : r.status,
    created_at: r.created_at,
  })),
  my_invite: () => {
    const r = db.referrals.find((x) => x.friend_id === userId());
    if (!r) return null;
    return { status: r.status === "blocked" ? "not_eligible" : r.status, expires_at: r.expires_at, amount: r.friend_amount, referrer: (db.profiles.find((x) => x.id === r.referrer_id)?.full_name || "").split(" ")[0] };
  },
  // Setup steps before the first ad goes live (0039).
  seller_setup_missing_raw: (b) => setupMissing(b.p_seller),
  seller_setup_missing: (b) => setupMissing(b.p_seller),
  weekly_numbers: () => {
    const day = 86400000;
    const sl = (ms) => { const d = new Date(ms + 5.5 * 3600000); d.setUTCHours(0, 0, 0, 0); return d.getTime() - 5.5 * 3600000; };
    const w1 = sl(Date.now()) - 6 * day;
    const w0 = w1 - 7 * day;
    return {
      this: { from: new Date(w1).toISOString(), to: new Date().toISOString(), bookings: 38, paid: 31, paid_in: 214500, done: 27, cancelled: 3, new_accounts: 46, new_providers: 5, reviews: 19, avg_rating: 4.68, customers: 29, repeat_customers: 11 },
      last: { from: new Date(w0).toISOString(), to: new Date(w1).toISOString(), bookings: 32, paid: 26, paid_in: 181000, done: 24, cancelled: 4, new_accounts: 39, new_providers: 5, reviews: 17, avg_rating: 4.71, customers: 24, repeat_customers: 8 },
    };
  },
  system_health: () => ({
    errors_24h: 7, error_kinds_24h: 2, emails_waiting: 3, emails_stuck: 0, emails_failed_24h: 1, last_email_sent: new Date(Date.now() - 4 * 60000).toISOString(),
    failed_jobs_24h: [], last_cleanup: new Date(Date.now() - 14 * 3600000).toISOString(), last_money_check: new Date(Date.now() - 13 * 3600000).toISOString(),
    alerts: db.system_alerts,
  }),
  error_groups: () => db.app_error_groups,
  open_fraud_flags: () => db.fraud_flags.filter((f) => !db.fraud_flag_checks.some((c) => c.flag_key === f.flag_key)),
  sellers_setup_missing: (b) => (b.p_sellers || []).map((s) => ({ seller_id: s, missing: setupMissing(s) })),
  record_chargeback: () => crypto.randomUUID(),
  settle_chargeback: () => ({ ok: true, taken_back: 0 }),
  set_reminder: () => ({ ok: true }),
  cancel_reminder: () => ({ ok: true }),
};
const userId = () => db.__users[who()]?.id;
function setupMissing(sellerId) {
  const sp = db.seller_profiles.find((s) => s.id === sellerId);
  if (!sp) return [];
  const pr = db.profiles.find((p) => p.id === sp.user_id) || {};
  // The established provider in the sample data has finished everything.
  if (pr.full_name === "Fathima Rizwan" || sp.user_id !== db.__users.newseller?.id) return [];
  const out = [];
  if (!pr.avatar_url) out.push("photo");
  if (!pr.phone_verified) out.push("phone");
  if (!sp.nic_verified) out.push("nic");
  if (!db.seller_payout_accounts.some((a) => a.seller_id === sellerId)) out.push("bank");
  return out;
}

// ---------- http ----------
function send(res, status, body, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", ...headers });
  res.end(body === undefined ? "" : typeof body === "string" ? body : JSON.stringify(body));
}
function readBody(req) { return new Promise((r) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => r(b)); }); }
const MFA = { factors: [], aal: "aal1" };
function jwtFor(u) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return b({ alg: "HS256", typ: "JWT" }) + "." + b({ sub: u.id, role: "authenticated", email: u.email, exp: Math.floor(Date.now() / 1000) + 86400 * 30, aal: MFA.aal, amr: [{ method: MFA.aal === "aal2" ? "totp" : "password", timestamp: 1 }], session_id: "s1" }) + ".mock";
}
function authUser() {
  const u = db.__users[who()];
  if (!u) return null;
  return { id: u.id, aud: "authenticated", role: "authenticated", email: u.email, phone: u.phone || "", email_confirmed_at: u.email ? "2026-11-01T00:00:00Z" : null, phone_confirmed_at: u.phone ? "2026-11-01T00:00:00Z" : null, app_metadata: { provider: u.provider || "email", providers: [u.provider || "email"] }, user_metadata: { full_name: u.full_name }, identities: [], factors: MFA.factors, created_at: u.created_at || "2026-11-01T00:00:00Z", updated_at: new Date().toISOString() };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const p = url.pathname;
  if (req.method === "OPTIONS") return send(res, 204, undefined, { "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" });
  if (LOG) console.log(req.method, decodeURIComponent(req.url));

  // control
  if (p === "/__ctx") { fs.writeFileSync(CTX_FILE, url.searchParams.get("who") || "buyer"); return send(res, 200, { who: who() }); }
  if (p === "/__mfa" && url.searchParams.get("done")) { MFA.factors = [{ id: "f1", factor_type: "totp", status: "verified", friendly_name: "Sewa Console", created_at: new Date().toISOString(), updated_at: new Date().toISOString() }]; MFA.aal = "aal2"; return send(res, 200, MFA); }
  if (p === "/__mfa") { MFA.factors = url.searchParams.get("keep") ? MFA.factors : []; MFA.aal = "aal1"; return send(res, 200, MFA); }
  if (p === "/__reset") { load(); return send(res, 200, { ok: true }); }
  if (p === "/__session") {
    const u = db.__users[url.searchParams.get("who") || who()];
    if (!u) return send(res, 404, {});
    return send(res, 200, { access_token: jwtFor(u), token_type: "bearer", expires_in: 86400 * 30, expires_at: Math.floor(Date.now() / 1000) + 86400 * 30, refresh_token: "mock-refresh", user: authUser() });
  }
  if (p === "/__db") return send(res, 200, db[url.searchParams.get("t")] || []);

  // auth
  if (p.startsWith("/auth/v1/")) {
    if (p === "/auth/v1/user" && req.method === "GET") { const u = authUser(); return u ? send(res, 200, u) : send(res, 401, { code: 401, msg: "no user" }); }
    if (p === "/auth/v1/user" && req.method === "PUT") { await readBody(req); return send(res, 200, authUser()); }
    if (p === "/auth/v1/token") { const u = db.__users[who()]; return send(res, 200, { access_token: jwtFor(u), token_type: "bearer", expires_in: 86400 * 30, expires_at: Math.floor(Date.now() / 1000) + 86400 * 30, refresh_token: "mock-refresh", user: authUser() }); }
    if (p === "/auth/v1/logout") return send(res, 204);
    if (p === "/auth/v1/factors" && req.method === "POST") {
      await readBody(req);
      const f = { id: crypto.randomUUID(), friendly_name: "Sewa Console", factor_type: "totp", status: "unverified", created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      MFA.factors.push(f);
      const qr = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="white"/><rect x="1" y="1" width="3" height="3"/><rect x="6" y="1" width="3" height="3"/><rect x="1" y="6" width="3" height="3"/><rect x="6" y="6" width="2" height="2"/></svg>');
      return send(res, 200, { id: f.id, type: "totp", friendly_name: f.friendly_name, totp: { qr_code: qr, secret: "JBSWY3DPEHPK3PXP", uri: "otpauth://totp/Sewa" } });
    }
    let m;
    if ((m = p.match(/^\/auth\/v1\/factors\/([^/]+)$/)) && req.method === "DELETE") { MFA.factors = MFA.factors.filter((f) => f.id !== m[1]); return send(res, 200, { id: m[1] }); }
    if ((m = p.match(/^\/auth\/v1\/factors\/([^/]+)\/challenge$/))) { await readBody(req); return send(res, 200, { id: crypto.randomUUID(), type: "totp", expires_at: Math.floor(Date.now() / 1000) + 300 }); }
    if ((m = p.match(/^\/auth\/v1\/factors\/([^/]+)\/verify$/))) {
      const body = JSON.parse((await readBody(req)) || "{}");
      if (body.code !== "123456") return send(res, 422, { code: "mfa_verification_failed", msg: "Invalid TOTP code entered", error_code: "mfa_verification_failed" });
      MFA.factors.forEach((f) => { if (f.id === m[1]) f.status = "verified"; });
      MFA.aal = "aal2";
      const u = db.__users[who()];
      return send(res, 200, { access_token: jwtFor(u), token_type: "bearer", expires_in: 86400 * 30, expires_at: Math.floor(Date.now() / 1000) + 86400 * 30, refresh_token: "mock-refresh", user: authUser() });
    }
    if (p === "/auth/v1/.well-known/jwks.json") return send(res, 200, { keys: [] });
    await readBody(req); return send(res, 200, {});
  }

  // storage
  if (p.startsWith("/storage/v1/")) { console.log("STORAGE-LOG", req.method, p);
    if (req.method === "GET" && /\/object\//.test(p)) {
      // A photo named like one of Sewa's own pictures shows that picture.
      const media = path.join(__dirname, "../../../public/media");
      const base = path.basename(p).replace(/\.jpg$/, ".webp");
      const f = path.join(media, fs.existsSync(path.join(media, base)) ? base : "auth-sign-in.webp");
      res.writeHead(200, { "Content-Type": "image/webp" }); return fs.createReadStream(f).pipe(res);
    }
    if (/\/object\/sign\//.test(p)) { const sb = await readBody(req); let sj = sb; try { sj = typeof sb === "string" ? JSON.parse(sb) : sb; } catch {} if (sj && Array.isArray(sj.paths)) return send(res, 200, sj.paths.map((q) => ({ path: q, error: null, signedURL: "/object/public/x/" + q, signedUrl: "http://localhost:" + PORT + "/storage/v1/object/public/x/" + q }))); const one = p.replace(/^.*\/object\/sign\/[^/]+\//, ""); return send(res, 200, { signedURL: "/object/public/x/" + one, signedUrl: "http://localhost:" + PORT + "/storage/v1/object/public/x/" + one }); }
    await readBody(req); return send(res, 200, { Key: "x", path: "x" });
  }

  // rest
  const m = p.match(/^\/rest\/v1\/(rpc\/)?([\w]+)$/);
  if (!m) return send(res, 404, { message: "not found" });
  if (m[1]) {
    const body = JSON.parse((await readBody(req)) || "{}");
    const fn = rpc[m[2]];
    const out = fn ? fn(body) ?? null : null;
    const headers = {};
    if (Array.isArray(out) && /count=/.test(req.headers["prefer"] || "")) headers["Content-Range"] = out.length ? `0-${out.length - 1}/${out.length}` : "*/0";
    if (req.method === "HEAD") return send(res, 200, undefined, headers);
    return send(res, 200, JSON.stringify(out), headers);
  }
  const table = m[2];
  if (!db[table]) return send(res, 404, { code: "42P01", message: `relation ${table} does not exist` });
  const sel = parseSelect(url.searchParams.get("select"));
  const prefer = req.headers["prefer"] || "";
  const accept = req.headers["accept"] || "";
  const wantOne = accept.includes("vnd.pgrst.object");
  const filtersOf = (rows) => {
    // Row security for a few personal tables: a signed-in user sees only their own.
    const service = /dummy/.test(req.headers.authorization || "");
    let out = !service && ["notifications", "saved_addresses", "message_hides", "support_tickets", "sos_alerts", "credit_entries", "reminders", "customer_prefs", "push_devices"].includes(table) ? rows.filter((r) => r.user_id === userId()) : rows;
    // Staff notes in help chats are never sent to the person.
    if (!service && table === "support_messages") out = out.filter((r) => !r.internal);
    // buyer_ratings: only the provider who gave it (and staff) can read it.
    if (!service && table === "buyer_ratings" && who() !== "admin") out = out.filter((r) => r.seller_id === rpc.current_seller_id());
    // reviews: shown and not hidden, unless the reader wrote it or is staff.
    if (!service && table === "reviews" && who() !== "admin") out = out.filter((r) => (r.visible_at <= new Date().toISOString() && !r.hidden_at) || r.reviewer_id === userId());
    for (const [k, v] of url.searchParams) {
      if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(k)) continue;
      if (k === "or") { out = out.filter((r) => orTest(r, v)); continue; }
      if (k === "and") { out = out.filter((r) => splitTop(v.replace(/^\(|\)$/g, "")).every((q) => single(r, q))); continue; }
      // Like PostgREST, a filter on an embedded table may name columns that are not selected.
      out = out.filter((r) => test(k.includes(".") ? project(table, r, widen(sel)) : r, k, v));
    }
    return out;
  };

  if (req.method === "GET" || req.method === "HEAD") {
    let rows = filtersOf(db[table]);
    const order = url.searchParams.get("order");
    if (order) {
      const keys = order.split(",").map((o) => { const [c, dir, nulls] = o.split("."); return { c, desc: dir === "desc", nulls }; });
      rows = [...rows].sort((a, b) => { for (const k of keys) { const x = a[k.c], y = b[k.c]; if (x == y) continue; if (x == null) return 1; if (y == null) return -1; const r = (isNaN(x) || isNaN(y) ? String(x).localeCompare(String(y)) : Number(x) - Number(y)); return k.desc ? -r : r; } return 0; });
    }
    const total = rows.length;
    let from = Number(url.searchParams.get("offset") || 0);
    let lim = url.searchParams.get("limit");
    const range = req.headers["range"];
    if (range) { const [a, b] = range.split("-").map(Number); from = a; lim = b - a + 1; }
    rows = rows.slice(from, lim != null ? from + Number(lim) : undefined);
    const outRows = rows.map((r) => project(table, r, sel));
    const headers = {};
    if (/count=/.test(prefer)) headers["Content-Range"] = `${outRows.length ? from : "*"}-${outRows.length ? from + outRows.length - 1 : ""}/${total}`.replace("*-/", "*/");
    if (req.method === "HEAD") return send(res, 200, undefined, headers);
    if (wantOne) return outRows.length === 1 ? send(res, 200, outRows[0], headers) : send(res, 406, { code: "PGRST116", details: `The result contains ${outRows.length} rows`, message: "JSON object requested, multiple (or no) rows returned" });
    return send(res, 200, outRows, headers);
  }

  const raw = await readBody(req);
  const body = raw ? JSON.parse(raw) : {};
  const back = (rows, status) => {
    if (!/return=representation/.test(prefer)) return send(res, status === 201 ? 201 : 204);
    const out = rows.map((r) => project(table, r, sel));
    return wantOne ? (out.length === 1 ? send(res, 200, out[0]) : send(res, 406, { code: "PGRST116" })) : send(res, status, out);
  };
  if (req.method === "POST") {
    const list = (Array.isArray(body) ? body : [body]).map((r) => fill(table, r));
    const conflict = url.searchParams.get("on_conflict");
    const saved = [];
    for (const r of list) {
      const keys = conflict ? conflict.split(",") : ["id"];
      const hit = /resolution=merge-duplicates|resolution=ignore-duplicates/.test(prefer) || conflict ? db[table].find((x) => keys.every((k) => x[k] != null && x[k] === r[k])) : null;
      if (hit) { if (!/ignore-duplicates/.test(prefer)) Object.assign(hit, Object.fromEntries(Object.entries(Array.isArray(body) ? body[list.indexOf(r)] : body))); saved.push(hit); }
      else { db[table].push(r); saved.push(r); }
    }
    return back(saved, 201);
  }
  if (req.method === "PATCH") {
    const rows = filtersOf(db[table]);
    rows.forEach((r) => Object.assign(r, body, { updated_at: new Date().toISOString() }));
    return back(rows, 200);
  }
  if (req.method === "DELETE") {
    const rows = filtersOf(db[table]);
    db[table] = db[table].filter((r) => !rows.includes(r));
    return back(rows, 200);
  }
  send(res, 405, {});
});
server.listen(PORT, () => console.log("mock on " + PORT));
