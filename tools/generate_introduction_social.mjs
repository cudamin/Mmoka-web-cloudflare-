import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const options = { root: resolve(dirname(fileURLToPath(import.meta.url)), '..') };
for (let index = 2; index < process.argv.length; index++) {
  const keys = { '--root': 'root', '--playwright-module': 'playwrightModule', '--browser-executable': 'browserExecutable' };
  const key = keys[process.argv[index]];
  const value = process.argv[++index];
  if (!key || !value || value.startsWith('--')) throw new Error('Expected --root, --playwright-module or --browser-executable followed by a path');
  options[key] = resolve(value);
}
const require = createRequire(import.meta.url);
const { chromium } = require(options.playwrightModule || 'playwright');
const icon = (await readFile(join(options.root, 'assets', 'app-icon.png'))).toString('base64');
const browser = await chromium.launch({ headless: true, ...(options.browserExecutable ? { executablePath: options.browserExecutable } : {}) });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.route('**/*', route => route.request().url().startsWith('data:') ? route.continue() : route.abort());
  await page.setContent(`<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;background:#f7f8f5;color:#24362b;font-family:'Segoe UI','Microsoft YaHei',sans-serif;padding:60px 72px}.brand{display:flex;gap:12px;align-items:center;font-size:30px;font-weight:700;letter-spacing:-1px}.brand img{width:40px;height:40px;border-radius:10px}.brand span{color:#47745a}h1{font-size:67px;font-weight:500;line-height:1.45;letter-spacing:-3px;margin:50px 0 21px}h1 em{font-family:SimSun,serif;font-style:normal;color:#47745a}p{font-size:19px;color:#85917d;line-height:1.9}small{position:absolute;bottom:50px;color:#9aa590;font-size:13px;letter-spacing:1px}.art{position:absolute;right:66px;top:140px;width:360px;height:360px;border:1px solid #dce5d3;border-radius:50%;background:#eaf0e3}.orb{position:absolute;inset:37px;border:1px dashed #cddcbd;border-radius:50%}.card{position:absolute;inset:82px;border-radius:37px;transform:rotate(-12deg);background:#2a4837;box-shadow:0 30px 45px #233a3222;display:grid;place-items:center}.card img{width:125px;height:125px;border-radius:29px}.star{position:absolute;right:47px;top:-12px;font-size:55px;color:#a6ba88}.note{position:absolute;right:98px;bottom:80px;padding:13px 22px;background:#f9fbf6;border:1px solid #dfe7d6;border-radius:9px;color:#73915f;font-size:13px;transform:rotate(4deg)}
  </style><div class="brand"><img src="data:image/png;base64,${icon}" alt="">Momoka<span>.</span></div><h1>把<em>热爱</em>，<br>留给每一帧。</h1><p>你的媒体，你的节奏。<br>为 Windows 打造的原生媒体客户端。</p><small>开源透明 · 原生体验 · 无广告</small><div class="art"><div class="orb"></div><div class="card"><img src="data:image/png;base64,${icon}" alt=""></div><span class="star">✳</span></div><div class="note">Your library. Your moments.</div></html>`);
  await page.evaluate(() => document.fonts.ready);
  const bytes = await page.screenshot({ type: 'png' });
  for (const folder of ['assets', 'dist/assets']) await writeFile(join(options.root, folder, 'introduction-social.png'), bytes);
  console.log('Generated original brand social image (1200 × 630), source/dist identical.');
} finally { await browser.close(); }
