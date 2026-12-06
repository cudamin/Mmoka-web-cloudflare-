import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const options = {
    root: resolve(dirname(fileURLToPath(import.meta.url)), '..'),
};
for (let index = 2; index < process.argv.length; index++) {
    const argument = process.argv[index];
    const keys = { '--root': 'root', '--output-dir': 'outputDir', '--playwright-module': 'playwrightModule', '--browser-executable': 'browserExecutable' };
    assert.ok(keys[argument], 'Unknown option: ' + argument);
    const value = process.argv[++index];
    assert.ok(value && !value.startsWith('--'), 'Missing value for ' + argument);
    options[keys[argument]] = resolve(value);
}
options.outputDir ??= join(options.root, '.preview', 'introduction');

const titles = { library: '收藏，各有归处', playback: '沉浸，只需按下播放', organize: '订阅资源，追踪整理任务' };
const disclosure = '所有界面均为功能示意，不包含真实媒体数据';
const report = { pass: false, startedAt: new Date().toISOString(), root: options.root, checks: [], diagnostics: { pageErrors: [], consoleErrors: [], externalRequests: [], badResponses: [] }, layouts: [], screenshots: [] };
const contexts = [];
let browser;
let server;

function inside(directory, file) {
    const suffix = relative(directory, file);
    return suffix !== '..' && !suffix.startsWith('../') && !suffix.startsWith('..' + String.fromCharCode(92)) && !isAbsolute(suffix);
}

