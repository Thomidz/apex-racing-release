'use strict';
function render() {
    const b = $('res');
    b.replaceChildren();
    if (!hist.length) {
        const c = b.insertRow().insertCell();
        c.colSpan = 7;
        c.textContent = 'Belum ada hasil.';
        return;
    }
    hist.forEach(r => {
        const w = experienceMean(r);
        const row = b.insertRow();
        [r.id, r.tk, r.mode, r.time, r.off, r.offT, w].forEach(v => row.insertCell().textContent = v ?? '');
    });
}
const csvCell = v => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s))
        s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
};
function exportRows(data, name) {
    if (!data.length) {
        $('status').textContent = 'Belum ada data.';
        return;
    }
    const rows = [['participant', 'experiment_id', 'session_no', 'order_group', 'order_protocol', 'game_build', 'track', 'trajectory', 'car', 'practice_laps_completed', 'questionnaire_scale', 'lap_seconds', 'off_count', 'off_seconds', ...QUESTIONS.map(q => q.id + '_1_5'), 'experience_mean_1_5', 'final_criticism_suggestions', 'date', 'experiment_complete'], ...data.map(r => [r.id, r.experiment, r.session, r.group, 'fixed_OFF_V_VA', '1.0.0-r4', r.tk, r.mode, r.car, PRACTICE_COUNT, '1-5 (user experience agreement)', r.time, r.off, r.offT, ...QUESTIONS.map(q => r.review?.[q.id] ?? ''), experienceMean(r), r.session === TEST_COUNT ? (r.finalFeedback ?? '') : '', r.date, hist.filter(x => x.experiment === r.experiment && hasReview(x)).length === TEST_COUNT && !(exp?.uid === r.experiment && exp.phase === 'review') ? 'yes' : 'no'])];
    const u = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a');
    a.href = u;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
}
$('export').onclick = () => exportRows(hist, 'apex-racing-v1.0.0-r4-all-results.csv');
$('doneExport').onclick = () => {
    if (exp)
        exportRows(hist.filter(r => r.experiment === exp.uid), 'apex-racing-' + exp.id.replace(/[^a-zA-Z0-9_-]/g, '_') + '-v1.0.0-r4-results.csv');
};
$('clear').onclick = () => {
    if (active || (exp && exp.phase !== 'done'))
        return;
    if (!confirm('Hapus seluruh riwayat versi ini? Ekspor CSV terlebih dahulu jika diperlukan.'))
        return;
    hist = [];
    exp = null;
    pend = -1;
    save();
    render();
    $('tlx').hidden = true;
    resetSetup();
};
function resetSetup() {
    $('pid').value = '';
    $('track').value = 'velocity_oval';
    $('mode').value = 'OFF';
    $('prac').checked = true;
    updateExperiment();
    init();
    $('status').textContent = 'Masukkan ID pemain baru, lalu mulai latihan.';
}
$('newParticipant').onclick = () => {
    if (active || exp?.phase === 'review')
        return;
    if (exp?.phase !== 'done' && !confirm('Akhiri eksperimen ini? Hasil yang sudah dicatat tetap tersedia sebagai eksperimen belum lengkap.'))
        return;
    exp = null;
    pend = -1;
    save();
    resetSetup();
    $('pid').focus();
};
