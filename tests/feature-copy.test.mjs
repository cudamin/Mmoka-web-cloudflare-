import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const deployed = readFileSync(join(root, 'dist/index.html'), 'utf8');
const textOf = markup => markup.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
function faqOf(markup, id) {
    const expression = new RegExp('<details\\b[^>]*\\bid="' + id + '"[^>]*>([\\s\\S]*?)<\\/details>');
    const block = markup.match(expression);
    assert.ok(block, 'Required FAQ: ' + id);
    return textOf(block[1]);
}

function clients(markup) {
    const text = textOf(markup);
    assert.match(text, /Windows 10 1809\s*及以上\s*[·，,]?\s*x64/);
    const resources = faqOf(markup, 'faq-resources');
    assert.match(resources, /媒体客户端/);
    assert.match(resources, /不提供影视资源或服务器账号/);
    assert.match(resources, /有权访问.*媒体服务器/);
    assert.doesNotMatch(resources, /添加本地视频|本地库/);
    assert.match(resources, /不提供网页播放/);
    const servers = faqOf(markup, 'faq-servers');
    for (const provider of ['Emby', 'Jellyfin', '飞牛影视']) assert.ok(servers.includes(provider), provider);
    assert.match(servers, /Plex.*实验性.*尚未.*真实服务器验证/);
    assert.match(servers, /取决于服务端、版本与账号权限/);
    assert.doesNotMatch(text, /Plex.{0,16}(?:全面兼容|已通过实服验证|全部功能均已验证)/i);
}

function dependencies(markup) {
    const copy = faqOf(markup, 'faq-moviepilot');
    assert.match(copy, /需要另行部署并配置 MoviePilot/);
    assert.match(copy, /提供搜索资源.*管理订阅.*确认下载.*查看整理任务和历史/);
    assert.match(copy, /实际操作由服务器端执行/);
    assert.doesNotMatch(textOf(markup), /本机整理|本地媒体库|识别本地影视|本地目录|TMDB API/);
    assert.doesNotMatch(textOf(markup), /(?:内置|免部署|无需部署).{0,12}MoviePilot|MoviePilot.{0,12}(?:无需配置|自动提供服务)/i);
}

function privacy(markup) {
    const copy = faqOf(markup, 'faq-privacy');
    assert.match(copy, /不含广告、遥测或使用统计/);
    assert.match(copy, /媒体服务器.*接收播放与进度请求/);
    assert.match(copy, /字幕翻译.*联系相应服务/);
    assert.match(copy, /字幕翻译默认关闭/);
    assert.match(copy, /自备密钥/);
    assert.match(copy, /外发字幕.*产生费用/);
    assert.doesNotMatch(textOf(markup), /完全离线|从不联网|绝不外发|所有数据(?:绝不|不会)离开设备|无需密钥|永不收费/);
}

function license(markup) {
    const copy = faqOf(markup, 'faq-opensource');
    assert.match(copy, /自身代码采用 GPL-3\.0-or-later/);
    assert.match(copy, /有限的微软组件链接许可/);
    assert.match(copy, /第三方组件保留各自许可/);
    assert.doesNotMatch(copy, /MIT 许可|无任何限制|所有组件.*GPL/);
}

function downloads(markup) {
    const links = [...markup.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/gi)].map(([, href]) => href.replaceAll('&amp;', '&'));
    const store = links.filter(href => href.startsWith('https://apps.microsoft.com/'));
    for (const area of ['hero-actions', 'download-actions']) {
        const block = markup.match(new RegExp('<div class="' + area + '">([\\s\\S]*?)</div>'))?.[1];
        assert.ok(block?.includes('https://apps.microsoft.com/detail/9NQJL7K0H8X0'), area + ': Store');
        assert.ok(block?.includes('href="https://github.com/cudamin/Momoka/releases"'), area + ': Releases');
    }
    for (const href of store) assert.equal(new URL(href).pathname.toLowerCase(), '/detail/9nqjl7k0h8x0');
    assert.ok(links.includes('https://github.com/cudamin/Momoka/releases'), 'Stable Releases destination');
    assert.doesNotMatch(markup, /releases\/(?:download|tag)\//);
    assert.match(textOf(markup), /GitHub.*未签名.*SmartScreen/);
}

for (const [name, markup] of [['source', html], ['dist', deployed]]) {
    test(name + ': client role, Windows requirements and server limits', () => clients(markup));
    test(name + ': deployment and local-identification dependencies', () => dependencies(markup));
    test(name + ': privacy and optional translation disclosure', () => privacy(markup));
    test(name + ': application and bundled-component license boundary', () => license(markup));
    test(name + ': official timeless download destinations', () => downloads(markup));
}

const mutations = [
    ['content bundled with client', '不提供影视资源或服务器账号', '提供影视资源与免费服务器账号', clients],
    ['Plex proven on real servers', '尚未完成真实服务器验证', '已通过实服验证', clients],
    ['all servers identical', '具体功能取决于服务端、版本与账号权限', '所有服务器拥有完全相同的功能', clients],
    ['MoviePilot without deployment', '需要另行部署并配置 MoviePilot', '无需部署 MoviePilot', dependencies],
    ['translation enabled by default', '字幕翻译默认关闭', '字幕翻译默认开启', privacy],
    ['translation keeps text local', '可能外发字幕并产生费用', '所有数据不会离开设备', privacy],
    ['translation without own key', '启用需自备密钥', '启用无需密钥', privacy],
    ['overbroad license', '自身代码采用 GPL-3.0-or-later', '所有组件采用 MIT 许可', license],
    ['wrong Store product', '9NQJL7K0H8X0', 'INVALID_PRODUCT', downloads],
    ['missing hero downloads', 'class="hero-actions"', 'class="other-actions"', downloads],
];
for (const [name, before, after, validate] of mutations) test('rejects ' + name, () => {
    assert.ok(html.includes(before), 'Mutation anchor must be present: ' + before);
    assert.throws(() => validate(html.replaceAll(before, after)), assert.AssertionError);
});
