// Renders the phone app icons and splash screens from the logo vector in
// src/components/brand/logo.tsx, with the preinstalled Chromium.
//   node tools/app-icons/make.js
// Run it again whenever the logo changes, then commit the images.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..", "..");
const logo = fs.readFileSync(path.join(ROOT, "src/components/brand/logo.tsx"), "utf8");
const MARK = logo.match(/export const MARK_PATH =\s*"([^"]+)"/)[1];
const LIME = "#9FE870";
const FOREST = "#163300";

/** The mark (lime square, forest S cut at its edges) at x,y with side s, in a canvas. */
const mark = (x, y, s) =>
  `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 355 355" overflow="hidden"><rect width="355" height="355" fill="${LIME}"/><path d="${MARK}" fill="${FOREST}"/></svg>`;

const svg = (w, h, inner, clip = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${clip}${inner}</svg>`;

const jobs = [];
const out = (rel) => path.join(ROOT, rel);

// iPhone: one 1024 icon, full square (iOS rounds the corners itself, no transparency).
jobs.push([out("ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"), 1024, 1024, svg(1024, 1024, mark(0, 0, 1024))]);

// iPhone splash: lime, with the S mark at a quarter of the width in the middle.
for (const f of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]) {
  const s = 560;
  jobs.push([out(`ios/App/App/Assets.xcassets/Splash.imageset/${f}`), 2732, 2732, svg(2732, 2732, `<rect width="2732" height="2732" fill="${LIME}"/>` + mark((2732 - s) / 2, (2732 - s) / 2, s))]);
}

// Android launcher icons. Legacy square (rounded) and round icons at 48dp; the
// adaptive foreground at 108dp with the mark filling the 72dp visible area.
const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, k] of Object.entries(DENS)) {
  const L = Math.round(48 * k);
  const r = Math.round(L * 0.18);
  jobs.push([out(`android/app/src/main/res/mipmap-${d}/ic_launcher.png`), L, L,
    svg(L, L, `<g clip-path="url(#c)">${mark(0, 0, L)}</g>`, `<defs><clipPath id="c"><rect width="${L}" height="${L}" rx="${r}"/></clipPath></defs>`)]);
  jobs.push([out(`android/app/src/main/res/mipmap-${d}/ic_launcher_round.png`), L, L,
    svg(L, L, `<g clip-path="url(#c)">${mark(0, 0, L)}</g>`, `<defs><clipPath id="c"><circle cx="${L / 2}" cy="${L / 2}" r="${L / 2}"/></clipPath></defs>`)]);
  const F = Math.round(108 * k);
  const V = Math.round(72 * k);
  jobs.push([out(`android/app/src/main/res/mipmap-${d}/ic_launcher_foreground.png`), F, F,
    svg(F, F, `<rect width="${F}" height="${F}" fill="${LIME}"/>` + mark((F - V) / 2, (F - V) / 2, V))]);
}

// Android splash images (older Android versions): lime with the mark in the middle.
const SPL = { mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] };
for (const [d, [w, h]] of Object.entries(SPL)) {
  for (const [dir, W, H] of [[`drawable-port-${d}`, w, h], [`drawable-land-${d}`, h, w]]) {
    const s = Math.round(Math.min(W, H) * 0.28);
    jobs.push([out(`android/app/src/main/res/${dir}/splash.png`), W, H, svg(W, H, `<rect width="${W}" height="${H}" fill="${LIME}"/>` + mark((W - s) / 2, (H - s) / 2, s))]);
  }
}
{
  const W = 480, H = 320, s = 90;
  jobs.push([out("android/app/src/main/res/drawable/splash.png"), W, H, svg(W, H, `<rect width="${W}" height="${H}" fill="${LIME}"/>` + mark((W - s) / 2, (H - s) / 2, s))]);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [file, w, h, body] of jobs) {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<html><body style="margin:0;background:transparent">${body}</body></html>`);
    await page.locator("svg").first().screenshot({ path: file, omitBackground: true });
  }
  await browser.close();
  console.log(`${jobs.length} images written`);
})();
