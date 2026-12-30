// Capture gallery screens in light and dark. Usage: node capture.js [app|console] [key,key...]
const { chromium } = require("playwright");
const sharp = require("sharp");
const fs = require("fs");
const { app, consoleScreens } = require("./screens.js");
const M = "http://localhost:54399", APP = "http://localhost:3457";
const [which = "app", only] = process.argv.slice(2);
const list = (which === "console" ? consoleScreens : app).filter((s) => !only || only.split(",").includes(s[0]));
const W = which === "console" ? 1280 : 390, DPR = which === "console" ? 1 : 2;
const manifestPath = `manifest-${which}.json`;
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};

// opts.ua: the phone app's browser identity ("SewaApp/android/1.0.0").
// opts.file: a file in the repository instead of a page of the site.
const ANDROID_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
async function shot(browser, who, path, scheme, out, clicks = [], opts = {}) {
  const realWho = who.startsWith("admin") ? "admin" : who;
  const ctx = await browser.newContext({ viewport: { width: W, height: 844 }, deviceScaleFactor: DPR, colorScheme: scheme, bypassCSP: true, ...(opts.ua ? { userAgent: `${ANDROID_UA} ${opts.ua}` } : {}) });
  if (who !== "guest") {
    const session = await (await fetch(`${M}/__session?who=${realWho}`)).json();
    await ctx.addCookies([{ name: "sb-localhost-auth-token", value: "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url"), domain: "localhost", path: "/" }]);
  }
  await ctx.addInitScript((dark) => {
    try { sessionStorage.setItem("sewa-splash-seen", "1"); } catch {}
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
  }, scheme === "dark");
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message.slice(0, 160)));
  let status = 0;
  try {
    const r = await p.goto(opts.file ? "file://" + require("path").resolve(__dirname, "../../..", opts.file) : APP + path, { waitUntil: "networkidle", timeout: 90000 });
    status = r ? r.status() : 0;
  } catch (e) { errs.push("goto: " + e.message.slice(0, 120)); }
  await p.waitForTimeout(1800);
  // Some screens are a sheet or viewer opened from the page: tap through to it.
  for (const c of clicks) {
    try { await p.locator(c).first().click({ timeout: 8000, force: true }); } catch (e) { errs.push("click " + c + ": " + e.message.slice(0, 80)); }
    await p.waitForTimeout(700);
  }
  const sheet = clicks.length > 0 || Boolean(opts.fixed);
  const h = sheet ? 844 : await p.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
  if (!sheet) await p.setViewportSize({ width: W, height: Math.min(Math.max(h, 844), 6000) });
  await p.waitForTimeout(700);
  const png = await p.screenshot();
  await sharp(png).webp({ quality: 72 }).toFile(out);
  const finalUrl = p.url().replace(APP, "");
  await ctx.close();
  return { status, finalUrl, errs };
}

(async () => {
  const browser = await chromium.launch();
  let lastWho = null;
  for (const [key, section, title, who, path, clicks, opts] of list) {
    if (who !== lastWho && who !== "guest") {
      await fetch(`${M}/__ctx?who=${who.startsWith("admin") ? "admin" : who}`);
      if (who === "admin") await fetch(`${M}/__mfa?done=1`);
      if (who === "admin-aal1") { await fetch(`${M}/__mfa?done=1`); await fetch(`${M}/__mfa?keep=1`); }
      lastWho = who;
    }
    if (who === "guest") { await fetch(`${M}/__ctx?who=guest`); lastWho = "guest"; }
    const [l, d] = await Promise.all([
      shot(browser, who, path, "light", `shots/${key}-light.webp`, clicks, opts),
      shot(browser, who, path, "dark", `shots/${key}-dark.webp`, clicks, opts),
    ]);
    manifest[key] = { section, title, who, path, status: l.status, finalUrl: l.finalUrl, errs: [...l.errs, ...d.errs] };
    console.log(key, l.status, l.finalUrl === path ? "" : "-> " + l.finalUrl, l.errs.concat(d.errs).join(" | "));
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
  }
  await fetch(`${M}/__mfa?done=1`);
  await browser.close();
})();
