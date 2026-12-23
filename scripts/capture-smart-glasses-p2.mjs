/**
 * Refreshes every CJ Smart Glass image on the site from the live app:
 * the case gallery (public/photos/portfolio/p2/smart-glasses/) and the two phones
 * on its cover (covers/deck/smart-glasses-phones.webp).
 *
 *   npm run capture-smart-glasses-p2            all screens + cover
 *   npm run capture-smart-glasses-p2 -- home    only the named screens (cover is redone too)
 *
 * CHROME_PATH points Playwright at an installed Chrome when its own is missing.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const APP = "https://cj-smart-glass.pages.dev/";
const P2 = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "photos", "portfolio", "p2");
const GALLERY = path.join(P2, "smart-glasses");
const COVER = path.join(P2, "covers", "deck", "smart-glasses-phones.webp");

// The desktop view shows the app in a phone with a status bar; drop the phone's own frame.
const BARE_SCREEN =
  ".phone{border:0!important;border-radius:0!important;box-shadow:none!important;padding:0!important}.app{border-radius:0!important}";

const tab = (label) => async (page) => {
  await page.locator("#app .seg button", { hasText: label }).first().click();
  await page.waitForTimeout(1500);
};
const press = (label, wait) => async (page) => {
  await page.locator("#app button", { hasText: label }).last().click();
  await page.waitForTimeout(wait);
};

/** Wait until the app shows a text, then until the movement that came with it is over. */
const shows = async (page, text, settle) => {
  await page.waitForFunction((words) => document.querySelector("#app").innerText.includes(words), text);
  await page.waitForTimeout(settle);
};

/** [file name, page in the app, what to do before the picture] */
const SCREENS = [
  ["home", "home"],
  ["glasses-detail", "glasses"],
  ["profile", "me"],
  ["personal-info", "info"],
  ["lens-boarding", "lens-gate"],
  ["lens-navigation", "navi"],
  ["lens-translate", "translate", async (page) => {
    // Three bubbles fill the screen; a fourth would slide under the buttons.
    await press("开始翻译", 0)(page);
    await shows(page, "炒年糕比较辣", 1000);
    await page.evaluate(() => document.querySelectorAll("#app *").forEach((el) => { if (el.scrollTop > 0) el.scrollTop = 0; }));
    await page.waitForTimeout(150);
  }],
  ["lens-teleprompter", "prompter-p1", async (page) => {
    // From the third line on, the page scrolls and the lens leaves the picture.
    await page.locator("#app .ib.play").click();
    await shows(page, "第 2 句", 1300);
  }],
  ["lens-recording", "shoot", press("开始拍", 5200)],
  ["calendar-month", "calendar"],
  ["calendar-week", "calendar", tab("周")],
  ["calendar-year", "calendar", tab("年")],
  ["calendar-event", "event-d13"],
  ["files-list", "files"],
  ["files-translate", "file-a1"],
  ["files-map", "map-m2"],
  ["files-teleprompter", "file-p1"],
  ["files-video", "file-v1"],
  ["data-month", "data"],
  ["data-year", "data", tab("年")],
  ["data-exercise", "kind-run"],
  ["data-assistant", "ai", press("接下来会累吗", 3500)],
];

/** Two tilted phones on a transparent ground: the right 860 px of the 1440 × 756 cover. */
async function coverPhones(browser) {
  const image = async (name) =>
    `data:image/webp;base64,${(await fs.readFile(path.join(GALLERY, `${name}.webp`))).toString("base64")}`;
  const phone = (src, width, x, y, turn) => `<div style="left:${x - 580 - width / 2}px;top:${y}px;width:${width}px;
    padding:${width * 0.028}px;border-radius:${width * 0.15}px;transform:rotate(${turn}deg)">
    <img src="${src}" style="border-radius:${width * 0.122}px"></div>`;
  const page = await browser.newPage({ viewport: { width: 860, height: 756 }, deviceScaleFactor: 1.25 });
  await page.setContent(`<style>body{margin:0;height:756px;overflow:hidden;position:relative}
    div{position:absolute;box-sizing:border-box;background:#0b0b0d;box-shadow:0 0 0 1.5px rgba(255,255,255,.28) inset,
    0 30px 70px rgba(0,20,50,.3),0 6px 18px rgba(0,20,50,.2)}img{display:block;width:100%}</style>
    ${phone(await image("glasses-detail"), 330, 1216, 150, 7)}${phone(await image("home"), 384, 944, 92, -5)}`);
  await page.waitForTimeout(500);
  await sharp(await page.screenshot({ omitBackground: true })).webp({ quality: 86, alphaQuality: 90 }).toFile(COVER);
}

const only = new Set(process.argv.slice(2));
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined,
  args: process.env.CHROME_PATH ? ["--no-sandbox"] : [],
});
await fs.mkdir(GALLERY, { recursive: true });
for (const [name, route, prepare] of SCREENS) {
  if (only.size && !only.has(name)) continue;
  const context = await browser.newContext({
    viewport: { width: 1200, height: 960 },
    deviceScaleFactor: 3,
    locale: "zh-CN",
  });
  const page = await context.newPage();
  await page.goto(`${APP}#${route}`, { waitUntil: "load" });
  await page.addStyleTag({ content: BARE_SCREEN });
  await page.waitForTimeout(2600);
  if (prepare) await prepare(page);
  const shot = await page.locator("#app").screenshot();
  const { width, height, size } = await sharp(shot).webp({ quality: 90 }).toFile(path.join(GALLERY, `${name}.webp`));
  console.log(`  ${name}.webp  ${width}×${height}  ${Math.round(size / 1024)} KB`);
  await context.close();
}
await coverPhones(browser);
await browser.close();
console.log(`Done: ${GALLERY} and ${COVER}`);
