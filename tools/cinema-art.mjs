// Original, fictional landscapes for the introduction. Render at 1× for the web.
export function paintCinemaArt({ scene, width, height }) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.scale(width / 1600, height / 800);
    let seed = { night: 7189, coast: 3147, signal: 1061 }[scene];
    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    function vertical(top, bottom, stops) {
        const color = ctx.createLinearGradient(0, top, 0, bottom);
        stops.forEach(([at, value]) => color.addColorStop(at, value));
        return color;
    }
    function polygon(points, fill) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(...points[0]);
        for (const point of points.slice(1)) ctx.lineTo(...point);
        ctx.closePath();
        ctx.fill();
    }
    function disc(x, y, radius, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
    }
    function glow(x, y, radius, color) {
        const paint = ctx.createRadialGradient(x, y, 0, x, y, radius);
        paint.addColorStop(0, color);
        paint.addColorStop(1, 'transparent');
        disc(x, y, radius, paint);
    }
    function ridge(nodes, color, grain = 13, floor = 800) {
        const detail = [nodes[0]];
        for (let i = 1; i < nodes.length; i++) {
            const [startX, startY] = nodes[i - 1];
            const [endX, endY] = nodes[i];
            const steps = Math.ceil((endX - startX) / 12);
            for (let n = 1; n < steps; n++) {
                const part = n / steps;
                detail.push([startX + (endX - startX) * part, startY + (endY - startY) * part + (random() - 0.5) * grain]);
            }
            detail.push(nodes[i]);
        }
        polygon([...detail, [1600, floor], [0, floor]], color);
    }
    function stars(yMax, color, amount) {
        for (let i = 0; i < amount; i++) {
            const x = random() * 1600;
            const y = 16 + random() * yMax;
            ctx.globalAlpha = random() ** 2 * (1 - y / (yMax + 34));
            disc(x, y, 0.35 + random() ** 4 * 1.35, color);
        }
        ctx.globalAlpha = 1;
    }
    function mist(y, thickness, color) {
        ctx.save();
        ctx.translate(800, y);
        ctx.scale(8, 1);
        glow(0, 0, thickness, color);
        ctx.restore();
    }
    function ripples(yStart, center, color, reflection = 82) {
        ctx.lineCap = 'round';
        for (let i = 0; i < 2100; i++) {
            const depth = random() ** 1.5;
            const y = yStart + depth * (800 - yStart);
            const x = i % 4 === 0 ? 1600 * random() : center + (random() - random()) * (reflection + depth * 410);
            const length = 1 + (2 + depth * 62) * random() ** 2;
            ctx.strokeStyle = color;
            ctx.globalAlpha = (1 - depth) ** 2 * random() ** 2 * (i % 4 === 0 ? .21 : .4);
            ctx.lineWidth = .5 + depth * 1.5;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + length, y);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }
    function pine(x, ground, size, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x - size * .012, ground - size * .9, size * .024, size * .92);
        for (let n = 0; n < 12; n++) {
            const y = ground - size + n * size / 13;
            const spread = size * (.045 + n * .017) * (.67 + random() * .47);
            polygon([[x, y], [x + spread, y + size * .23], [x + spread * .27, y + size * .2], [x, y + size * .26], [x - spread * .8, y + size * .21]], color);
        }
    }

    if (scene === 'night') {
        ctx.fillStyle = vertical(0, 587, [[0, '#090e17'], [.41, '#163341'], [.73, '#396365'], [1, '#9caba0']]);
        ctx.fillRect(0, 0, 1600, 800);
        stars(315, '#eff9ea', 380);
        const moon = [1122, 295];
        glow(...moon, 238, '#d9f4bf36');
        glow(...moon, 116, '#e1ffd34b');
        disc(...moon, 72, vertical(223, 367, [[0, '#f0f5d8'], [.62, '#d9e8bf'], [1, '#98b7a1']]));
        ctx.save();
        ctx.beginPath();
        ctx.arc(...moon, 72, 0, Math.PI * 2);
        ctx.clip();
        for (let i = 0; i < 93; i++) {
            const x = moon[0] + (random() - .5) * 145;
            const y = moon[1] + (random() - .5) * 145;
            glow(x, y, 6 + random() * 22, random() > .6 ? '#ffffc322' : '#355f6a18');
        }
        ctx.restore();
        ridge([[0, 489], [480, 456], [643, 389], [717, 349], [753, 370], [801, 358], [862, 389], [901, 361], [954, 392], [1045, 452], [1111, 442], [1187, 410], [1353, 459], [1600, 407]], vertical(348, 540, [[0, '#6a8a83'], [1, '#405d65']]), 16);
        polygon([[676, 417], [717, 350], [752, 374], [800, 359], [855, 390], [790, 380], [761, 396], [728, 378]], '#99a9a04b');
        polygon([[846, 418], [902, 361], [953, 394], [992, 425], [935, 404], [917, 385], [900, 407]], '#acbdb04b');
        mist(482, 125, '#b7c5a32d');
        ridge([[0, 454], [410, 464], [533, 409], [630, 420], [696, 467], [796, 489], [876, 524], [958, 538], [1042, 543], [1106, 522], [1182, 501], [1255, 437], [1308, 385], [1346, 401], [1401, 371], [1487, 430], [1600, 409]], vertical(370, 552, [[0, '#213d46'], [1, '#2f4c53']]), 15);
        mist(541, 61, '#b5c4a74b');
        ctx.fillStyle = vertical(547, 800, [[0, '#648982'], [.12, '#315758'], [.51, '#17313b'], [1, '#0a161c']]);
        ctx.fillRect(0, 548, 1600, 252);
        ripples(553, 1114, '#dbe6b8');
        polygon([[0, 485], [420, 478], [560, 507], [655, 535], [770, 547], [820, 552], [910, 555], [783, 559], [691, 575], [586, 615], [489, 673], [340, 740], [258, 800], [0, 800]], '#0c191f');
        polygon([[1600, 458], [1506, 475], [1446, 510], [1384, 520], [1373, 543], [1310, 566], [1238, 579], [1267, 583], [1453, 590], [1600, 637]], '#0c191f');
        for (let x = 1374; x < 1600; x += 7 + random() * 14) pine(x, 551 - (x - 1374) * .17, 28 + random() ** 2 * 97, '#0c191f');
        for (let x = 375; x < 759; x += 8 + random() * 12) pine(x, 486 + (x - 375) * .17, 21 + random() ** 2 * 69, '#0c191f');
        glow(1391, 549, 24, '#ffc67848');
        ctx.fillStyle = '#ffd69b';
        ctx.fillRect(1389, 548, 6, 3);
        const shade = ctx.createLinearGradient(0, 0, 1110, 0);
        shade.addColorStop(0, '#0c100f');
        shade.addColorStop(.31, '#0c100ff5');
        shade.addColorStop(.59, '#0c100fc3');
        shade.addColorStop(.86, '#0c100f30');
        shade.addColorStop(1, '#0c100f00');
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, 1600, 800);
    } else if (scene === 'coast') {
        ctx.fillStyle = vertical(0, 532, [[0, '#212e43'], [.58, '#8c837e'], [1, '#d9b18c']]);
        ctx.fillRect(0, 0, 1600, 800);
        glow(1150, 395, 249, '#ffd49b72');
        disc(1150, 395, 110, '#eaca9a');
        mist(468, 94, '#eacca88a');
        ridge([[0, 544], [312, 535], [463, 487], [505, 500], [570, 465], [615, 472], [665, 505], [714, 501], [775, 532], [1600, 546]], '#62666b', 14);
        ctx.fillStyle = vertical(545, 800, [[0, '#6b6867'], [.25, '#48575f'], [1, '#1d333e']]);
        ctx.fillRect(0, 545, 1600, 255);
        ripples(550, 1160, '#e4d1ac', 123);
        polygon([[0, 401], [129, 419], [296, 441], [387, 426], [435, 441], [526, 443], [582, 470], [624, 474], [672, 499], [773, 524], [808, 557], [739, 599], [632, 626], [521, 679], [557, 722], [327, 774], [0, 800]], '#192b34');
        polygon([[330, 459], [438, 444], [583, 474], [627, 479], [668, 504], [739, 523], [793, 552], [703, 537], [627, 519], [572, 505], [473, 492]], '#344850');
        polygon([[480, 556], [631, 532], [731, 552], [786, 558], [747, 582], [641, 567]], '#283c45');
        polygon([[1535, 681], [1470, 697], [1380, 747], [1163, 800], [1600, 800], [1600, 642]], '#192b34');
        ctx.fillStyle = '#232f34';
        ctx.fillRect(507, 385, 19, 65);
        ctx.fillRect(510, 371, 13, 14);
        polygon([[504, 371], [516, 363], [529, 371]], '#283236');
        ctx.fillStyle = '#f5d9ab';
        ctx.fillRect(512, 375, 9, 5);
        glow(516, 376, 28, '#ffce7d48');
    } else if (scene === 'signal') {
        ctx.fillStyle = vertical(0, 660, [[0, '#15162a'], [.45, '#3d3b5f'], [.85, '#786e86'], [1, '#a8959e']]);
        ctx.fillRect(0, 0, 1600, 800);
        stars(340, '#f7deec', 270);
        disc(1130, 168, 48, '#efcccf');
        ridge([[0, 469], [202, 443], [355, 483], [470, 450], [644, 492], [709, 485], [880, 523], [1087, 457], [1176, 445], [1372, 516], [1600, 489]], '#514e71', 9);
        mist(513, 145, '#dac0c132');
        ridge([[0, 566], [348, 543], [515, 576], [687, 548], [837, 582], [1038, 553], [1206, 560], [1388, 533], [1600, 550]], '#37354f', 10);
        ridge([[0, 669], [338, 626], [505, 654], [789, 612], [1035, 644], [1153, 639], [1376, 612], [1600, 640]], '#242137', 10);
        ctx.fillStyle = '#171926';
        ctx.fillRect(941, 329, 5, 326);
        polygon([[910, 650], [943, 343], [976, 650], [969, 650], [943, 403], [917, 650]], '#191b29');
        ctx.strokeStyle = '#222436';
        ctx.lineWidth = 3;
        for (let y = 480; y < 645; y += 25) {
            ctx.beginPath();
            ctx.moveTo(943 - (y - 370) * .084, y);
            ctx.lineTo(943 + (y - 350) * .084, y + 20);
            ctx.stroke();
        }
        glow(944, 329, 36, '#ffc08d77');
        disc(944, 329, 3.4, '#ffd5a4');
    }

    // Dither the stills lightly to blend flat colour fields without a remote texture.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height);
    for (let i = 0; i < pixels.data.length; i += 4) {
        const light = (random() + random() - 1) * 8;
        pixels.data[i] += light;
        pixels.data[i + 1] += light;
        pixels.data[i + 2] += light;
    }
    ctx.putImageData(pixels, 0, 0);
    return canvas.toDataURL('image/webp', 0.88).split(',')[1];
}
