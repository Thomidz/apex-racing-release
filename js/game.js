'use strict';
function start() {
    if (active || counting || exp?.phase === 'review' || exp?.phase === 'done')
        return;
    const id = $('pid').value.trim();
    if (!id) {
        $('status').textContent = 'Masukkan ID pemain terlebih dahulu.';
        $('pid').focus();
        return;
    }
    if (!exp)
        createExperiment(id);
    updateExperiment();
    init();
    run = {
        id: exp.id, mode: current().mode, tk: current().tk, au: MODES[current().mode][1]
    };
    if (run.au)
        audioOn();
    active = false;
    countdown();
    updateExperiment();
    $('gameApp').dataset.phase = 'racing';
    $('tlx').hidden = true;
    $('status').textContent = (current().practice ? 'Latihan ' + (exp.index + 1) + '/' + PRACTICE_COUNT : 'Tes ' + testNo() + '/' + TEST_COUNT) + ' — ' + MODE_NAMES[run.mode] + '.';
    $('start').blur();
    $('game').scrollIntoView({ block: 'center' });
}
function cancel(m) {
    if (!active && !counting)
        return;
    stopCountdown();
    active = false;
    stopPlayerAudio();
    stopCues();
    if (bpG)
        bpG.gain.value = 0;
    keys.clear();
    updateExperiment();
    init();
    $('status').textContent = m || 'Putaran dibatalkan. Ulangi sesi yang sama dengan tombol Mulai; data putaran ini tidak disimpan.';
}
function finish() {
    if (trial) {
        finishTrial();
        return;
    }
    if (!active || !exp || exp.phase !== 'ready')
        return;
    active = false;
    stopCountdown();
    stopPlayerAudio();
    keys.clear();
    car.v = 0;
    if (bpG)
        bpG.gain.value = 0;
    stopCues();
    const r = {
        id: run.id, experiment: exp.uid, session: testNo(), group: exp.group + 1, tk: run.tk, mode: run.mode, car: 'standar', time: +el.toFixed(3), off, offT: +offT.toFixed(3), review: null, date: new Date().toISOString()
    };
    let m = 'Selesai! ' + el.toFixed(2) + ' detik, keluar lintasan ' + off + '×.';
    if (current().practice) {
        const completed = exp.index + 1;
        advance();
        $('status').textContent = m + ' Latihan ' + completed + '/' + PRACTICE_COUNT + ' selesai, tidak dicatat. ' + (completed < PRACTICE_COUNT ? 'Latihan berikutnya siap.' : 'Tes pertama siap.');
        return;
    }
    hist.push(r);
    render();
    stats();
    advance();
    $('status').textContent = m + (exp.phase === 'review' ? ' Semua tes selesai. Isi kuesioner akhir.' : ' Tes berikutnya siap. Kuesioner di akhir.');
}
function step(dt, now) {
    el = trial ? Math.max(0, (now - raceStarted - pausedTotal) / 1000) : el + dt;
    const lim = T.road / 2 - cR, n = phys(car, { t: down('ArrowUp', 'KeyW'), b: down('ArrowDown', 'KeyS', 'Space', 'ShiftRight'), s: +down('ArrowRight', 'KeyD') - +down('ArrowLeft', 'KeyA') }, dt), no = n.d > lim;
    if (no) {
        offT += dt;
        if (!wasOff)
            off++;
    }
    wasOff = no;
    if (run.au)
        audio(n, lim, now);
    if (prog(car, n, no)) {
        finish();
        return;
    }
    stats();
}
function frame(now) {
    const dt = Math.max(0, Math.min((now - last) / 1000, .05));
    last = now;
    const started = updateCountdown(now);
    if (active && !paused && !started) {
        step(dt, now);
        updatePlayerAudio();
    }
    draw();
    requestAnimationFrame(frame);
}
