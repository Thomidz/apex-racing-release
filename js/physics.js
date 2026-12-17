'use strict';
function near(x, y) {
    const p = T.pts, N = T.N;
    let m = 1e18, idx = 0, lat = 0;
    for (let i = 0; i < N; i++) {
        const a = p[i], b = p[(i + 1) % N], dx = b.x - a.x, dy = b.y - a.y, t = cl(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy), 0, 1), ex = x - a.x - t * dx, ey = y - a.y - t * dy, d = ex * ex + ey * ey;
        if (d < m) {
            m = d;
            idx = i;
            lat = ex * T.nm[i].x + ey * T.nm[i].y;
        }
    }
    return { d: Math.sqrt(m), i: idx, lat };
}
function phys(c, inp, dt) {
    const off = near(c.x, c.y).d > T.road / 2 - cR;
    c.v += ((inp.t ? C.acc : 0) - (inp.b ? 255 : 0) - (inp.t ? 15 : 55)) * dt;
    c.v = Math.max(0, Math.min(off ? 90 : C.vm, c.v));
    c.steer = (c.steer || 0) + (inp.s - (c.steer || 0)) * (1 - Math.exp(-dt / (inp.s ? .075 : .045)));
    c.a += c.steer * C.tn * Math.min(1, c.v / 65) * dt;
    c.x = cl(c.x + Math.cos(c.a) * c.v * dt, 16, W - 16);
    c.y = cl(c.y + Math.sin(c.a) * c.v * dt, 16, H - 16);
    return near(c.x, c.y);
}
function prog(e, n, off) {
    const N = T.N, adv = (n.i - e.pi + N) % N, tg = (T.cp[e.cp] - e.pi + N) % N;
    let f = false;
    if (!off && adv > 0 && adv <= 5 && tg > 0 && tg <= adv) {
        e.cp++;
        if (e.cp === 4)
            f = true;
    }
    e.pi = n.i;
    return f;
}
