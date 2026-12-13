import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { paintCinemaArt } from './cinema-art.mjs';

const options = { root: resolve(dirname(fileURLToPath(import.meta.url)), '..') };
for (let index = 2; index < process.argv.length; index++) {
    const keys = { '--root': 'root', '--playwright-module': 'playwrightModule', '--browser-executable': 'browserExecutable' };
    const key = keys[process.argv[index]];
    const value = process.argv[++index];
    if (!key || !value || value.startsWith('--')) throw new Error('Expected --root, --playwright-module or --browser-executable followed by a path');
    options[key] = resolve(value);
}
const { chromium } = createRequire(import.meta.url)(options.playwrightModule || 'playwright');
const icon = (await readFile(join(options.root, 'assets', 'app-icon.png'))).toString('base64');
const scenes = [
    { scene: 'night', file: 'cinema-lake.webp', width: 1440, height: 720 },
    { scene: 'coast', file: 'cinema-coast.webp', width: 960, height: 480 },
    { scene: 'signal', file: 'cinema-signal.webp', width: 960, height: 480 },
];
const browser = await chromium.launch({ headless: true, ...(options.browserExecutable ? { executablePath: options.browserExecutable } : {}) });
try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.route('**/*', route => route.request().url().startsWith('data:') ? route.continue() : route.abort());
    const assets = new Map();
    for (const scene of scenes) {
        const bytes = Buffer.from(await page.evaluate(paintCinemaArt, scene), 'base64');
        if (bytes.toString('ascii', 8, 12) !== 'WEBP') throw new Error('WebP encoding failed: ' + scene.file);
        assets.set(scene.file, bytes);
    }
    const lake = assets.get('cinema-lake.webp').toString('base64');
    await page.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
      * { box-sizing: border-box; }
      body {
        position: relative; width: 1200px; height: 630px; margin: 0; padding: 66px 72px; overflow: hidden;
        background: #0b0f0d; color: #edf1e8; font-family: 'Segoe UI', 'Microsoft YaHei UI', sans-serif;
      }
      .art { position: absolute; inset: 0 0 0 25%; object-fit: cover; width: 75%; height: 100%; object-position: 65%; }
      .shade { position: absolute; inset: 0; background: linear-gradient(90deg, #0b0f0d 27%, #0b0f0d8c 53%, transparent 76%), linear-gradient(0deg,#0b0f0d 1%,transparent 38%); }
      main { position: relative; }
      .brand { display: flex; align-items: center; gap: 14px; font-size: 30px; font-weight: 650; letter-spacing: -.04em; }
      .brand img { width: 44px; height: 44px; border-radius: 11px; }
      h1 { margin: 88px 0 23px; font-size: 66px; font-weight: 620; letter-spacing: -.045em; line-height: 1.15; }
      h1 span { color: #bbed9d; }
      p { margin: 0; color: #c0c9bd; font-size: 21px; line-height: 1.7; }
      .rule { width: 37px; height: 2px; margin-bottom: 23px; background: #bbed9d; }
    </style><body>
      <img class="art" src="data:image/webp;base64,${lake}" alt=""><div class="shade"></div>
      <main><div class="brand"><img src="data:image/png;base64,${icon}" alt="">Momoka</div>
        <h1>你的片库，<br><span>你的桌面影院。</span></h1><div class="rule"></div>
        <p>为 Windows 打造的原生媒体客户端<br>Emby · Jellyfin · 飞牛影视</p>
      </main></body></html>`);
    await page.evaluate(() => document.fonts.ready);
    assets.set('introduction-social.png', await page.screenshot({ type: 'png' }));
    for (const [file, bytes] of assets) {
        for (const folder of ['assets', 'dist/assets']) await writeFile(join(options.root, folder, file), bytes);
        console.log(`${file}: ${bytes.length} bytes`);
    }
} finally { await browser.close(); }
