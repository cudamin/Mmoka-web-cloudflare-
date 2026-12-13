import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TextDecoder } from 'node:util';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const deployed = readFileSync(join(root, 'dist/index.html'), 'utf8');
const css = readFileSync(join(root, 'introduction.css'), 'utf8');
const attrsOf = value => Object.fromEntries([...value.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, key, quoted, single]) => [key, quoted ?? single]));
const tagsOf = markup => [...markup.matchAll(/<([a-z][\w-]*)\b([^>]*)>/gi)].map(([, tag, attrs]) => ({ tag: tag.toLowerCase(), attrs: attrsOf(attrs) }));

function structuredOf(markup) {
    const blocks = [...markup.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
    assert.equal(blocks.length, 1, 'One structured application record');
    return JSON.parse(blocks[0][1]);
}

function timeless(markup) {
    assert.doesNotMatch(markup, /\bv?\d+\.\d+\.(?:\d+|x|\*)\b/i, 'No release version in introduction copy');
    assert.doesNotMatch(markup, /候选版|尚未提交|发布暂缓|发布进度|线上仍为|softwareVersion|softwareBuildNumber|releaseNotes/, 'No transient release state');
}

function metadata(markup) {
    timeless(markup);
    const meta = new Map();
    for (const { tag, attrs } of tagsOf(markup)) if (tag === 'meta' && (attrs.name || attrs.property)) {
        const key = attrs.name ?? attrs.property;
        assert.ok(!meta.has(key), 'No duplicate metadata: ' + key);
        meta.set(key, attrs.content);
    }
    const description = meta.get('description');
    assert.ok(description.length >= 50 && description.length <= 150, 'Useful concise description');
    assert.match(description, /Momoka.*Windows.*媒体客户端/);
    for (const provider of ['Emby', 'Jellyfin', '飞牛影视']) assert.ok(description.includes(provider), 'Supported provider in description');
    assert.equal(meta.get('og:title'), meta.get('twitter:title'));
    assert.ok(meta.get('og:title').includes('Momoka'));
    assert.equal(meta.get('og:description'), meta.get('twitter:description'));
    assert.match(meta.get('og:description'), /Windows.*媒体客户端/);
    assert.equal(meta.get('og:type'), 'website');
    assert.equal(meta.get('og:locale'), 'zh_CN');
    assert.equal(meta.get('twitter:card'), 'summary_large_image');
    assert.equal(meta.get('og:url'), 'https://yuanshenqidon.dpdns.org/');
    const canonical = tagsOf(markup).find(({ tag, attrs }) => tag === 'link' && attrs.rel === 'canonical');
    assert.equal(canonical?.attrs.href, meta.get('og:url'));
    for (const key of ['og:image', 'twitter:image']) assert.equal(meta.get(key), 'https://yuanshenqidon.dpdns.org/assets/introduction-social.png');
    const schema = structuredOf(markup);
    assert.equal(schema['@context'], 'https://schema.org');
    assert.equal(schema['@type'], 'SoftwareApplication');
    assert.equal(schema.name, 'Momoka');
    assert.equal(schema.applicationCategory, 'MultimediaApplication');
    assert.equal(schema.description, description);
    assert.equal(schema.operatingSystem, 'Windows 10 1809 及以上，仅 x64');
    assert.equal(schema.url, 'https://github.com/cudamin/Momoka');
    assert.equal(schema.downloadUrl, 'https://github.com/cudamin/Momoka/releases');
    assert.ok(Array.isArray(schema.featureList) && schema.featureList.length >= 4);
    for (const key of ['offers', 'aggregateRating', 'review', 'datePublished', 'softwareVersion', 'softwareBuildNumber', 'releaseNotes', 'screenshot']) assert.ok(!(key in schema), 'No unsupported structured promise: ' + key);
    assert.equal(meta.get('og:image:width'), '1200');
    assert.equal(meta.get('og:image:height'), '630');
    assert.ok(meta.get('og:image:alt')?.includes('Momoka'));
}

function illustrationAssets(markup, stylesheet, assetRoot) {
    assert.doesNotMatch(markup, /<(?:video|audio|iframe)\b/i, 'Introduction contains no media players or embedded services');
    const tags = tagsOf(markup);
    const art = ['assets/cinema-lake.webp', 'assets/cinema-coast.webp', 'assets/cinema-signal.webp'];
    const allowed = new Set(['assets/app-icon.png', ...art, 'introduction.css', 'introduction.js']);
    const hero = tags.filter(({tag, attrs}) => tag === 'img' && attrs.class?.split(' ').includes('hero-image'));
    assert.deepEqual(hero.map(({attrs}) => attrs.src), art);
    assert.deepEqual(hero.map(({attrs}) => attrs.class.split(' ').includes('is-active')), [true, false, false]);
    assert.equal(new Set(hero.map(({attrs}) => attrs['data-title']).filter(Boolean)).size, 3);
    for (const { tag, attrs } of tags) {
        if (tag === 'img') {
            assert.ok(attrs.src === 'assets/app-icon.png' || art.includes(attrs.src), 'Only the brand icon and original artwork are used');
            assert.ok(Object.hasOwn(attrs, 'alt'), 'Images have alt text, including decorative empty alt');
            assert.ok(!attrs.srcset, 'No hidden photographic variants');
        }
        if (tag === 'image') assert.fail('SVG must use original vector shapes, not embedded screenshots');
        const resource = attrs.src ?? (['link', 'use'].includes(tag) ? attrs.href : undefined);
        if (resource && !resource.startsWith('#') && attrs.rel !== 'canonical') {
            assert.ok(allowed.has(resource), 'Unexpected page resource: ' + resource);
            if (resource.startsWith('assets/cinema-')) {
                if (attrs.class?.split(' ').includes('hero-image')) {
                    assert.equal(attrs.fetchpriority, resource === art[0] ? 'high' : 'low');
                    assert.equal(attrs.loading, undefined);
                } else {
                    assert.equal(attrs.loading, 'lazy');
                    assert.equal(attrs.fetchpriority, undefined);
                }
                assert.ok(statSync(join(assetRoot, resource)).size < 350_000, 'Artwork is optimized for the website');
            }
        }
        if (['preconnect', 'dns-prefetch'].includes(attrs.rel)) assert.fail('No remote resource preloading');
    }
    assert.ok(tags.some(({ tag, attrs }) => tag === 'script' && attrs.src === 'introduction.js'));
    assert.ok(tags.some(({ tag, attrs }) => tag === 'link' && attrs.href === 'introduction.css'));
    assert.doesNotMatch(stylesheet, /@import\b|@font-face\b|https?:\/\//i, 'Styles use system fonts and original artwork');
    for (const [, value] of stylesheet.matchAll(/url\(\s*['"]?([^)'"\s]+)['"]?\s*\)/gi)) assert.ok(value.startsWith('#'), 'No screenshot or remote asset in CSS');
}

function references(markup, assetRoot) {
    const tags = tagsOf(markup);
    const ids = tags.map(({ attrs }) => attrs.id).filter(Boolean);
    assert.equal(ids.length, new Set(ids).size, 'Unique identifiers');
    const known = new Set(ids);
    for (const { tag, attrs } of tags) {
        if (attrs.href?.startsWith('#')) assert.ok(known.has(decodeURIComponent(attrs.href.slice(1))), 'Valid internal link: ' + attrs.href);
        else if (attrs.href?.startsWith('http')) assert.equal(new URL(attrs.href).protocol, 'https:');
        for (const name of ['aria-labelledby', 'aria-controls', 'aria-describedby']) for (const id of (attrs[name] ?? '').split(/\s+/).filter(Boolean)) assert.ok(known.has(id), 'Valid accessible relation: ' + id);
        if (['nav'].includes(tag) || ['img', 'tablist'].includes(attrs.role)) assert.ok(attrs['aria-label'] || attrs['aria-labelledby'], 'Named navigation or visual group');
        if (attrs.target === '_blank') for (const token of ['noopener', 'noreferrer']) assert.ok((attrs.rel ?? '').split(/\s+/).includes(token), 'Safe external link');
        const asset = attrs.src ?? (tag === 'link' && attrs.rel !== 'canonical' ? attrs.href : undefined);
        if (asset && !asset.startsWith('#') && !/^[a-z][a-z\d+.-]*:/i.test(asset)) {
            const target = resolve(assetRoot, asset);
            const suffix = relative(assetRoot, target);
            assert.ok(!suffix.startsWith('..') && !isAbsolute(suffix), 'Asset stays inside site');
            assert.ok(statSync(target).isFile(), 'Asset exists: ' + asset);
        }
    }
}

test('source and deployment copies are byte-identical', () => {
    const files = ['index.html', 'introduction.css', 'introduction.js', 'styles.css', 'main.js',
        'emby-windows-client.html', 'jellyfin-subtitles.html', 'momoka-vs-jellyfin-media-player.html',
        'assets/app-icon.png', 'assets/introduction-social.png', 'assets/cinema-lake.webp', 'assets/cinema-coast.webp', 'assets/cinema-signal.webp'];
    for (const file of files) assert.deepEqual(readFileSync(join(root, file)), readFileSync(join(root, 'dist', file)), file);
});
test('maintenance instructions cover the deployed guides, artwork and browser workflows', () => {
    const readme = readFileSync(join(root, 'README.md'), 'utf8');
    const copy = readme.match(/^cp .*\bdist\/$/m)?.[0] ?? '';
    for (const [, guide] of html.matchAll(/href="([\w-]+\.html)"/g)) assert.ok(copy.split(' ').includes(guide), guide);
    for (const [, image] of html.matchAll(/src="assets\/(cinema-[\w-]+\.webp)"/g)) assert.ok(readme.includes(image), image);
    for (const tool of ['check_introduction', 'generate_introduction_social']) {
        const path = `tools/${tool}.mjs`;
        assert.ok(statSync(join(root, path)).isFile());
        assert.ok(readme.includes(`node ${path} --playwright-module`));
    }
    assert.ok(readme.includes('1200×630') && readme.includes('introduction-social.png'));
});
test('new introduction text uses valid UTF-8, LF and no BOM', () => {
    for (const file of ['index.html', 'introduction.css', 'introduction.js', 'dist/index.html', 'dist/introduction.css', 'dist/introduction.js',
        'styles.css', 'dist/styles.css', 'README.md', 'PROGRESS.md', 'tools/cinema-art.mjs', 'tools/generate_introduction_social.mjs',
        'tools/check_introduction.mjs', 'tests/site-copy.test.mjs', 'tests/feature-copy.test.mjs', 'tests/recent-updates.test.mjs']) {
        const bytes = readFileSync(join(root, file));
        new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        assert.ok(!bytes.includes(13), 'LF text: ' + file);
        assert.ok(!(bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191), 'No BOM: ' + file);
        assert.equal(bytes.at(-1), 10, 'Final newline: ' + file);
    }
});
for (const [label, markup, directory] of [['source', html, root], ['dist', deployed, join(root, 'dist')]]) {
    test(label + ': accurate, timeless metadata and structured data', () => metadata(markup));
    test(label + ': introduction uses original, disclosed local illustrations', () => illustrationAssets(markup, css, directory));
    test(label + ': links, labels and local resources resolve', () => references(markup, directory));
}

const mutations = [
    ['release number', () => timeless(html.replace('<title>', '<title>v1.2.3 '))],
    ['release schema', () => metadata(html.replace('"name": "Momoka",', '"name": "Momoka", "softwareVersion": "next",'))],
    ['invented rating', () => metadata(html.replace('"name": "Momoka",', '"name": "Momoka", "aggregateRating": {"ratingValue": 5},'))],
    ['social description drift', () => metadata(html.replace('name="twitter:description" content="', 'name="twitter:description" content="错误描述'))],
    ['real screenshot', () => illustrationAssets(html.replace('src="assets/cinema-lake.webp"', 'src="assets/readme/home.jpg"'), css, root)],
    ['two initial hero pictures', () => illustrationAssets(html.replace('class="hero-image"', 'class="hero-image is-active"'), css, root)],
    ['inverted hero loading priority', () => illustrationAssets(html.replace('fetchpriority="high"', 'fetchpriority="low"'), css, root)],
    ['remote font', () => illustrationAssets(html, css + '\n@import url(https://fonts.example.test/font.css);', root)],
    ['broken accessible label', () => references(html.replace('aria-controls="site-nav"', 'aria-controls="missing-navigation"'), root)],
];
for (const [name, reject] of mutations) test('rejects ' + name, () => assert.throws(reject, assert.AssertionError));
