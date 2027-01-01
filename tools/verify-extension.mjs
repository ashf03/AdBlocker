// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const debugPort = 9223;
const pagePort = 8877;
const root = new URL("..", import.meta.url).pathname;
const unpacked = join(root, "var/package/unpacked");
const profile = join(tmpdir(), `adblock-chrome-${Date.now()}`);

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function cdp(ws, method, params = {}, sessionId) {
  const id = cdp.nextId++;
  const payload = { id, method, params };
  if (sessionId) {
    payload.sessionId = sessionId;
  }
  ws.send(JSON.stringify(payload));
  return await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`CDP timeout for ${method}`)), 15000);
    const onMessage = (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id === id) {
        clearTimeout(timer);
        ws.removeEventListener("message", onMessage);
        if (message.error) {
          reject(new Error(`${method}: ${message.error.message}`));
          return;
        }
        resolve(message.result);
      }
    };
    ws.addEventListener("message", onMessage);
  });
}
cdp.nextId = 1;

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", reject);
  });
  return ws;
}

async function listTargets() {
  const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
  return await response.json();
}

async function waitFor(predicate, label) {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    const value = await predicate();
    if (value) {
      return value;
    }
    await wait(200);
  }
  throw new Error(`timed out waiting for ${label}`);
}

const page = `<!doctype html>
<html>
  <body>
    <div id="AdSense1">advertising placeholder</div>
    <script>
      window.customLoaded = false;
      window.blockedRemote = false;
      fetch("https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js")
        .then(() => { window.blockedRemote = false; })
        .catch(() => { window.blockedRemote = true; });
    </script>
    <script src="/custom-ad.js"></script>
  </body>
</html>`;

await mkdir(profile, { recursive: true });
const server = createServer((request, response) => {
  if (request.url === "/custom-ad.js") {
    response.writeHead(200, { "content-type": "application/javascript" });
    response.end("window.customLoaded = true;");
    return;
  }
  response.writeHead(200, { "content-type": "text/html" });
  response.end(page);
});
await new Promise((resolve) => server.listen(pagePort, "127.0.0.1", resolve));
const pageOrigin = `http://localhost:${pagePort}`;

const chrome = spawn(
  chromePath,
  [
    `--user-data-dir=${profile}`,
    "--enable-unsafe-extension-debugging",
    `--remote-debugging-port=${debugPort}`,
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "about:blank"
  ],
  { stdio: "ignore" }
);

