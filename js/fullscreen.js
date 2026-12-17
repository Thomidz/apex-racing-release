'use strict';
let screen = 'menu', trial = false, paused = false, counting = false, countStart = 0, goUntil = 0, trialEligible = true, raceStarted = 0, pauseStart = 0, pausedTotal = 0, trialSelection = null, countToken = 0;
const defaults = {
    master: 1, engine: .9, effects: .75, assistant: .75
};
let volumes = { ...defaults, ...readJSON('apex-volume-v1', {}) };
for (const k of Object.keys(defaults))
    volumes[k] = Number.isFinite(volumes[k]) ? cl(volumes[k], 0, 1) : defaults[k];
const overlays = ['welcome', 'trialSetup', 'leaderScreen', 'settingsScreen', 'controlsScreen', 'creditsScreen', 'pauseScreen', 'raceResult'];
function showScreen(s) {
    screen = s;
    $('shell').dataset.screen = s;
    overlays.forEach(id => $(id).hidden = id !== (s === 'menu' ? 'welcome' : s));
    $('gameMenu').hidden = !(s === 'trial' || s === 'experiment');
    if (s === 'leaderScreen')
        loadLeaderboard();
    if (s === 'trialSetup')
        refreshPreview();
}
function stopCountdown() {
    ++countToken;
    counting = false;
    goUntil = 0;
    $('countdownOverlay').hidden = true;
    stopEffects();
}
function countdown() {
    stopCountdown();
    const token = ++countToken;
    counting = true;
    countStart = performance.now();
    goUntil = 0;
    keys.clear();
    $('countdownOverlay').textContent = '3';
    $('countdownOverlay').hidden = false;
    playerAudioOn();
    effect('start', .12, () => token === countToken);
    effect('countdown', .75, () => token === countToken);
}
function updateCountdown(now) {
    if (counting) {
        const elapsed = (now - countStart) / 1000;
        if (elapsed >= 3) {
            counting = false;
            active = true;
            last = now;
            raceStarted = now;
            pausedTotal = 0;
            if (!trial)
                updateExperiment();
            goUntil = now + 650;
            $('countdownOverlay').textContent = 'GO!';
            return true;
        }
        $('countdownOverlay').textContent = String(3 - Math.floor(elapsed));
        updatePlayerAudio();
    }
    else if (goUntil && now >= goUntil) {
        goUntil = 0;
        $('countdownOverlay').hidden = true;
    }
    return false;
}
function returnMenu() {
    stopCountdown();
    active = false;
    paused = false;
    keys.clear();
    stopPlayerAudio();
    stopCues();
    if (bpG)
        bpG.gain.value = 0;
    trial = false;
    showScreen('menu');
    if (exp) {
        updateExperiment();
        if (current())
            init();
    }
    else
        resetSetup();
}
function refreshPreview() {
    const tk = $('trialTrack').value, m = $('trialMode').value;
    drawReviewTrack({ tk, mode: m }, 'trialPreview');
    const pb = localRecord(tk, m, identityFor($('trialName').value.trim(), false));
    $('trialPB').textContent = pb ? 'Personal best · ' + fmtTime(pb.lap_ms) : 'Personal best · —';
}
function startTrial(usePrevious = false) {
    if (active || counting)
        return;
    const name = usePrevious && trialSelection ? trialSelection.name : $('trialName').value.trim();
    if (!name || name.length > 24) {
        $('trialName').focus();
        $('trialName').reportValidity();
        return;
    }
    if (!usePrevious || !trialSelection)
        trialSelection = { name, tk: $('trialTrack').value, mode: $('trialMode').value };
    if (!['OFF', 'V'].includes(trialSelection.mode))
        return;
    selectPlayer(trialSelection.name);
    trial = true;
    paused = false;
    trialEligible = true;
    stopCues();
    $('track').value = trialSelection.tk;
    $('mode').value = trialSelection.mode;
    run = {
        id: trialSelection.name, tk: trialSelection.tk, mode: trialSelection.mode, au: 0
    };
    init();
    $('lineLegend').hidden = run.mode === 'OFF';
    $('audioLegend').hidden = run.mode !== 'VA';
    if (run.au)
        audioOn();
    $('gameApp').dataset.phase = 'racing';
    showScreen('trial');
    countdown();
    $('trialStart').blur();
}
function finishTrial() {
    if (!active || !trial)
        return;
    active = false;
    keys.clear();
    stopCountdown();
    stopCues();
    stopPlayerAudio();
    if (bpG)
        bpG.gain.value = 0;
    effect('stop', .2, () => screen === 'raceResult');
    car.v = 0;
    stats();
    const r = {
        player_id: player.id, player_name: trialSelection.name, track: run.tk, mode: run.mode, lap_ms: Math.max(1, Math.round(el * 1000)), off_count: off, off_ms: Math.round(offT * 1000), game_version: '1.0.0'
    };
    lastResult = r;
    const pb = trialEligible && storeRecord(r);
    $('resultTime').textContent = fmtTime(r.lap_ms);
    $('resultInfo').textContent = TRACK_NAMES[run.tk] + ' · ' + MODE_NAMES[run.mode] + ' · Keluar ' + off + '×';
    $('resultRecord').textContent = !trialEligible ? 'Latihan tidak masuk peringkat (pause / kehilangan fokus).' : pb ? 'NEW PERSONAL BEST' : 'Personal best · ' + fmtTime(localRecord(r.track, r.mode).lap_ms);
    $('resultSync').textContent = trialEligible ? 'Rekor lokal tersimpan; sinkronisasi otomatis…' : 'Tidak dikirim ke leaderboard.';
    showScreen('raceResult');
    if (trialEligible) {
        queueRecord(localRecord(r.track, r.mode));
        syncPending();
    }
}
function pauseTrial() {
    if (!trial || !active || paused)
        return;
    paused = true;
    trialEligible = false;
    pauseStart = performance.now();
    keys.clear();
    stopEffects();
    stopPlayerAudio();
    stopCues();
    if (bpG)
        bpG.gain.value = 0;
    showScreen('pauseScreen');
}
function resumeTrial() {
    if (!paused)
        return;
    pausedTotal += performance.now() - pauseStart;
    paused = false;
    last = performance.now();
    playerAudioOn();
    if (run.au)
        audioOn();
    showScreen('trial');
}
function restartTrial() {
    active = false;
    paused = false;
    stopCountdown();
    stopCues();
    stopPlayerAudio();
    startTrial(true);
}
function enterExperiment() {
    trial = false;
    paused = false;
    active = false;
    stopCountdown();
    stopPlayerAudio();
    stopCues();
    showScreen('experiment');
    if (exp) {
        updateExperiment();
        if (current())
            init();
        if (exp.phase === 'review')
            nextReview(false);
    }
    else
        resetSetup();
}
async function toggleFullscreen() {
    try {
        if (document.fullscreenElement) {
            await document.exitFullscreen();
        }
        else
            await $('shell').requestFullscreen();
    }
    catch (e) {
        $('fullscreen').textContent = 'Fullscreen tidak tersedia · gunakan F11';
    }
}
function renderVolumes() {
    const names = {
        master: 'Master volume', engine: 'Engine', effects: 'Sound effects', assistant: 'Audio assistant'
    };
    $('volumeControls').replaceChildren();
        for (const k of Object.keys(defaults)) {
            if (k === 'assistant') {
                continue;
            }
        const row = document.createElement('label');
        row.className = 'volume-row';
        const name = document.createElement('span'), pct = document.createElement('strong'), range = document.createElement('input');
        name.textContent = names[k];
        pct.textContent = Math.round(volumes[k] * 100) + '%';
        range.type = 'range';
        range.min = 0;
        range.max = 100;
        range.value = Math.round(volumes[k] * 100);
        range.oninput = () => {
            volumes[k] = +range.value / 100;
            pct.textContent = range.value + '%';
            writeJSON('apex-volume-v1', volumes);
        };
        row.append(name, pct, range);
        $('volumeControls').append(row);
    }
}
function testCue() {
    const ac = audioContext();
    if (!ac)
        return;
    ac.resume().catch(() => {
    });
    warmCues();
    cueBuffers.get('Kanan sedang, rem')?.then(buf => {
        if (!buf || screen !== 'settingsScreen')
            return;
        const src = ac.createBufferSource(), g = ac.createGain();
        src.buffer = buf;
        g.gain.value = volume('assistant') * .95;
        src.connect(g).connect(ac.destination);
        src.start();
    });
}
