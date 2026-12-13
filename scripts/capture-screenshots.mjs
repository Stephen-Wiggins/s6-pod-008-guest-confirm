#!/usr/bin/env node
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = process.cwd();
// Output to an isolated directory so optional H5 preview captures never overwrite native WeChat DevTools screenshots in artifacts/screenshots/.
const OUT_DIR = path.join(ROOT, 'artifacts', 'preview-screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].filter(Boolean);

const chromeBin = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!chromeBin) {
  console.error('Chrome/Chromium binary not found. Set CHROME_PATH to run screenshot capture.');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.png': 'image/png'
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const filePath = path.join(ROOT, urlPath === '/' ? 'preview/index.html' : urlPath);
  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}/preview/index.html`;

const userDataDir = path.join(ROOT, 'artifacts', '.chrome-profile');
fs.rmSync(userDataDir, { recursive: true, force: true });

const chrome = spawn(chromeBin, [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--remote-debugging-port=0',
  `--user-data-dir=${userDataDir}`,
  'about:blank'
], { stdio: ['ignore', 'pipe', 'pipe'] });

const wsUrl = await new Promise((resolve, reject) => {
  let stderr = '';
  const timer = setTimeout(() => reject(new Error(`Chrome startup timeout: ${stderr}`)), 15000);
  chrome.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
    const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (m) {
      clearTimeout(timer);
      resolve(m[1]);
    }
  });
  chrome.on('exit', (code) => {
    clearTimeout(timer);
    reject(new Error(`Chrome exited early (${code}): ${stderr}`));
  });
});

// Connect to first page target via HTTP /json/list
const debugPort = new URL(wsUrl).port;
const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
const pageTarget = targets.find((t) => t.type === 'page');
const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve);
  ws.addEventListener('error', reject);
});

let msgId = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const data = JSON.parse(ev.data.toString());
  if (data.id && pending.has(data.id)) {
    const { resolve, reject } = pending.get(data.id);
    pending.delete(data.id);
    if (data.error) reject(new Error(data.error.message));
    else resolve(data.result);
  }
});

function cdp(method, params = {}) {
  const id = ++msgId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

await cdp('Page.enable');
await cdp('Runtime.enable');

const SHOTS = [
  { file: '01-state-pending.png', state: 'pending', width: 390, height: 844, fullPage: true },
  { file: '02-state-submitted.png', state: 'submitted', width: 390, height: 844, fullPage: true },
  { file: '03-state-expired.png', state: 'expired', width: 390, height: 844, fullPage: false },
  { file: '04-responsive-iphone-se-375x667.png', state: 'pending', width: 375, height: 667, fullPage: true },
  { file: '05-responsive-iphone-15-pro-max-430x932.png', state: 'pending', width: 430, height: 932, fullPage: true },
  { file: '06-validation-missing-comment.png', state: 'validation_error', width: 375, height: 667, fullPage: true },
  { file: '07-post-submit-result.png', state: 'result', width: 390, height: 844, fullPage: false }
];

const report = [];

for (const shot of SHOTS) {
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: shot.width,
    height: shot.height,
    deviceScaleFactor: 2,
    mobile: true
  });
  await cdp('Page.navigate', { url: `${baseUrl}?state=${shot.state}${shot.fullPage ? '&fullpage=1' : ''}` });
  await new Promise((r) => setTimeout(r, 450));

  const metrics = await cdp('Runtime.evaluate', {
    expression: `JSON.stringify({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
      expiredHasContact: /1[3-9]\\d{9}|[\\w.-]+@[\\w.-]+\\.\\w+|微信|wxid|400-/i.test(document.body.innerText)
    })`,
    returnByValue: true
  });

  const info = JSON.parse(metrics.result.value);
  if (info.overflowX) {
    throw new Error(`Horizontal overflow detected on ${shot.file}: scrollWidth=${info.scrollWidth} > innerWidth=${info.innerWidth}`);
  }
  if (shot.state === 'expired' && info.expiredHasContact) {
    throw new Error(`Forbidden contact info detected on expired state!`);
  }

  const clipHeight = shot.fullPage ? Math.max(shot.height, info.scrollHeight) : shot.height;
  const { data } = await cdp('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: shot.fullPage,
    clip: { x: 0, y: 0, width: shot.width, height: clipHeight, scale: 1 }
  });

  const outPath = path.join(OUT_DIR, shot.file);
  fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
  report.push({ ...shot, ...info, bytes: fs.statSync(outPath).size });
  console.log(`CAPTURED ${shot.file} | ${shot.width}x${shot.height} | scrollWidth=${info.scrollWidth} <= innerWidth=${info.innerWidth} (overflowX=${info.overflowX}) | ${fs.statSync(outPath).size} bytes`);
}

fs.writeFileSync(
  path.join(OUT_DIR, 'overflow-check-report.json'),
  JSON.stringify(report, null, 2)
);

ws.close();
const exitDone = new Promise((resolve) => chrome.once('exit', resolve));
chrome.kill();
await Promise.race([exitDone, new Promise((r) => setTimeout(r, 2000))]);
server.close();
try {
  fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 });
} catch {
  // Ignore transient Chrome profile lock on teardown
}
console.log(`ALL ${SHOTS.length} SCREENSHOTS CAPTURED & ZERO-OVERFLOW VERIFIED.`);