async function startServer(directory) {
    const root = await realpath(directory);
    const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
    const instance = createServer(async (request, response) => {
        try {
            const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
            const target = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
            if (!inside(root, target)) { response.writeHead(403).end(); return; }
            const actual = await realpath(target);
            if (!inside(root, actual)) { response.writeHead(403).end(); return; }
            const bytes = await readFile(actual);
            response.writeHead(200, { 'Content-Type': mime[extname(actual)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
            response.end(bytes);
        } catch {
            response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
        }
    });
    await new Promise((done, reject) => { instance.once('error', reject); instance.listen(0, '127.0.0.1', done); });
    return { instance, url: 'http://127.0.0.1:' + instance.address().port + '/' };
}

async function check(name, run) {
    const started = Date.now();
    try {
        await run();
        report.checks.push({ name, pass: true, elapsedMs: Date.now() - started });
        console.log('PASS ' + name);
    } catch (error) {
        report.checks.push({ name, pass: false, elapsedMs: Date.now() - started, error: String(error.stack ?? error) });
        console.error('FAIL ' + name + ': ' + error.message);
    }
}

async function visible(locator) {
    await locator.waitFor({ state: 'visible' });
    assert.ok(await locator.isVisible());
}

async function main() {
    await readFile(join(options.root, 'dist', 'index.html'));
    await mkdir(options.outputDir, { recursive: true });
    const { chromium } = createRequire(import.meta.url)(options.playwrightModule ?? 'playwright');
    const serving = await startServer(join(options.root, 'dist'));
    server = serving.instance;
    const url = serving.url;
    const origin = new URL(url).origin;
    browser = await chromium.launch({ headless: true, ...(options.browserExecutable ? { executablePath: options.browserExecutable } : {}) });

    async function makeContext(settings = {}) {
        const context = await browser.newContext({ viewport: { width: 1440, height: 1100 }, locale: 'zh-CN', serviceWorkers: 'block', ...settings });
        contexts.push(context);
        await context.route('**/*', async route => {
            const requested = route.request().url();
            if (requested.startsWith('data:') || requested.startsWith('blob:') || new URL(requested).origin === origin) await route.continue();
            else { report.diagnostics.externalRequests.push(requested); await route.abort('blockedbyclient'); }
        });
        context.on('page', page => {
            page.setDefaultTimeout(6000);
            page.on('pageerror', error => report.diagnostics.pageErrors.push(String(error)));
            page.on('console', message => { if (message.type() === 'error') report.diagnostics.consoleErrors.push(message.text()); });
            page.on('response', response => { if (response.status() >= 400) report.diagnostics.badResponses.push({ url: response.url(), status: response.status() }); });
        });
        return context;
    }

    const context = await makeContext();
    const page = await context.newPage();
    let visits = 0;
    async function home(target = page, fragment = '') {
        await target.goto(url + '?check=' + (++visits) + fragment, { waitUntil: 'networkidle' });
        await target.evaluate(() => document.fonts.ready);
    }

    await check('页面正常入口与必要栏目', async () => {
        await home();
        for (const id of ['main', 'top', 'features', 'experience', 'servers', 'download', 'faq']) assert.equal(await page.locator('#' + id).count(), 1, 'Missing or duplicate #' + id);
        await visible(page.locator('.site-header'));
        await visible(page.getByText(disclosure, { exact: false }).first());
        assert.equal(await page.locator('details.faq-item[open]').count(), 0, 'FAQ starts collapsed');
        for (const id of ['faq-resources', 'faq-servers', 'faq-moviepilot', 'faq-privacy']) assert.equal(await page.locator('details.faq-item#' + id).count(), 1);
        const bad = await page.locator('a[href^="#"]').evaluateAll(links => links.map(link => link.getAttribute('href')).filter(href => href.length > 1 && !document.getElementById(decodeURIComponent(href.slice(1)))));
        assert.deepEqual(bad, [], 'Internal links resolve');
    });

    for (const width of [1440, 1024, 768, 390, 320]) await check('响应式布局与图片 ' + width + 'px', async () => {
        await page.setViewportSize({ width, height: width < 768 ? 844 : 1100 });
        await home();
        const layout = await page.evaluate(() => {
            const overflow = [...document.querySelectorAll('main h1, main h2, main h3, main p, main button, main a, details, .site-header')].filter(element => {
                const style = getComputedStyle(element);
                return style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length && !element.closest('[hidden]') && !element.classList.contains('sr-only');
            }).filter(element => { const bounds = element.getBoundingClientRect(); return bounds.left < -1 || bounds.right > innerWidth + 1; }).map(element => ({ tag: element.tagName, id: element.id, className: element.className, text: element.textContent.trim().slice(0, 70) }));
            return { width: innerWidth, documentWidth: document.documentElement.scrollWidth, overflow, brokenImages: [...document.images].filter(image => !image.complete || image.naturalWidth === 0).map(image => image.getAttribute('src')) };
        });
        report.layouts.push(layout);
        assert.ok(layout.documentWidth <= width + 1, 'Page must not overflow horizontally');
        assert.deepEqual(layout.overflow, [], 'Text and controls must fit viewport');
        assert.deepEqual(layout.brokenImages, [], 'No broken images');
    });

    async function selected(scene) {
        const tab = page.locator('button[data-preview="' + scene + '"]');
        assert.equal(await tab.getAttribute('role'), 'tab');
        await page.waitForFunction(scene => document.querySelector('button[data-preview="' + scene + '"]')?.getAttribute('aria-selected') === 'true', scene);
        assert.equal(await page.locator('button[data-preview][aria-selected="true"]').count(), 1);
        assert.equal((await page.locator('#preview-title').innerText()).trim(), titles[scene]);
        for (const candidate of Object.keys(titles)) {
            const target = page.locator('[data-scene="' + candidate + '"]');
            assert.equal(await target.count(), 1, 'One scene for ' + candidate);
            assert.equal(await target.evaluate(element => element.hidden), candidate !== scene, 'Scene state: ' + candidate);
        }
        const caption = (await page.locator('#preview-caption').innerText()).trim();
        assert.ok(caption.length > 0);
        return caption;
    }

    await check('体验标签点击切换展示与说明', async () => {
        await page.setViewportSize({ width: 1440, height: 1100 });
        await home();
        const captions = [];
        for (const scene of Object.keys(titles)) { await page.locator('button[data-preview="' + scene + '"]').click(); captions.push(await selected(scene)); }
        assert.equal(new Set(captions).size, 3, 'Every preview has its own caption');
    });

    await check('体验标签键盘方向键与首尾键', async () => {
        await home();
        await page.locator('button[data-preview="library"]').focus();
        for (const [key, scene] of [['ArrowRight', 'playback'], ['ArrowRight', 'organize'], ['ArrowRight', 'library'], ['ArrowLeft', 'organize'], ['Home', 'library'], ['End', 'organize']]) {
            await page.keyboard.press(key);
            await selected(scene);
            assert.equal(await page.locator('button[data-preview="' + scene + '"]').evaluate(element => element === document.activeElement), true, 'Focus follows selection');
        }
    });

    await check('移动菜单点击、导航和 Escape 焦点恢复', async () => {
        await page.setViewportSize({ width: 390, height: 844 });
        await home();
        const toggle = page.locator('#menu-toggle');
        await visible(toggle);
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
        await toggle.click();
        assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
        await visible(page.locator('#site-nav'));
        await page.locator('#site-nav a[href="#features"]').click();
        assert.equal(new URL(page.url()).hash, '#features');
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
        await toggle.click();
        assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
        await page.keyboard.press('Escape');
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
        assert.equal(await toggle.evaluate(element => element === document.activeElement), true, 'Escape restores menu focus');
    });

    await check('FAQ 鼠标、键盘与资源问答入口', async () => {
        await page.setViewportSize({ width: 1440, height: 1100 });
        await home();
        const faq = page.locator('#faq-resources');
        const summary = faq.locator('summary');
        await summary.click();
        assert.equal(await faq.evaluate(element => element.open), true);
        await summary.click();
        assert.equal(await faq.evaluate(element => element.open), false);
        await summary.focus();
        await page.keyboard.press('Enter');
        assert.equal(await faq.evaluate(element => element.open), true);
        await page.keyboard.press('Space');
        assert.equal(await faq.evaluate(element => element.open), false);
        await page.locator('a[href="#faq-resources"]').first().click();
        await page.waitForFunction(() => document.getElementById('faq-resources').open);
        assert.equal(new URL(page.url()).hash, '#faq-resources');
    });

    await check('FAQ 深链接直接打开目标问题', async () => {
        await home(page, '#faq-resources');
        await page.waitForFunction(() => document.getElementById('faq-resources').open);
        assert.equal(await page.locator('#faq-resources').evaluate(element => element.open), true);
        await visible(page.locator('#faq-resources summary'));
    });

    await check('下载链接指向官方目标', async () => {
        await home();
        const downloads = await page.locator('#download a[href]').evaluateAll(links => links.map(link => link.href));
        const destination = href => { const target = new URL(href); return { origin: target.origin, path: target.pathname.endsWith('/') ? target.pathname.slice(0, -1) : target.pathname }; };
        assert.ok(downloads.some(href => { const target = destination(href); return target.origin === 'https://apps.microsoft.com' && target.path.toLowerCase() === '/detail/9nqjl7k0h8x0'; }), 'Microsoft Store link');
        assert.ok(downloads.some(href => { const target = destination(href); return target.origin === 'https://github.com' && target.path === '/cudamin/Momoka/releases'; }), 'GitHub Releases link');
        await visible(page.locator('#download'));
        // Inspect download destinations without following external links.
    });

    await check('指南导航与分享图片均使用当前资源', async () => {
        const homepage = await readFile(join(options.root, 'dist', 'index.html'), 'utf8');
        const ids = new Set([...homepage.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
        for (const name of ['emby-windows-client.html', 'jellyfin-subtitles.html', 'momoka-vs-jellyfin-media-player.html']) {
            const markup = await readFile(join(options.root, 'dist', name), 'utf8');
            for (const match of markup.matchAll(/href="index\.html#([^"]+)"/g)) assert.ok(ids.has(match[1]), name + ': #' + match[1]);
            assert.doesNotMatch(markup, /assets\/(?:hero(?:-800)?\.webp|social-preview\.jpg)/);
            assert.ok(markup.includes('assets/introduction-social.png'));
            const article = await context.newPage();
            await article.goto(url + name, { waitUntil: 'networkidle' });
            await visible(article.locator('h1').first());
            await article.close();
        }
        const share = await context.request.get(url + 'assets/introduction-social.png');
        assert.equal(share.status(), 200);
        assert.equal(share.headers()['content-type'], 'image/png');
    });

    await check('禁用 JavaScript 仍可阅读、下载和展开 FAQ', async () => {
        const fallback = await (await makeContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })).newPage();
        await fallback.goto(url, { waitUntil: 'networkidle' });
        await visible(fallback.locator('h1').first());
        await visible(fallback.locator('#site-nav a[href="#features"]'));
        await visible(fallback.locator('#download a[href*="apps.microsoft.com"]').first());
        await visible(fallback.locator('#preview-title'));
        await fallback.locator('#faq-resources summary').click();
        assert.notEqual(await fallback.locator('#faq-resources').getAttribute('open'), null);
        await visible(fallback.getByText(disclosure, { exact: false }).first());
    });

    await check('减少动态效果偏好', async () => {
        const reduced = await (await makeContext({ reducedMotion: 'reduce' })).newPage();
        await home(reduced);
        const motion = await reduced.evaluate(() => {
            const seconds = value => value.split(',').map(part => part.trim().endsWith('ms') ? parseFloat(part) / 1000 : parseFloat(part));
            const activeMotion = [...document.querySelectorAll('body *')].filter(element => element.getClientRects().length).filter(element => {
                const css = getComputedStyle(element);
                return (css.animationName !== 'none' && seconds(css.animationDuration).some(time => time > 0.05)) || seconds(css.transitionDuration).some(time => time > 0.05);
            }).map(element => element.id || element.className || element.tagName);
            return { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, scroll: getComputedStyle(document.documentElement).scrollBehavior, activeMotion };
        });
        assert.equal(motion.reduced, true);
        assert.notEqual(motion.scroll, 'smooth');
        assert.deepEqual(motion.activeMotion, []);
    });

    await check('生成桌面与移动端截图', async () => {
        await page.setViewportSize({ width: 1440, height: 1100 });
        await home();
        await page.screenshot({ path: join(options.outputDir, 'desktop.png'), animations: 'disabled' });
        await page.screenshot({ path: join(options.outputDir, 'desktop-full.png'), fullPage: true, animations: 'disabled' });
        await page.setViewportSize({ width: 390, height: 844 });
        await home();
        await page.screenshot({ path: join(options.outputDir, 'mobile.png'), fullPage: true, animations: 'disabled' });
        report.screenshots.push('desktop.png', 'desktop-full.png', 'mobile.png');
    });

    await check('无页面异常、资源失败或外部请求', async () => {
        assert.deepEqual(report.diagnostics.pageErrors, []);
        assert.deepEqual(report.diagnostics.consoleErrors, []);
        assert.deepEqual(report.diagnostics.badResponses, []);
        assert.deepEqual(report.diagnostics.externalRequests, []);
    });
    report.pass = report.checks.every(item => item.pass);
}

try { await main(); }
catch (error) { report.fatalError = String(error.stack ?? error); console.error(report.fatalError); }
finally {
    for (const context of contexts) await context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    if (server) { server.closeAllConnections(); await new Promise(done => server.close(done)); }
    report.finishedAt = new Date().toISOString();
    report.passed = report.checks.filter(item => item.pass).length;
    report.failed = report.checks.filter(item => !item.pass).length;
    await mkdir(options.outputDir, { recursive: true });
    await writeFile(join(options.outputDir, 'report.json'), JSON.stringify(report, null, 2) + String.fromCharCode(10), 'utf8');
    console.log('Introduction checks: ' + report.passed + '/' + report.checks.length + ' passed; report: ' + join(options.outputDir, 'report.json'));
    if (!report.pass) process.exitCode = 1;
}
