import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const deployed = readFileSync(join(root, 'dist/index.html'), 'utf8');
const script = readFileSync(join(root, 'introduction.js'), 'utf8');
const textOf = value => value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const attrsOf = value => Object.fromEntries([...value.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)].map(([, key, text]) => [key, text]));

function previews(markup) {
    const tabs = [...markup.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)]
        .map(([, source, content]) => ({ attrs: attrsOf(source), text: textOf(content) }))
        .filter(item => item.attrs['data-preview']);
    assert.deepEqual(tabs.map(item => item.attrs['data-preview']), ['library', 'playback', 'organize']);
    for (const [index, item] of tabs.entries()) {
        const scene = item.attrs['data-preview'];
        assert.equal(item.attrs.role, 'tab');
        assert.equal(item.attrs.id, 'tab-' + scene);
        assert.equal(item.attrs['aria-controls'], 'scene-' + scene);
        assert.equal(item.attrs['aria-selected'], String(index === 0));
        assert.ok(item.text);
        if (index > 0) assert.equal(item.attrs.tabindex, '-1');
        const panel = markup.match(new RegExp('<div\\b([^>]*\\bdata-scene="' + scene + '"[^>]*)>'));
        assert.ok(panel, 'Scene remains rendered: ' + scene);
        assert.equal(attrsOf(panel[1]).id, 'scene-' + scene);
        assert.doesNotMatch(panel[1], /\shidden(?:\s|=|$)/, 'All scene content is initially readable');
        assert.ok(!Object.hasOwn(attrsOf(panel[1]), 'role'), 'Without JavaScript the fallback is plain content, not a panel of missing tabs');
    }
    assert.match(markup, /class="preview-tabs"[^>]*hidden/);
    assert.match(markup, /role="tablist"[^>]*aria-label="[^"]+"/);
    for (const name of ['在一处浏览你的收藏', '把播放调到顺手', '在桌面跟进订阅']) assert.ok(textOf(markup).includes(name), name);
}

function illustrations(markup) {
    const text = textOf(markup);
    assert.match(text, /所有界面均为功能示意，不包含真实媒体数据/);
    assert.match(text, /非实际应用截图/);
    for (const source of ['assets/cinema-lake.webp', 'assets/cinema-coast.webp', 'assets/cinema-signal.webp']) assert.ok(markup.includes(source), 'Local original artwork: ' + source);
    assert.doesNotMatch(markup, /assets\/(?:readme|screenshots|posters)\//i);
    assert.match(text, /MoviePilot.*服务器整理/);
    assert.match(text, /需另行部署并配置 MoviePilot/);
    assert.doesNotMatch(text, /本机整理|本地媒体库|识别本地影视|本地目录|视频保持原位|TMDB API/);
}

function menuAndFaq(markup) {
    const menu = markup.match(/<button\b([^>]*\bid="menu-toggle"[^>]*)>/);
    assert.ok(menu);
    const attrs = attrsOf(menu[1]);
    assert.equal(attrs['aria-expanded'], 'false');
    assert.equal(attrs['aria-controls'], 'site-nav');
    assert.ok(attrs['aria-label']);
    assert.match(markup, /<nav\b[^>]*id="site-nav"[^>]*aria-label="[^"]+"/);
    for (const id of ['top', 'main', 'features', 'experience', 'servers', 'download', 'guides', 'faq', 'player']) assert.match(markup, new RegExp('id="' + id + '"'));
    const items = [...markup.matchAll(/<details\b([^>]*)>([\s\S]*?)<\/details>/g)]
        .map(([, source, content]) => ({ source, content, attrs: attrsOf(source) }))
        .filter(item => item.attrs.class?.split(/\s+/).includes('faq-item'));
    for (const id of ['faq-resources', 'faq-servers', 'faq-moviepilot', 'faq-privacy', 'faq-opensource']) assert.ok(items.some(item => item.attrs.id === id), id);
    for (const item of items) {
        assert.doesNotMatch(item.source, /\bopen(?:\s|=|$)/, 'FAQ starts collapsed');
        const summary = [...item.content.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary>/g)];
        assert.equal(summary.length, 1);
        assert.ok(textOf(summary[0][1]).length > 0);
        assert.doesNotMatch(summary[0][1], /<(?:button|a)\b/);
    }
    assert.match(markup, /href="#faq-resources"/);
}

function interactions(source) {
    for (const id of ['menu-toggle', 'site-nav', 'aria-controls']) assert.ok(source.includes(id), id);
    for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape']) assert.ok(source.includes(key), key);
    for (const relation of ['aria-selected', 'aria-expanded', 'aria-labelledby', 'tabpanel']) assert.ok(source.includes(relation), relation);
    assert.match(source, /panel\.hidden\s*=/);
    assert.match(source, /item\.open\s*=\s*true/);
    assert.match(source, /addEventListener\(['"]hashchange['"]/);
    assert.match(source, /openFaq\(location\.hash\)/);
    assert.match(source, /location\.hash\s*===\s*'#player'/, 'Legacy player links still open the playback preview');
    assert.doesNotMatch(source, /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage/);
}

for (const [name, markup] of [['source', html], ['deployment', deployed]]) {
    test(name + ': accessible, readable previews for no-JavaScript visitors', () => previews(markup));
    test(name + ': original artwork and accurate service disclosures', () => illustrations(markup));
    test(name + ': mobile navigation, legacy anchors and native FAQ controls', () => menuAndFaq(markup));
}
test('navigation, previews, keyboard controls and FAQ enhancement are wired', () => interactions(script));
test('deployment copy matches interactive behavior', () => assert.equal(script, readFileSync(join(root, 'dist/introduction.js'), 'utf8')));

const mutations = [
    ['broken tab relationship', () => previews(html.replace('aria-controls="scene-playback"', 'aria-controls="missing-panel"'))],
    ['multiple selected tabs', () => previews(html.replace('aria-selected="false"', 'aria-selected="true"'))],
    ['missing illustration disclosure', () => illustrations(html.replace('非实际应用截图', '实际应用截图'))],
    ['missing generated landscape', () => illustrations(html.replaceAll('assets/cinema-lake.webp', 'assets/missing.webp'))],
    ['retired local-library claim', () => illustrations(html.replace('需另行部署并配置 MoviePilot', '本机整理本地媒体库'))],
    ['broken mobile menu target', () => menuAndFaq(html.replace('aria-controls="site-nav"', 'aria-controls="unknown-nav"'))],
    ['FAQ unexpectedly open by default', () => menuAndFaq(html.replace('id="faq-resources">', 'id="faq-resources" open>'))],
    ['missing player anchor compatibility', () => menuAndFaq(html.replace('id="player"', 'id="player-removed"'))],
    ['missing deep-link listener', () => interactions(script.replace("addEventListener('hashchange'", "addEventListener('unused'"))],
    ['dropped legacy playback-link support', () => interactions(script.replace("location.hash === '#player'", "location.hash === '#missing'"))],
    ['remote media request', () => interactions(script + '\nfetch("https://example.test/media");')],
];
for (const [name, reject] of mutations) test('rejects ' + name, () => assert.throws(reject, assert.AssertionError));
