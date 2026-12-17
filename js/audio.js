'use strict';
// Retain the browser's Indonesian voice when available. Embedded offline audio
// is a fallback, including for browsers without an Indonesian TTS voice.
const CUE_CLIPS = {
    "Kanan tajam": "assets/audio/kanan-tajam.mp3", "Kanan tajam, rem": "assets/audio/kanan-tajam-rem.mp3", "Kanan sedang": "assets/audio/kanan-sedang.mp3", "Kanan sedang, rem": "assets/audio/kanan-sedang-rem.mp3", "Kanan landai": "assets/audio/kanan-landai.mp3", "Kanan landai, rem": "assets/audio/kanan-landai-rem.mp3", "Kiri tajam": "assets/audio/kiri-tajam.mp3", "Kiri tajam, rem": "assets/audio/kiri-tajam-rem.mp3", "Kiri sedang": "assets/audio/kiri-sedang.mp3", "Kiri sedang, rem": "assets/audio/kiri-sedang-rem.mp3", "Kiri landai": "assets/audio/kiri-landai.mp3", "Kiri landai, rem": "assets/audio/kiri-landai-rem.mp3"
};
let cueToken = 0, cueBusy = false, cueUtterance = null, cueSource = null, cueTimer = null;
const cueBuffers = new Map();
function audioContext() {
    if (!AC) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context)
            return null;
        AC = new Context();
    }
    return AC;
}
function warmCues() {
    const ac = audioContext();
    if (!ac)
        return;
    for (const [text, url] of Object.entries(CUE_CLIPS)) {
        if (cueBuffers.has(text))
            continue;
        cueBuffers.set(text, fetch(url).then(response => {
            if (!response.ok)
                throw new Error("Audio HTTP " + response.status);
            return response.arrayBuffer();
        }).then(bytes => ac.decodeAudioData(bytes)).catch(error => {
            console.warn("Cue unavailable:", text, error);
            return null;
        }));
    }
}
function stopCues() {
    ++cueToken;
    cueBusy = false;
    clearTimeout(cueTimer);
    cueTimer = null;
    cueUtterance = null;
    try {
        window.speechSynthesis?.cancel();
    }
    catch (e) {
    }
    if (cueSource) {
        try {
            cueSource.stop();
        }
        catch (e) {
        }
        cueSource = null;
    }
}
function say(text) {
    if (!active || !run.au || cueBusy)
        return false;
    const token = ++cueToken;
    cueBusy = true;
    const valid = () => token === cueToken && active && run.au;
    const done = () => {
        if (token !== cueToken)
            return;
        clearTimeout(cueTimer);
        cueTimer = null;
        cueBusy = false;
        cueUtterance = null;
        cueSource = null;
    };
    function tts() {
        if (!valid())
            return;
        try {
            const synth = window.speechSynthesis, voice = synth?.getVoices().find(v => /^id(?:[-_]|$)/i.test(v.lang));
            if (!synth || !window.SpeechSynthesisUtterance) {
                done();
                return;
            }
            const u = new SpeechSynthesisUtterance(text);
            cueUtterance = u;
            u.lang = 'id-ID';
            if (voice)
                u.voice = voice;
            u.rate = 1.25;
            u.volume = volume("assistant");
            u.onend = done;
            u.onerror = done;
            cueTimer = setTimeout(() => {
                if (valid()) {
                    synth.cancel();
                    done();
                }
            }, 3000);
            synth.speak(u);
        }
        catch (e) {
            done();
        }
    }
    (async () => {
        try {
            warmCues();
            const ac = audioContext(), buf = await cueBuffers.get(text);
            if (!valid())
                return;
            if (!ac || !buf) {
                tts();
                return;
            }
            await ac.resume();
            if (!valid())
                return;
            const source = ac.createBufferSource(), gain = ac.createGain();
            source.buffer = buf;
            source.playbackRate.value = 1.08;
            gain.gain.value = .95 * volume("assistant");
            source.connect(gain).connect(ac.destination);
            cueSource = source;
            source.onended = () => {
                if (cueSource === source)
                    done();
            };
            source.start();
            cueTimer = setTimeout(done, (buf.duration + 1) * 1000);
        }
        catch (e) {
            tts();
        }
    })();
    return true;
}
// Sample-based engine: crossfade idle / two supplied RPM loops, without virtual gear shifts.
let playerSfx = null;
const sampleBuffers = new Map();
const sampleFiles = {
    idle: 'engine/idle_loop_01.ogg', mid: 'engine/loop_3.wav', high: 'engine/loop_4.wav', skid: 'engine/tires_squal_loop.wav', start: 'engine/start_up_01.ogg', stop: 'engine/shut_off_01.ogg', brake: 'engine/tire_skid_01.ogg', accelerate: 'engine/accelerate_01.ogg', horn: 'engine/horn_01.ogg', countdown: 'race/countdown.ogg'
};
function loadSample(name) {
    if (!sampleBuffers.has(name)) {
        const ac = audioContext();
        if (!ac)
            return Promise.resolve(null);
        sampleBuffers.set(name, fetch('assets/audio/' + sampleFiles[name]).then(r => {
            if (!r.ok)
                throw Error('HTTP ' + r.status);
            return r.arrayBuffer();
        }).then(b => ac.decodeAudioData(b)).catch(e => {
            console.warn('Sample unavailable', name, e);
            return null;
        }));
    }
    return sampleBuffers.get(name);
}
function warmSamples() {
    Object.keys(sampleFiles).forEach(loadSample);
    warmCues();
}
function volume(k) {
    return (typeof volumes !== 'undefined' ? volumes[k] ?? 1 : 1) * (typeof volumes !== 'undefined' ? volumes.master ?? 1 : 1);
}
let effects = new Set();
function effect(name, gain = .5, stillValid = () => true) {
    const ac = audioContext();
    if (!ac)
        return;
    ac.resume().catch(() => {
    });
    loadSample(name).then(buf => {
        if (!buf || !stillValid())
            return;
        const src = ac.createBufferSource(), g = ac.createGain();
        src.buffer = buf;
        g.gain.value = gain * volume('effects');
        src.connect(g).connect(ac.destination);
        effects.add(src);
        src.onended = () => effects.delete(src);
        src.start();
    });
}
function stopEffects() {
    for (const src of effects) {
        try {
            src.stop();
        }
        catch (e) {
        }
    }
    effects.clear();
}
let engineGeneration = 0;
function playerAudioOn() {
    const ac = audioContext();
    if (!ac)
        return;
    ac.resume().catch(() => {
    });
    warmSamples();
    const generation = ++engineGeneration;
    if (playerSfx) {
        for (const n of Object.values(playerSfx.nodes)) {
            try {
                n.src.stop();
            }
            catch (e) {
            }
        }
        playerSfx = null;
    }
    const master = ac.createGain();
    master.gain.value = 0;
    master.connect(ac.destination);
    const nodes = {};
    playerSfx = { ac, master, nodes };
    for (const name of ['idle', 'mid', 'high', 'skid'])
        loadSample(name).then(buf => {
            if (!buf || generation !== engineGeneration || !playerSfx)
                return;
            const src = ac.createBufferSource(), g = ac.createGain();
            src.buffer = buf;
            src.loop = true;
            g.gain.value = 0;
            src.connect(g).connect(master);
            nodes[name] = { src, g };
            src.start();
        });
}
let priorBrake = false, priorGas = false;
function updatePlayerAudio() {
    if (!playerSfx || (!active && !counting))
        return;
    const s = playerSfx, t = s.ac.currentTime, ratio = cl(car.v / C.vm, 0, 1), gas = active && down('ArrowUp', 'KeyW'), braking = active && down('ArrowDown', 'KeyS', 'Space', 'ShiftRight') && car.v > 8;
    s.master.gain.setTargetAtTime((cueBusy ? .40 : 1) * volume('engine') * .85, t, .07);
    const fade = cl(ratio / .34, 0, 1), hi = cl((ratio - .42) / .48, 0, 1);
    const set = (k, g, r) => {
        const n = s.nodes[k];
        if (n) {
            n.g.gain.setTargetAtTime(g, t, .06);
            n.src.playbackRate.setTargetAtTime(r, t, .1);
        }
    };
    set('idle', (1 - fade) * .52, .9 + ratio * .35);
    set('mid', fade * (1 - hi) * (gas ? .8 : .48), .72 + ratio * .72);
    set('high', fade * hi * (gas ? .76 : .47), .80 + ratio * .55);
    set('skid', braking ? (.12 + ratio * .30) * volume('effects') : 0, .8 + ratio * .4);
    if (braking && !priorBrake)
        effect('brake', .16, () => active && !paused);
    if (gas && !priorGas && ratio < .1)
        effect('accelerate', .12, () => active && !paused);
    priorBrake = braking;
    priorGas = gas;
}
function stopPlayerAudio() {
    ++engineGeneration;
    priorBrake = false;
    priorGas = false;
    if (!playerSfx)
        return;
    const s = playerSfx;
    playerSfx = null;
    const t = s.ac.currentTime;
    s.master.gain.setTargetAtTime(0, t, .025);
    for (const n of Object.values(s.nodes)) {
        try {
            n.src.stop(t + .12);
        }
        catch (e) {
        }
    }
    setTimeout(() => s.master.disconnect(), 200);
}
function audioOn() {
    try {
        const ac = audioContext();
        if (!ac)
            return;
        if (!bp) {
            bp = ac.createOscillator();
            bp.type = 'square';
            bpG = ac.createGain();
            bpG.gain.value = 0;
            bp.connect(bpG);
            if (ac.createStereoPanner) {
                pan = ac.createStereoPanner();
                bpG.connect(pan).connect(ac.destination);
            }
            else
                bpG.connect(ac.destination);
            bp.start();
        }
        ac.resume().catch(() => {
        });
        warmCues();
        try {
            window.speechSynthesis?.getVoices();
        }
        catch (e) {
        }
    }
    catch (e) {
        console.warn('Guidance audio unavailable', e);
    }
}
// Cues are scheduled before corner entry, not just before its apex.
let lastEdgePulse = -Infinity;
function cornerEntry(t, c) {
    let offset = 0;
    const threshold = Math.max(.001, t.k[c.i] * .36);
    for (let j = 1; j <= 24; j++) {
        if (t.k[(c.i - j + t.N) % t.N] < threshold)
            break;
        offset = j;
    }
    return offset;
}
function audio(n, lim, now) {
    const r = Math.abs(n.lat) / lim, onTrack = n.d <= lim, p = T.pts[n.i], q = T.pts[(n.i + 1) % T.N], forward = Math.cos(car.a - Math.atan2(q.y - p.y, q.x - p.x)) > .25;
    if (bpG) {
        const interval = cl(650 - (r - .82) * 1200, 240, 650);
        if (onTrack && forward && car.v > 25 && r > .82 && !cueBusy && now - lastEdgePulse >= interval)
            lastEdgePulse = now;
        bpG.gain.value = onTrack && forward && car.v > 25 && r > .82 && !cueBusy && now - lastEdgePulse < 65 ? .032 * volume("assistant") : 0;
        bp.frequency.value = 510 + 180 * cl(r, 0, 1);
        if (pan)
            pan.pan.value = cl(n.lat / lim, -1, 1);
    }
    if (cueBusy || !onTrack || !forward || car.v < 15)
        return;
    let next = null, dist = Infinity;
    for (const c of T.cn) {
        if (ann.has(c.i) || !c.s)
            continue;
        const d = (c.i - n.i + T.N) % T.N, entry = cornerEntry(T, c), remaining = d - entry;
        const braking = Math.max(0, (car.v * car.v - c.v * c.v) / (2 * 200));
        const lead = Math.min(T.N * .23, Math.ceil((Math.max(80, car.v) * 2.65 + braking + 36) / 8));
        if (remaining >= 1 && remaining <= lead && d < dist) {
            next = c;
            dist = d;
        }
    }
    if (next && say((next.s > 0 ? 'Kanan ' : 'Kiri ') + (next.v < 90 ? 'tajam' : next.v < 150 ? 'sedang' : 'landai') + (car.v > next.v + 18 ? ', rem' : '')))
        ann.add(next.i);
}
