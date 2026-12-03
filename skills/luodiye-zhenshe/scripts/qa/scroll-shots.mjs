// Scene-by-scene screenshots at 3 scroll-progress points per scene (0.15 / 0.5 / 0.9).
//   node scroll-shots.mjs [URL] [OUT_DIR]     (or set QA_URL / QA_OUT env vars)
// Uses CDP Page.captureScreenshot (fixed viewport + fromSurface for sticky scenes + Lenis).
import fs from "node:fs/promises";
import { openChromePage } from "../lib/chrome-cdp.mjs";

const URL = process.argv[2] || process.env.QA_URL || "http://127.0.0.1:8796/index.html";
const OUT = process.argv[3] || process.env.QA_OUT || "/tmp/luodiye-shots";
const VIEWPORTS = [["d", 1440, 900], ["m", 390, 844]];
await fs.mkdir(OUT, { recursive: true });
const { page, close } = await openChromePage({ headless: process.env.CHROME_HEADLESS === "1" });
try {
for (const [tag, w, h] of VIEWPORTS) {
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 500 });
  await page.goto(URL + "?s=" + Date.now(), { timeout: 45000 });
  await page.waitForTimeout(3500);
  const plan = await page.evaluate(() => {
    const vh = innerHeight, out = [];
    document.querySelectorAll("section[id]").forEach((s, i) => {
      const top = s.getBoundingClientRect().top + scrollY, span = Math.max(0, s.offsetHeight - vh);
      (span < vh * 0.4 ? [0] : [0.15, 0.5, 0.9]).forEach((k) => out.push([`${String(i).padStart(2, "0")}-${s.id}-${k}`, Math.round(top + k * span)]));
    });
    out.push(["end", document.documentElement.scrollHeight - vh]);
    return out;
  });
  let n = 0;
  for (const [name, y] of plan) {
    await page.evaluate((y) => { if (window.__swLenis) window.__swLenis.scrollTo(y, { immediate: true, force: true }); window.scrollTo(0, y); }, y);
    await page.waitForTimeout(1400);
    const cap = await page.cdp("Page.captureScreenshot", { format: "jpeg", quality: 72, fromSurface: true });
    await fs.writeFile(`${OUT}/${tag}-${String(n++).padStart(2, "0")}-${name}.jpg`, Buffer.from(cap.data, "base64"));
  }
  console.log(tag, "shots:", n, "overflow:", await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]));
}
} finally {
  await close();
}
