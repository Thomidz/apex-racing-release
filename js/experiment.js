'use strict';
let T, C, car, active = false, el = 0, off = 0, offT = 0, wasOff = false, run = {}, last = performance.now(), hist = [], bg0, bg1, ann = new Set(), pend = -1, AC, bp, bpG, pan;
const keys = new Set(), valid = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftRight']);
let exp = null;
const TRACK_NAMES = { velocity_oval: 'Velocity Oval', apex_grand: 'Apex Grand Circuit', titan_ridge: 'Titan Ridge Circuit' };
const TRACK_ORDER = ['velocity_oval', 'apex_grand', 'titan_ridge'], PRACTICE_ORDER = ['velocity_oval', 'apex_grand', 'titan_ridge'], PRACTICE_COUNT = PRACTICE_ORDER.length, TEST_COUNT = TRACK_ORDER.length * 3;
const testNo = () => exp.index - PRACTICE_COUNT + 1;
const reviewRows = () => exp ? hist.filter(r => r.experiment === exp.uid).sort((a, b) => a.session - b.session) : [];
const reviewDone = () => reviewRows().filter(hasReview).length;
function makePlan() {
    return [...PRACTICE_ORDER.map(tk => ({ tk, mode: 'OFF', practice: true })), ...TRACK_ORDER.flatMap(tk => FIXED_MODES.map(mode => ({ tk, mode, practice: false })))];
}
try {
    const stored = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (stored && Array.isArray(stored.hist)) {
        hist = stored.hist;
        if (stored.exp && Array.isArray(stored.exp.plan) && JSON.stringify(stored.exp.plan) === JSON.stringify(makePlan()))
            exp = stored.exp;
    }
}
catch (e) {
}
function save() {
    try {
        localStorage.setItem(KEY, JSON.stringify({ hist, exp }));
        $('storageWarning').hidden = true;
        return true;
    }
    catch (e) {
        $('storageWarning').hidden = false;
        $('storageWarning').textContent = 'Penyimpanan browser gagal. Jangan refresh atau tutup halaman; unduh CSV sebelum keluar.';
        return false;
    }
}
function current() {
    return exp && exp.plan[exp.index];
}
function createExperiment(id) {
    exp = {
        uid: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9), id, group: 0, plan: makePlan(), index: 0, phase: 'ready', config: { col: $('col').value }
    };
    save();
}
function updateExperiment() {
    const st = current(), done = !!exp && exp.phase === 'done', review = !!exp && exp.phase === 'review';
    $('gameApp').dataset.phase = done ? 'done' : review ? 'review' : active ? 'racing' : exp ? 'ready' : 'setup';
    const mode = st?.mode || 'OFF';
    $('lineLegend').hidden = mode === 'OFF';
    $('audioLegend').hidden = mode !== 'VA';
    const complete = exp ? Math.max(0, Math.min(TEST_COUNT, exp.index - PRACTICE_COUNT)) : 0;
    $('expBar').value = complete;
    $('expCount').textContent = complete + '/' + TEST_COUNT + ' tes';
    $('expDone').hidden = !done;
    $('newParticipant').hidden = !exp || active || review;
    $('newParticipant').textContent = done ? 'PESERTA BARU' : 'Akhiri eksperimen / peserta baru';
    ['track', 'mode', 'prac'].forEach(id => $(id).disabled = true);
    ['pid', 'col'].forEach(id => $(id).disabled = !!exp || active);
    $('clear').disabled = !!exp && !done;
    $('reset').disabled = !active;
    $('start').disabled = active || review || done;
    if (!exp) {
        $('expStage').textContent = 'Siap balapan?';
        $('expDetail').textContent = 'Velocity Oval • Tanpa panduan';
        $('start').textContent = 'MULAI LATIHAN ↗';
        $('ord').textContent = '';
        $('expPlan').replaceChildren();
        return;
    }
    $('pid').value = exp.id;
    $('col').value = exp.config.col;
    $('expStage').textContent = done ? 'Eksperimen selesai' : review ? (reviewDone() === TEST_COUNT ? 'Kritik dan saran' : 'Kuesioner akhir ' + (reviewDone() + 1) + '/' + TEST_COUNT) : st.practice ? 'Latihan ' + (exp.index + 1) + ' dari ' + PRACTICE_COUNT : 'Tes ' + testNo() + ' dari ' + TEST_COUNT + (review ? ' • Kuesioner' : active ? ' • Berlangsung' : '');
    $('expDetail').textContent = done ? TEST_COUNT + ' tes dan ' + TEST_COUNT + ' kuesioner telah selesai.' : review ? 'Semua tes selesai • ' + reviewDone() + '/' + TEST_COUNT + ' kuesioner tersimpan.' : TRACK_NAMES[st.tk] + ' • ' + MODE_NAMES[st.mode];
    $('ord').textContent = 'Urutan tetap • ID ' + exp.id;
    const plan = $('expPlan');
    plan.replaceChildren();
    exp.plan.forEach((p, i) => {
        const e = document.createElement('div');
        e.className = 'exp-step ' + (i < exp.index ? 'complete' : i === exp.index ? 'current' : '');
        e.textContent = (p.practice ? 'Latihan ' + (i + 1) : 'Tes ' + (i - PRACTICE_COUNT + 1)) + ' ' + TRACK_NAMES[p.tk] + ' / ' + p.mode;
        plan.appendChild(e);
    });
    if (review) {
        $('start').textContent = 'ISI KUESIONER AKHIR';
        return;
    }
    if (done) {
        $('start').textContent = 'EKSPERIMEN SELESAI';
        $('doneText').textContent = 'ID ' + exp.id + ' • Semua tes dan jawaban tersimpan. Unduh CSV.';
        return;
    }
    $('track').value = st.tk;
    $('mode').value = st.mode;
    $('prac').checked = st.practice;
    $('start').textContent = st.practice ? 'MULAI LATIHAN ' + (exp.index + 1) + ' / ' + PRACTICE_COUNT + ' ↗' : 'MULAI TES ' + testNo() + ' / ' + TEST_COUNT + ' ↗';
}
function prepareNext(message) {
    updateExperiment();
    if (current())
        init();
    $('status').textContent = message || 'Sesi berikutnya siap. Klik tombol Mulai saat sudah siap.';
    if (exp?.phase === 'done')
        $('expDone').scrollIntoView({ block: 'center' });
    else
        document.querySelector('.setup-panel').scrollIntoView({ block: 'start' });
}
function advance() {
    pend = -1;
    $('tlx').hidden = true;
    exp.index++;
    exp.phase = exp.index >= exp.plan.length ? 'review' : 'ready';
    save();
    if (exp.phase === 'review') {
        updateExperiment();
        nextReview();
    }
    else
        prepareNext('Sesi berikutnya siap. Klik Mulai untuk melanjutkan.');
}
