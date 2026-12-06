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

function tabs(markup) {
    const controls = [...markup.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)].map(([, source, content]) => ({ attrs: attrsOf(source), text: textOf(content) })).filter(item => item.attrs['data-preview']);
    assert.deepEqual(controls.map(item => item.attrs['data-preview']), ['library', 'playback', 'organize']);
    for (const [index, item] of controls.entries()) {
        const scene = item.attrs['data-preview'];
        assert.equal(item.attrs.role, 'tab');
        assert.equal(item.attrs.id, 'tab-' + scene);
        assert.equal(item.attrs['aria-controls'], 'scene-' + scene);
        assert.equal(item.attrs['aria-selected'], String(index === 0));
        assert.ok(item.text.length > 0);
        if (index !== 0) assert.equal(item.attrs.tabindex, '-1');
        const panel = markup.match(new RegExp('<div\\b([^>]*\\bdata-scene="' + scene + '"[^>]*)>'));
        assert.ok(panel, 'Preview panel: ' + scene);
        const attrs = attrsOf(panel[1]);
        assert.equal(attrs.id, 'scene-' + scene);
        assert.equal(attrs.role, 'tabpanel');
        assert.equal(attrs['aria-labelledby'], item.attrs.id);
        assert.equal(/\bhidden(?:\s|=|$)/.test(panel[1]), index !== 0);
    }
    assert.match(markup, /role="tablist"[^>]*aria-label="[^"]+"/);
    for (const id of ['preview-title', 'preview-caption']) assert.match(markup, new RegExp('id="' + id + '"'));
    assert.match(markup, /aria-live="polite"/);
}

function illustrations(markup) {
    assert.match(textOf(markup), /所有界面均为功能示意，不包含真实媒体数据/);
    assert.match(textOf(markup), /非实际应用截图/);
    for (const [, src] of markup.matchAll(/<img\b[^>]*src="([^"]+)"/g)) assert.equal(src, 'assets/app-icon.png');
    assert.doesNotMatch(markup, /assets\/(?:readme|screenshots|posters)\//i);
    assert.match(textOf(markup), /MoviePilot.*服务器整理/);
    assert.match(textOf(markup), /需另行部署并配置 MoviePilot/);
    assert.doesNotMatch(textOf(markup), /本机整理|本地媒体库|识别本地影视|本地目录|视频保持原位|TMDB API/);
}

function menuAndFaq(markup) {
    const menu = markup.match(/<button\b([^>]*\bid="menu-toggle"[^>]*)>/);
    assert.ok(menu);
    const attrs = attrsOf(menu[1]);
    assert.equal(attrs['aria-expanded'], 'false');
    assert.equal(attrs['aria-controls'], 'site-nav');
    assert.ok(attrs['aria-label']);
    assert.match(markup, /<nav\b[^>]*id="site-nav"[^>]*aria-label="[^"]+"/);
    for (const id of ['features', 'experience', 'servers', 'download', 'faq']) assert.match(markup, new RegExp('id="' + id + '"'));
    const items = [...markup.matchAll(/<details\b([^>]*)>([\s\S]*?)<\/details>/g)].map(([, source, content]) => ({ source, content, attrs: attrsOf(source) })).filter(item => item.attrs.class?.split(/\s+/).includes('faq-item'));
    for (const id of ['faq-resources', 'faq-servers', 'faq-moviepilot', 'faq-privacy']) assert.ok(items.some(item => item.attrs.id === id), 'Required question: ' + id);
    for (const item of items) {
        assert.doesNotMatch(item.source, /\bopen(?:\s|=|$)/, 'FAQ starts collapsed');
        const summaries = [...item.content.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary>/g)];
        assert.equal(summaries.length, 1);
        assert.ok(textOf(summaries[0][1]).length > 0);
        assert.doesNotMatch(summaries[0][1], /<(?:button|a)\b/);
    }
    assert.match(markup, /href="#faq-resources"/);
}

function interactions(source) {
    for (const id of ['menu-toggle', 'site-nav', 'preview-title', 'preview-caption']) assert.ok(source.includes(id), 'Interaction target: ' + id);
    for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape']) assert.ok(source.includes(key), 'Keyboard action: ' + key);
    for (const scene of ['library', 'playback', 'organize']) assert.match(source, new RegExp(scene + ':\\s*\\['), 'Preview description: ' + scene);
    for (const relation of ['aria-selected', 'aria-expanded']) assert.ok(source.includes(relation));
    assert.match(source, /scene\.hidden\s*=/);
    assert.match(source, /item\.open\s*=\s*true/);
    assert.match(source, /addEventListener\(['"]hashchange['"]/);
    assert.match(source, /openFaq\(location\.hash\)/);
    assert.doesNotMatch(source, /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage/, 'Static introduction has no media or account data transport');
}

for (const [label, markup] of [['source', html], ['dist', deployed]]) {
    test(label + ': accessible three-scene experience', () => tabs(markup));
    test(label + ': abstract examples and current local-library behavior', () => illustrations(markup));
    test(label + ': mobile navigation and native FAQ entry contracts', () => menuAndFaq(markup));
}
test('introduction script wires keyboard, scene and FAQ controls', () => interactions(script));
test('deployment script matches current introduction behavior', () => assert.equal(script, readFileSync(join(root, 'dist/introduction.js'), 'utf8')));

const mutations = [
    ['broken tab panel relation', () => tabs(html.replace('aria-controls="scene-playback"', 'aria-controls="missing-panel"'))],
    ['multiple selected tabs', () => tabs(html.replace('aria-selected="false"', 'aria-selected="true"'))],
    ['missing example disclosure', () => illustrations(html.replaceAll('所有界面均为功能示意，不包含真实媒体数据', '真实媒体库'))],
    ['retired local-library claims', () => illustrations(html.replace('MoviePilot · 服务器整理', '本机整理本地媒体库'))],
    ['broken mobile menu target', () => menuAndFaq(html.replace('aria-controls="site-nav"', 'aria-controls="unknown-nav"'))],
    ['expanded FAQ by default', () => menuAndFaq(html.replace('id="faq-resources">', 'id="faq-resources" open>'))],
    ['missing deep-link listener', () => interactions(script.replace("addEventListener('hashchange'", "addEventListener('unused'"))],
    ['remote media request', () => interactions(script + '\nfetch("https://example.test/media");')],
];
for (const [name, reject] of mutations) test('rejects ' + name, () => assert.throws(reject, assert.AssertionError));
