// Lightweight zero-dependency Google Chrome CDP driver for Node 24+.
// Replaces ego-browser taskSpace() for QA metrics, scroll-shots, and Wix deploy scripts.
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";

async function findBrowser() {
  const names=process.platform==='win32' ? ['chrome.exe','msedge.exe'] : ['google-chrome','chromium','chromium-browser','chrome'];
  const candidates=(process.env.PATH||'').split(path.delimiter).filter(Boolean).flatMap(dir=>names.map(n=>path.join(dir,n)));
  if(process.platform==='darwin') {
    for(const root of [os.homedir(),path.parse(os.homedir()).root])
      for(const name of ['Google Chrome','Chromium'])
        candidates.push(path.join(root,'Applications',name+'.app','Contents','MacOS',name));
  }
  if(process.platform==='win32')
    for(const root of [process.env.PROGRAMFILES,process.env.LOCALAPPDATA].filter(Boolean))
      candidates.push(path.join(root,'Google','Chrome','Application','chrome.exe'));
  for(const file of process.env.CHROME_PATH ? [process.env.CHROME_PATH] : candidates){
    try {await fs.access(file,fs.constants.X_OK);if((await fs.stat(file)).isFile()) return file;} catch{}
  }
  throw new Error("No compatible browser detected. Use an approved host browser or set CHROME_PATH.");
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForWsUrl(baseUrl, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const page = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {
      // Chrome still starting up
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for Chrome DevTools endpoint at ${baseUrl}`);
}

class CdpPage {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.eventWaiters = new Map();

    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(typeof ev.data === "string" ? ev.data : ev.data.toString());
      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (!entry) return;
        this.pending.delete(msg.id);
        if (msg.error) entry.reject(new Error(`${entry.method}: ${msg.error.message}`));
        else entry.resolve(msg.result);
        return;
      }
      if (msg.method) {
        const list = this.eventWaiters.get(msg.method);
        if (list && list.length) {
          this.eventWaiters.delete(msg.method);
          for (const resolve of list) resolve(msg.params);
        }
      }
    });

    ws.addEventListener("close", () => {
      for (const [, entry] of this.pending) {
        entry.reject(new Error("Chrome CDP WebSocket closed"));
      }
      this.pending.clear();
    });
  }

  cdp(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  waitForEvent(method, timeoutMs = 45000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const list = this.eventWaiters.get(method) || [];
        this.eventWaiters.set(method, list.filter((fn) => fn !== onEvent));
        reject(new Error(`Timed out waiting for ${method} after ${timeoutMs}ms`));
      }, timeoutMs);
      const onEvent = (params) => {
        clearTimeout(timer);
        resolve(params);
      };
      const list = this.eventWaiters.get(method) || [];
      list.push(onEvent);
      this.eventWaiters.set(method, list);
    });
  }

  async goto(url, { timeout = 45000, waitUntil = "load" } = {}) {
    const eventName =
      waitUntil === "domcontentloaded" ? "Page.domContentEventFired" : "Page.loadEventFired";
    const eventPromise = this.waitForEvent(eventName, timeout);
    const nav = await this.cdp("Page.navigate", { url });
    if (nav && nav.errorText) {
      eventPromise.catch(() => {});
      throw new Error(`Navigation error (${url}): ${nav.errorText}`);
    }
    await eventPromise;
  }

  async evaluate(fnOrExpr, arg) {
    const expression =
      typeof fnOrExpr === "function"
        ? `(${fnOrExpr.toString()})(${arg === undefined ? "" : JSON.stringify(arg)})`
        : String(fnOrExpr);
    const res = await this.cdp("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const desc =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        "Runtime evaluation error";
      throw new Error(desc);
    }
    return res.result ? res.result.value : undefined;
  }

  async waitForFunction(fn, arg, { timeout = 30000, poll = 200 } = {}) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      try {
        if (await this.evaluate(fn, arg)) return true;
      } catch {
        // Ignore transient navigation/execution-context errors while polling
      }
      await this.waitForTimeout(poll);
    }
    throw new Error(`waitForFunction timed out after ${timeout}ms`);
  }

  waitForTimeout(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  snapshot() {
    return this.evaluate(() => (document.body ? document.body.innerText : ""));
  }

  async click(selector) {
    const ok = await this.evaluate((sel) => {
      let el = null;
      const tm = sel.match(/^text=(?:"([^"]*)"|'([^']*)'|(.*))$/);
      if (tm) {
        const target = (tm[1] ?? tm[2] ?? tm[3] ?? "").trim();
        const candidates = [...document.querySelectorAll("button, a, [role='button'], span, div")];
        el = candidates.find((n) => (n.innerText || n.textContent || "").trim() === target);
        if (!el) {
          el = candidates.find((n) => (n.innerText || n.textContent || "").includes(target));
        }
      } else {
        el = document.querySelector(sel);
      }
      if (!el) return false;
      el.scrollIntoView({ block: "center", inline: "center" });
      el.click();
      return true;
    }, selector);
    if (!ok) throw new Error(`Element not found for click: ${selector}`);
  }
}

export async function openChromePage({
  headless = false,
  userDataDir = null,
  ephemeral = !userDataDir,
  cdpUrl = process.env.CHROME_CDP_URL || "",
} = {}) {
  let proc = null;
  let tempDir = null;
  let endpoint = cdpUrl.replace(/\/$/, "");

  if (!endpoint) {
    const binary = await findBrowser();
    const port = await getFreePort();
    let profileDir = userDataDir;
    if (ephemeral || !profileDir) {
      tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "chrome-cdp-"));
      profileDir = tempDir;
    } else {
      await fs.mkdir(profileDir, { recursive: true });
    }

    const args = [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profileDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--window-size=1440,900",
    ];
    if (headless) args.push("--headless=new");
    args.push("about:blank");

    let endpointReady = false;
    let lastExitErr = null;
    let stderr = "";
    proc = spawn(binary, args, { stdio: ["ignore", "ignore", "pipe"] });
    proc.stderr.on("data", (d) => {
      stderr += d.toString();
    });
    proc.on("exit", (code) => {
      if (code && code !== 0 && !endpointReady) {
        lastExitErr = new Error(
          `Chrome exited early (code ${code}). If using a persistent profile (${profileDir}), close other Chrome windows using that profile first.\n${stderr.slice(-500)}`
        );
      }
    });

    endpoint = `http://127.0.0.1:${port}`;
    let ws;

    try {
      const wsUrl = await waitForWsUrl(endpoint, 15000);
      endpointReady = true;
      ws = new WebSocket(wsUrl);
      await new Promise((resolve, reject) => {
        ws.addEventListener("open", resolve, { once: true });
        ws.addEventListener("error", (e) => reject(new Error(e.message || "WebSocket open failed")), {
          once: true,
        });
      });
    } catch (err) {
      if (proc && !proc.killed) proc.kill("SIGKILL");
      if (tempDir) await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
      throw lastExitErr || err;
    }

    return await initSession(ws, proc, tempDir);
  }

  const wsUrl = await waitForWsUrl(endpoint, 10000);
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", (e) => reject(new Error(e.message || "WebSocket open failed")), {
      once: true,
    });
  });

  return await initSession(ws, proc, tempDir);
}

async function initSession(ws, proc, tempDir) {
  const page = new CdpPage(ws);
  await page.cdp("Page.enable");
  await page.cdp("Runtime.enable");

  const close = async () => {
    if (proc) {
      try {
        await page.cdp("Browser.close");
      } catch {}
    }
    try {
      ws.close();
    } catch {}
    if (proc && proc.exitCode === null) {
      await new Promise((r) => setTimeout(r, 400));
      if (proc.exitCode === null) proc.kill("SIGTERM");
      await new Promise((r) => setTimeout(r, 400));
      if (proc.exitCode === null) proc.kill("SIGKILL");
    }
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }
  };

  return { page, close };
}
