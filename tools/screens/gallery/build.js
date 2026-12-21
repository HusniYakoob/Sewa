// Build the gallery page from the screen list and what the capture saw.
const fs = require("fs");
const { app, consoleScreens } = require("./screens.js");
const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {});
const seen = { ...read("manifest-app.json"), ...read("manifest-console.json") };
// Screens added or changed in the latest build item.
const NEW = (process.env.NEW || "").split(",").filter(Boolean);
const LATEST = process.env.LATEST || "";
const WHO = { guest: "Signed out", buyer: "Customer", newbuyer: "New account", seller: "Seller", newseller: "New seller", admin: "Console", "admin-aal1": "Console" };
const rows = (list, group) =>
  list
    .filter(([key]) => fs.existsSync(`shots/${key}-light.webp`))
    .map(([key, section, title, who, path]) => ({ k: key, g: group, s: section, t: title, w: WHO[who] || who, p: path.replace(/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}/g, "…"), n: NEW.includes(key) ? 1 : 0 }));
const data = [...rows(app, "app"), ...rows(consoleScreens, "console")];
const tpl = fs.readFileSync("template.html", "utf8");
const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Colombo" });
fs.writeFileSync(
  "index.html",
  tpl
    .replace("__DATA__", JSON.stringify(data).replace(/</g, "\\u003c"))
    .replace(/__UPDATED__/g, today)
    .replace(/__LATEST__/g, LATEST),
);
console.log(data.length, "screens");
