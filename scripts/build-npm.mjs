#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'node_modules', 'tdesign-miniprogram', 'miniprogram_dist');
const DEST = path.join(ROOT, 'miniprogram', 'miniprogram_npm', 'tdesign-miniprogram');

if (!fs.existsSync(SRC)) {
  console.error('tdesign-miniprogram not installed. Run `npm install` first.');
  process.exit(1);
}

fs.mkdirSync(path.dirname(DEST), { recursive: true });
fs.rmSync(DEST, { recursive: true, force: true });
fs.cpSync(SRC, DEST, { recursive: true });

const pageJson = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'miniprogram', 'pages', 'podcast', 'confirm', 'index.json'), 'utf8')
);
const components = Object.entries(pageJson.usingComponents || {});
for (const [tag, relPath] of components) {
  const base = path.join(ROOT, 'miniprogram', 'miniprogram_npm', relPath);
  if (!fs.existsSync(`${base}.json`) || !fs.existsSync(`${base}.wxml`) || !fs.existsSync(`${base}.js`)) {
    console.error(`Missing built component for ${tag}: ${base}`);
    process.exit(1);
  }
}

console.log(`BUILT miniprogram_npm/tdesign-miniprogram (${components.length} page components verified).`);
