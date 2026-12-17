'use strict';
function cat(a, b, c, d, t) {
    return .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
}
function build(T) {
    const c = T.c, raw = [];
    c.forEach((b, i) => {
        const a = c[(i + c.length - 1) % c.length], e = c[(i + 1) % c.length], d = c[(i + 2) % c.length];
        for (let j = 0; j < 48; j++) {
            const t = j / 48;
            raw.push({ x: cat(a[0], b[0], e[0], d[0], t), y: cat(a[1], b[1], e[1], d[1], t) });
        }
    });
    const cum = [0];
    raw.forEach((a, i) => {
        const b = raw[(i + 1) % raw.length];
        cum.push(cum[i] + Math.hypot(b.x - a.x, b.y - a.y));
    });
    const L = cum[cum.length - 1], n = Math.ceil(L / 8), p = [];
    for (let i = 0, j = 0; i < n; i++) {
        const d = i * L / n;
        while (cum[j + 1] < d)
            j++;
        const a = raw[j], b = raw[(j + 1) % raw.length], t = (d - cum[j]) / (cum[j + 1] - cum[j]);
        p.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    T.pts = p;
    T.N = n;
    T.cp = [n >> 2, n >> 1, Math.floor(3 * n / 4), 0];
    T.nm = p.map((q, i) => {
        const a = p[(i + n - 1) % n], b = p[(i + 1) % n], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
        return { x: -dy / l, y: dx / l };
    });
    // Racing line: relaksasi jalur terpendek dalam batas lebar jalan (margin 9px untuk pemain manusia)
    const lim = T.road / 2 - cR - 9, o = new Array(n).fill(0), Q = i => {
        i = (i + n) % n;
        return { x: p[i].x + T.nm[i].x * o[i], y: p[i].y + T.nm[i].y * o[i] };
    };
    for (let it = 0; it < 500; it++) {
        const nw = o.map((v, i) => {
            const a = Q(i - 1), b = Q(i + 1), t = ((a.x + b.x) / 2 - p[i].x) * T.nm[i].x + ((a.y + b.y) / 2 - p[i].y) * T.nm[i].y;
            return cl(v + .5 * (t - v), -lim, lim);
        });
        nw.forEach((v, i) => o[i] = v);
    }
    T.q = p.map((_, i) => Q(i));
    const k = [], sg = [];
    T.q.forEach((_, i) => {
        const a = Q(i - 1), b = Q(i), c2 = Q(i + 1), ax = b.x - a.x, ay = b.y - a.y, bx = c2.x - b.x, by = c2.y - b.y, cr = ax * by - ay * bx;
        k.push(2 * Math.abs(cr) / (Math.hypot(ax, ay) * Math.hypot(bx, by) * Math.hypot(c2.x - a.x, c2.y - a.y) || 1));
        sg.push(Math.sign(cr));
    });
    T.k = k.map((_, i) => {
        let s = 0;
        for (let d = -2; d <= 2; d++)
            s += k[(i + d + n) % n];
        return s / 5;
    });
    T.sg = sg.map((_, i) => {
        let s = 0;
        for (let d = -4; d <= 4; d++)
            s += sg[(i + d + n) % n];
        return Math.sign(s);
    });
}
function prof(T, C) {
    const n = T.N, v = T.k.map(k => Math.min(C.vm * .97, .72 * C.tn / Math.max(k, 1e-4)));
    for (let r = 0; r < 2; r++) {
        for (let i = 0; i < 2 * n; i++) {
            const a = i % n, b = (a + 1) % n;
            v[b] = Math.min(v[b], Math.sqrt(v[a] * v[a] + 2 * (C.acc - 40) * 8));
        }
        for (let i = 2 * n; i > 0; i--) {
            const a = i % n, b = (a + n - 1) % n;
            v[b] = Math.min(v[b], Math.sqrt(v[a] * v[a] + 2 * 200 * 8));
        }
    }
    T.v = v;
    T.cn = [];
    for (let i = 0; i < n; i++) {
        if (v[i] >= C.vm * .85)
            continue;
        let m = true;
        for (let d = -10; d <= 10; d++) {
            const w = v[(i + d + n) % n];
            if (w < v[i] || (d < 0 && w === v[i]))
                m = false;
        }
        if (m)
            T.cn.push({ i, v: v[i], s: T.sg[i] });
    }
    if (!T.cn.length) {
        const peaks = [];
        for (let i = 0; i < n; i++) {
            if (T.k[i] < .001 || !T.sg[i])
                continue;
            let peak = true;
            for (let d = -8; d <= 8; d++) {
                const k = T.k[(i + d + n) % n];
                if (k > T.k[i] || (d < 0 && k === T.k[i]))
                    peak = false;
            }
            if (peak)
                peaks.push(i);
        }
        const chosen = [];
        for (const i of peaks.sort((a, b) => T.k[b] - T.k[a])) {
            if (chosen.every(j => Math.min(Math.abs(i - j), n - Math.abs(i - j)) >= n / 8))
                chosen.push(i);
            if (chosen.length >= 4)
                break;
        }
        T.cn = chosen.sort((a, b) => a - b).map(i => ({ i, v: v[i], s: T.sg[i] }));
    }
}
