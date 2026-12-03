#!/usr/bin/env python3
"""Get the OFFICIAL platform logo as a transparent PNG — never redraw a platform logo by hand.

Two modes, both rasterise in a real browser because KS / Indiegogo / zeczec sit behind Cloudflare and
curl only gets a challenge page. Supports dual engines:
  --engine ego     (default, uses ego-browser)
  --engine chrome  (fallback, uses Google Chrome via Playwright; or set PLATFORM_LOGO_ENGINE=chrome)

  # A) element on the live page (inline <svg>, <img src=…svg/png>, or a container holding several)
  platform_logo.py --page URL --selector CSS [--parent N] --out logo.png [--height 400]
  platform_logo.py --page URL --find                     # list logo-like elements + sprite symbols

  # B) inline SVG <symbol> sprite (e.g. Makuake)
  platform_logo.py --page URL --symbol makuakelogo_pc --out logo.png

Known selectors (verified 2026-10-19; copies in assets/platform_logos/ — re-run with --find if a site redesigns):
  Kickstarter   --page https://www.kickstarter.com/  --selector 'svg.valign-middle'            (green wordmark)
  Indiegogo     --page https://www.indiegogo.com/    --selector 'img.gfu-header-logo__full'     (magenta wordmark)
  zeczec 嘖嘖    --page https://www.zeczec.com/       --selector 'svg.logo' --parent 2          (dark icon + 嘖嘖)
  Makuake       --page https://www.makuake.com/      --symbol makuakelogo_pc                  (colour icon + black wordmark)
Network is flaky: on ERR_CONNECTION_CLOSED just re-run.
Prints the first transparent column gap so the icon alone can be cropped if needed."""
import argparse
import base64
import json
import os
import shutil
import subprocess
import sys

CHROME_PATH = os.environ.get(
    "CHROME_PATH",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
)

ap = argparse.ArgumentParser()
ap.add_argument("--page", required=True)
ap.add_argument("--selector")
ap.add_argument("--parent", type=int, default=0)
ap.add_argument("--symbol")
ap.add_argument("--find", action="store_true")
ap.add_argument("--out")
ap.add_argument("--height", type=int, default=400)
ap.add_argument(
    "--engine",
    choices=["ego", "chrome"],
    default=os.environ.get("PLATFORM_LOGO_ENGINE", "ego"),
    help="Browser engine: ego (default) or chrome",
)
a = ap.parse_args()

FIND_JS = """() => {
  const syms = [...document.querySelectorAll('symbol[id]')].map(s => s.id).filter(i => /logo/i.test(i));
  const els = [...document.querySelectorAll('svg, img')].filter(el => {
    const s = (el.outerHTML.slice(0, 400) + (el.closest('a')?.getAttribute('aria-label') || '')).toLowerCase();
    return /logo|kickstarter|indiegogo|zeczec|makuake|嘖嘖/.test(s) && el.getBoundingClientRect().top < 200;
  }).map(el => {
    const b = el.getBoundingClientRect();
    return {
      tag: el.tagName.toLowerCase(),
      cls: el.getAttribute('class'),
      alt: el.getAttribute('alt'),
      aria: el.closest('a')?.getAttribute('aria-label'),
      src: el.getAttribute('src'),
      box: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]
    };
  });
  return { syms, els };
}"""

SYMBOL_JS = """(id) => {
  const s = document.getElementById(id);
  if (!s) return null;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${s.getAttribute('viewBox')}">${s.innerHTML}</svg>`;
}"""

SELECTOR_JS = """({ sel, up }) => {
  let root = document.querySelector(sel);
  if (!root) return [];
  for (let i = 0; i < up; i++) root = root.parentElement;
  const R = root.getBoundingClientRect();
  const els = root.matches('svg, img')
    ? [root]
    : [...root.querySelectorAll('svg, img')].filter(e => !e.parentElement.closest('svg'));
  const out = [];
  for (const el of els) {
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height) continue;
    const box = { x: b.left - R.left, y: b.top - R.top, w: b.width, h: b.height };
    if (el.tagName.toLowerCase() === 'img') {
      out.push({ kind: "img", src: el.currentSrc || el.src, ...box });
      continue;
    }
    const cl = el.cloneNode(true);
    const o = [el, ...el.querySelectorAll('*')], c = [cl, ...cl.querySelectorAll('*')];
    o.forEach((n, i) => {
      const cs = getComputedStyle(n);
      if (cs.display === 'none') c[i].setAttribute('display', 'none');
      if (cs.fill) c[i].setAttribute('fill', cs.fill);
      if (cs.stroke && cs.stroke !== 'none') c[i].setAttribute('stroke', cs.stroke);
    });
    cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    cl.setAttribute('width', b.width);
    cl.setAttribute('height', b.height);
    out.push({ kind: "svg", markup: new XMLSerializer().serializeToString(cl), ...box });
  }
  return out;
}"""

RASTER_JS = """async ({ parts, H }) => {
  const imgs = [];
  for (const p of parts) {
    const im = new Image();
    im.src = p.data;
    await im.decode();
    imgs.push(im);
  }
  if (parts.length === 1 && !parts[0].w) {
    const vb = (atob(parts[0].data.split(',')[1]).match(/viewBox="([^"]+)"/) || [])[1];
    const v = vb ? vb.split(/[ ,]+/).map(Number) : [0, 0, imgs[0].naturalWidth || 200, imgs[0].naturalHeight || 40];
    parts[0].w = v[2];
    parts[0].h = v[3];
  }
  const maxX = Math.max(...parts.map(p => p.x + p.w));
  const maxY = Math.max(...parts.map(p => p.y + p.h));
  const s = H / maxY;
  const c = document.createElement('canvas');
  c.width = Math.ceil(maxX * s);
  c.height = H;
  const ctx = c.getContext('2d');
  parts.forEach((p, i) => ctx.drawImage(imgs[i], p.x * s, p.y * s, p.w * s, p.h * s));
  return c.toDataURL('image/png');
}"""


