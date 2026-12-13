#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCAN_DIRS = ['miniprogram', 'tests', 'preview', 'scripts'];
const FORBIDDEN_PATTERNS = [
  { name: 'Overseas telemetry SDK (Sentry/GA/Mixpanel/Amplitude/Segment)', re: /@sentry\/|google-analytics|gtag\(|mixpanel|amplitude|segment\.io|posthog/i },
  { name: 'Hardcoded secret/API key', re: /sk-[A-Za-z0-9]{20,}|cph_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}/ },
  { name: 'Global BackgroundAudioManager usage in page', re: /getBackgroundAudioManager/, onlyIn: 'miniprogram/pages/podcast/confirm' },
  { name: 'Phone number in expired view / mock', re: /1[3-9]\d{9}/, onlyIn: 'miniprogram' },
  { name: 'Email address in miniprogram', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, onlyIn: 'miniprogram' },
  { name: 'WeChat contact button in miniprogram', re: /open-type=["']contact["']/, onlyIn: 'miniprogram' }
];

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'artifacts' || entry.name === 'miniprogram_npm') continue;
      walk(full, files);
    } else if (/\.(ts|js|mjs|wxml|wxss|json|html|md)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

const failures = [];
let scanned = 0;

for (const sub of SCAN_DIRS) {
  for (const file of walk(path.join(ROOT, sub))) {
    const rel = path.relative(ROOT, file);
    if (rel === 'scripts/check-hygiene.mjs') continue;
    scanned += 1;
    const content = fs.readFileSync(file, 'utf8');
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.onlyIn && !rel.startsWith(rule.onlyIn)) continue;
      if (rule.re.test(content)) {
        failures.push(`${rel}: violated [${rule.name}]`);
      }
    }
  }
}

// Verify expired WXML block has exact copy, zero contact info, and offline-safe dot radios
const wxml = fs.readFileSync(path.join(ROOT, 'miniprogram/pages/podcast/confirm/index.wxml'), 'utf8');
const expiredMatch = wxml.match(/<!-- Expired State[\s\S]*?<!-- Post-Submit Result Page/);
if (!expiredMatch || !expiredMatch[0].includes('请联系工作人员重新发起')) {
  failures.push('index.wxml expired block missing required copy: 请联系工作人员重新发起');
}
if (expiredMatch && /1[3-9]\d{9}|[\w.-]+@[\w.-]+\.\w+|微信|wxid|tel:|mailto:|400-|open-type=["']contact["']/i.test(expiredMatch[0])) {
  failures.push('index.wxml expired block contains forbidden contact info');
}
const radioDotCount = (wxml.match(/icon="dot"/g) || []).length;
if (radioDotCount < 9) {
  failures.push(`index.wxml expected offline-safe icon="dot" on all 3 radio groups & 6 radios, found ${radioDotCount}`);
}
const audioAsset = path.join(ROOT, 'miniprogram/assets/audio/fictional-episode-clip.mp3');
if (!fs.existsSync(audioAsset) || fs.statSync(audioAsset).size === 0) {
  failures.push('missing non-empty mock audio asset: miniprogram/assets/audio/fictional-episode-clip.mp3');
}

if (failures.length > 0) {
  console.error('HYGIENE CHECK FAILED:');
  for (const f of failures) console.error('  -', f);
  process.exit(1);
}

console.log(`HYGIENE CHECK PASSED (${scanned} files scanned): zero overseas SDKs, zero hardcoded secrets, zero global player usage in confirm page, zero PII/contact info.`);