try {
  const version = await waitFor(async () => {
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
      return await response.json();
    } catch {
      return null;
    }
  }, "Chrome debugging endpoint");

  const browser = await connect(version.webSocketDebuggerUrl);
  const loaded = await cdp(browser, "Extensions.loadUnpacked", { path: unpacked });
  const extensionId = loaded.id;
  if (typeof extensionId !== "string" || extensionId === "") {
    throw new Error("Chrome did not return an extension identifier");
  }

  const popupTarget = await fetch(
    `http://127.0.0.1:${debugPort}/json/new?chrome-extension://${extensionId}/src/popup/popup.html`,
    { method: "PUT" }
  ).then((response) => response.json());
  const extensionTarget = await waitFor(async () => {
    const targets = await listTargets();
    return targets.find((target) => String(target.url).includes("/dist/src/background/service-worker.js"));
  }, "extension service worker");
  await wait(1500);

  const pageTarget = await fetch(`http://127.0.0.1:${debugPort}/json/new?${pageOrigin}/`, { method: "PUT" }).then((response) =>
    response.json()
  );
  const pageWs = await connect(pageTarget.webSocketDebuggerUrl);
  await cdp(pageWs, "Runtime.enable");
  const cosmetic = await waitFor(async () => {
    const result = await cdp(pageWs, "Runtime.evaluate", {
      expression: "document.getElementById('AdSense1') ? getComputedStyle(document.getElementById('AdSense1')).display : ''",
      returnByValue: true
    });
    return result.result.value === "none" ? result : null;
  }, "default cosmetic hide");
  if (cosmetic.result.value !== "none") {
    throw new Error(`expected the default cosmetic hide to apply, got ${cosmetic.result.value}`);
  }
  const blocked = await waitFor(async () => {
    const result = await cdp(pageWs, "Runtime.evaluate", {
      expression: "window.blockedRemote",
      returnByValue: true
    });
    return result.result.value === true ? result : null;
  }, "blocked advertising request");
  if (blocked.result.value !== true) {
    throw new Error("expected the default lists to block the remote advertising script");
  }

  const worker = await connect(extensionTarget.webSocketDebuggerUrl);
  await cdp(worker, "Runtime.evaluate", {
    expression: `chrome.storage.local.get("adblock.state").then((stored) => {
      const state = stored["adblock.state"] || {};
      state.pausedHosts = ["localhost"];
      return chrome.storage.local.set({ "adblock.state": state });
    })`,
    awaitPromise: true
  });
  await wait(800);
  await cdp(pageWs, "Page.enable");
  await cdp(pageWs, "Page.reload", { ignoreCache: true });
  await wait(2000);
  const pausedDisplay = await cdp(pageWs, "Runtime.evaluate", {
    expression: "getComputedStyle(document.getElementById('AdSense1')).display",
    returnByValue: true
  });
  if (pausedDisplay.result.value === "none") {
    throw new Error("expected a paused site to skip cosmetic hiding");
  }

  await cdp(worker, "Runtime.evaluate", {
    expression: `chrome.storage.local.get("adblock.state").then((stored) => {
      const state = stored["adblock.state"] || {};
      state.pausedHosts = [];
      state.customFilters = ["/custom-ad.js$script"];
      return chrome.storage.local.set({ "adblock.state": state });
    })`,
    awaitPromise: true
  });
  await wait(2000);
  const dynamic = await cdp(worker, "Runtime.evaluate", {
    expression: "chrome.declarativeNetRequest.getDynamicRules().then(rules => rules.map(rule => rule.condition.urlFilter))",
    awaitPromise: true,
    returnByValue: true
  });
  if (!Array.isArray(dynamic.result.value) || !dynamic.result.value.includes("/custom-ad.js")) {
    throw new Error(`expected the custom filter to become a dynamic rule, got ${JSON.stringify(dynamic.result.value)}`);
  }
  await cdp(pageWs, "Page.reload", { ignoreCache: true });
  await wait(2000);
  const custom = await cdp(pageWs, "Runtime.evaluate", {
    expression: "window.customLoaded === true",
    returnByValue: true
  });
  if (custom.result.value === true) {
    throw new Error("expected the custom filter to block the local advertising script");
  }

  const generatedAt = JSON.parse(await readFile(join(root, "apps/extension/artifacts/manifest.json"), "utf8")).generatedAt;
  const compile = spawn("npm", ["run", "compile-lists"], {
    cwd: root,
    env: {
      ...process.env,
      NODE_USE_ENV_PROXY: "1",
      HTTPS_PROXY: "http://127.0.0.1:1",
      HTTP_PROXY: "http://127.0.0.1:1",
      FORCE_LIST_UPDATE: "1"
    },
    stdio: "ignore"
  });
  const compileCode = await new Promise((resolve) => compile.on("exit", resolve));
  if (compileCode === 0) {
    throw new Error("expected a forced list update through a dead proxy to fail");
  }
  const after = JSON.parse(await readFile(join(root, "apps/extension/artifacts/manifest.json"), "utf8")).generatedAt;
  if (after !== generatedAt) {
    throw new Error("a failed list update replaced the previously activated artifacts");
  }

  process.stdout.write("Chromium verification passed for default lists, pause, custom filters, cosmetics, and failed update recovery\n");
  browser.close();
  pageWs.close();
  worker.close();
} finally {
  chrome.kill("SIGTERM");
  server.close();
  await wait(300);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
