'use strict';
function gate(g, i, fin, done = false, highlight = false) {
    const p = T.pts[i], q = T.pts[(i + 1) % T.N], a = Math.atan2(q.y - p.y, q.x - p.x);
    g.save();
    g.translate(p.x, p.y);
    g.rotate(a);
    const h = T.road / 2;
    if (fin) {
        for (let r = 0; r < 8; r++)
            for (let j = 0; j < 2; j++) {
                g.fillStyle = (r + j) % 2 ? '#17232b' : '#ecf2ef';
                g.fillRect(-8 + j * 8, -h + r * (h / 4), 8, h / 4);
            }
        g.fillStyle = '#fff';
        g.font = 'bold 15px system-ui';
        g.fillText('START / FINISH', -45, -h - 13);
    }
    else {
        g.fillStyle = done ? '#79e6a1' : highlight ? '#ffffff' : '#a9becb';
        g.fillRect(-3, -h, 6, 13);
        g.fillRect(-3, h - 13, 6, 13);
        g.setLineDash([5, 8]);
        g.strokeStyle = done ? '#79e6a1aa' : highlight ? '#dce8f0aa' : '#91a3af55';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, -h + 12);
        g.lineTo(0, h - 12);
        g.stroke();
        g.setLineDash([]);
        g.font = 'bold 15px system-ui';
        g.fillText((done ? '✓ ' : '') + 'CP ' + (T.cp.indexOf(i) + 1), -16, -h - 10);
    }
    g.restore();
}
const mk = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c;
};
function bake() {
    bg0 = mk();
    bg1 = mk();
    [[bg0, 0], [bg1, 1]].forEach(([c, l]) => {
        const g = c.getContext('2d');
        const turf = g.createLinearGradient(0, 0, W, H);
        turf.addColorStop(0, '#B8AA91');
        turf.addColorStop(1, '#93836D');
        g.fillStyle = turf;
        g.fillRect(0, 0, W, H);
        let seed = 42;

        function random() {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            return seed / 4294967296;
        }

        for (let i = 0; i < 35000; i++) {
            const x = random() * W;
            const y = random() * H;
            const size = 0.5 + random() * 2;

            g.fillStyle = random() > 0.5
                ? '#ffffff18'
                : '#00000020';

            g.fillRect(x, y, size, size);
        }
        function path() {
            g.beginPath();
            T.pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
            g.closePath();
        }
        g.lineJoin = g.lineCap = 'round';
        for (const [w, col] of [[T.road + 26, '#07191480'], [T.road + 15, '#71827b'], [T.road + 8, '#d8ddd8'], [T.road, '#303941']]) {
            path();
            g.lineWidth = w;
            g.strokeStyle = col;
            g.stroke();
        }
        // Kerbs are decorative, only at bends, and identical across conditions.
        for (let i = 0; i < T.N; i++) {
            if (T.k[i] < .0025)
                continue;
            const p = T.pts[i], q = T.pts[(i + 1) % T.N], side = T.sg[i] || 1, dist = side * (T.road / 2 + 3), n = T.nm[i], nn = T.nm[(i + 1) % T.N];
            g.strokeStyle = Math.floor(i / 2) % 2 ? '#e5e8e4' : '#d64d53';
            g.lineWidth = 6;
            g.beginPath();
            g.moveTo(p.x + n.x * dist, p.y + n.y * dist);
            g.lineTo(q.x + nn.x * dist, q.y + nn.y * dist);
            g.stroke();
        }
        if (l) {
            const lo = Math.min(...T.v), hi = Math.max(...T.v);
            path();
            g.lineWidth = 1;
            g.strokeStyle = '#ffffff08';
            g.stroke();
            g.lineWidth = 5;
            T.q.forEach((a, i) => {
                const b = T.q[(i + 1) % T.N];
                g.strokeStyle = 'hsl(' + (cl((T.v[i] / STANDARD_CAR.vm - .35) / .55, 0, 1) * 120 | 0) + ',90%,55%)';
                g.beginPath();
                g.moveTo(a.x, a.y);
                g.lineTo(b.x, b.y);
                g.stroke();
            });
        }
        g.textAlign = 'center';
        g.fillStyle = '#c4d8d326';
        g.font = '900 36px system-ui';
        g.fillText('APEX // RACING', W / 2, H / 2 - 10);
        g.font = '600 14px system-ui';
        g.fillText((TRACK_NAMES[$('track').value].toUpperCase() + ' CIRCUIT'), W / 2, H / 2 + 17);
        g.textAlign = 'start';
        gate(g, 0, 1);
    });
}
const carSprite = new Image();
carSprite.src = 'assets/cars/porsche.png';
function drawCar(e, col) {
    if (carSprite.complete && carSprite.naturalWidth) {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.a + Math.PI);
        ctx.shadowColor = '#000';
        ctx.shadowBlur = 5;
        ctx.drawImage(carSprite, -19, -10, 38, 20);
        ctx.shadowBlur = 0;
        ctx.restore();
        return;
    }
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.a);
    ctx.fillStyle = '#0007';
    ctx.beginPath();
    ctx.ellipse(-1, 4, 20, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#101820';
    [[-11, -11], [7, -11], [-11, 6], [7, 6]].forEach(([x, y]) => ctx.fillRect(x, y, 8, 5));
    ctx.fillStyle = col;
    ctx.strokeStyle = '#07121a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-16, -8, 32, 16, 4);
    ctx.stroke();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#173343';
    ctx.fillRect(1, -5, 7, 10);
    ctx.fillStyle = '#f3f9ff';
    ctx.fillRect(11, -5, 3, 3);
    ctx.fillRect(11, 2, 3, 3);
    ctx.fillStyle = '#ff5757';
    ctx.fillRect(-15, -5, 2, 3);
    ctx.fillRect(-15, 2, 2, 3);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.lineTo(17, -4);
    ctx.lineTo(17, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}
function draw() {
    const m = active ? run.mode : $('mode').value;
    ctx.drawImage(MODES[m][0] ? bg1 : bg0, 0, 0);
    T.cp.slice(0, 3).forEach((i, j) => gate(ctx, i, false, j < car.cp, j === car.cp));
    drawCar(car, $('col').value);
}
function stats() {
    $('time').textContent = el.toFixed(2);
    $('speed').textContent = Math.round(car.v);
    $('check').textContent = Math.min(car.cp, 3) + '/3';
    $('off').textContent = off;
    $('checkpointHint').textContent = car.cp >= 3 ? '→ Lintasi garis FINISH' : '→ CP ' + (car.cp + 1);
    $('check').style.color = car.cp >= 3 ? 'var(--ac)' : '';
}
function init() {
    T = TR[$('track').value];
    if (!T.pts)
        build(T);
    C = STANDARD_CAR;
    prof(T, C);
    bake();
    const p = T.pts[0], a0 = Math.atan2(T.pts[1].y - p.y, T.pts[1].x - p.x);
    car = {
        x: p.x, y: p.y, a: a0, v: 0, cp: 0, pi: 0, steer: 0
    };
    el = off = offT = 0;
    wasOff = false;
    keys.clear();
    ann.clear();
    lastEdgePulse = -Infinity;
    stats();
    draw();
}
const down = (...c) => c.some(x => keys.has(x));