def prepare_parts_data(parts):
    for p in parts:   # <img>: download with curl (no canvas CORS taint) → data URL
        if p["kind"] == "img":
            data = subprocess.run(["curl", "-sL", "--max-time", "40", p["src"]], capture_output=True).stdout
            svgish = p["src"].split("?")[0].endswith(".svg") or data[:300].lstrip().startswith(b"<")
            p["data"] = ("data:image/svg+xml;base64," if svgish else "data:image/png;base64,") + base64.b64encode(data).decode()
        else:
            p["data"] = "data:image/svg+xml;base64," + base64.b64encode(p["markup"].encode()).decode()
    return parts


def run_ego():
    ego_bin = shutil.which("ego-browser")
    if not ego_bin:
        sys.exit("ego-browser not found — re-run with --engine chrome")

    def run_js(js):
        r = subprocess.run([ego_bin, "nodejs"], input=js, capture_output=True, text=True, timeout=240)
        return r.stdout + r.stderr

    prelude = f"""
const fs = await import("node:fs/promises");
const task = await taskSpace("platform logo");
const page = task.page("p1");
try {{ await page.goto({json.dumps(a.page)}, {{ timeout: 45000 }}); }} catch (e) {{ console.log("goto-warning", String(e).slice(0, 120)); }}
await page.waitForTimeout(4000);
"""
    finish = "await task.finish({ keep: [] });\n"

    if a.find:
        out = run_js(prelude + f"console.log(JSON.stringify(await page.evaluate({FIND_JS}), null, 1));\n" + finish)
        print(out)
        sys.exit(0)

    if a.symbol:
        extract_js = f"""
const svg = await page.evaluate({SYMBOL_JS}, {json.dumps(a.symbol)});
console.log("PARTS" + JSON.stringify(svg ? [{{kind: "svg", markup: svg, x: 0, y: 0, w: 0, h: 0}}] : []));
"""
    else:
        extract_js = f"""
const parts = await page.evaluate({SELECTOR_JS}, {{ sel: {json.dumps(a.selector)}, up: {a.parent} }});
console.log("PARTS" + JSON.stringify(parts));
"""
    out = run_js(prelude + extract_js + finish)
    line = next((l for l in out.splitlines() if l.startswith("PARTS")), None)
    parts = json.loads(line[5:]) if line else []
    if not parts:
        sys.exit("no logo element found — run with --find\n" + out[-1500:])

    prepare_parts_data(parts)
    out_abs = os.path.abspath(a.out)
    if os.path.exists(out_abs):
        os.remove(out_abs)
    payload = json.dumps({"parts": [{k: p[k] for k in ("data", "x", "y", "w", "h")} for p in parts], "H": a.height})
    js2 = f"""
const fs = await import("node:fs/promises");
const task = await taskSpace("platform logo raster");
const page = task.page("p1");
await page.goto("about:blank");
const png = await page.evaluate({RASTER_JS}, {payload});
await fs.writeFile({json.dumps(out_abs)}, Buffer.from(png.split(",")[1], "base64"));
""" + finish
    log = run_js(js2)
    if not os.path.exists(out_abs):
        sys.exit("rasterise failed:\n" + log[-1500:])
    return out_abs


def run_chrome():
    from playwright.sync_api import sync_playwright

    headless = os.environ.get("CHROME_HEADLESS") == "1"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME_PATH, headless=headless)
        try:
            page = browser.new_page()
            try:
                page.goto(a.page, wait_until="domcontentloaded", timeout=45000)
            except Exception as exc:
                print("goto-warning", str(exc)[:120])
            page.wait_for_timeout(4000)

            if a.find:
                print(json.dumps(page.evaluate(FIND_JS), indent=1))
                sys.exit(0)

            if a.symbol:
                svg = page.evaluate(SYMBOL_JS, a.symbol)
                parts = [{"kind": "svg", "markup": svg, "x": 0, "y": 0, "w": 0, "h": 0}] if svg else []
            else:
                parts = page.evaluate(SELECTOR_JS, {"sel": a.selector, "up": a.parent})

            if not parts:
                sys.exit("no logo element found — run with --find")

            prepare_parts_data(parts)
            page.goto("about:blank")
            png = page.evaluate(
                RASTER_JS,
                {"parts": [{k: p[k] for k in ("data", "x", "y", "w", "h")} for p in parts], "H": a.height},
            )
        finally:
            browser.close()

    out_abs = os.path.abspath(a.out)
    if os.path.exists(out_abs):
        os.remove(out_abs)
    with open(out_abs, "wb") as f:
        f.write(base64.b64decode(png.split(",", 1)[1]))
    return out_abs


if not a.find and not a.out:
    sys.exit("--out required")

out_path = run_ego() if a.engine == "ego" else run_chrome()

from PIL import Image
import numpy as np

im = Image.open(out_path).convert("RGBA")
im = im.crop(im.getbbox())
im.save(out_path)
cols = (np.asarray(im.getchannel("A")) > 10).any(axis=0)
x = 0
while x < len(cols) and cols[x]:
    x += 1
print(f"saved {out_path} {im.size}; first transparent gap at x={x}")
print("CHECK IT: Read the PNG on light and dark backgrounds — some header logos are white-on-transparent.")
