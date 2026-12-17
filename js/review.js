'use strict';
let shownQuestions = [];
function drawReviewTrack(r, canvasId = "reviewTrack") {
    const t = TR[r.tk];
    if (!t.pts)
        build(t);
    if (!t.v)
        prof(t, STANDARD_CAR);
    const c = $(canvasId), g = c.getContext('2d');
    c.setAttribute('aria-label', 'Miniatur lintasan ' + TRACK_NAMES[r.tk] + ' — ' + MODE_NAMES[r.mode]);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#203d30';
    g.fillRect(0, 0, c.width, c.height);
    const scale = Math.min((c.width - 16) / W, (c.height - 16) / H);
    g.translate((c.width - W * scale) / 2, (c.height - H * scale) / 2);
    g.scale(scale, scale);
    g.lineJoin = g.lineCap = 'round';
    for (const [width, color] of [[t.road + 10, '#e0e3db'], [t.road, '#343e45']]) {
        g.beginPath();
        t.pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
        g.closePath();
        g.lineWidth = width;
        g.strokeStyle = color;
        g.stroke();
    }
    if (MODES[r.mode][0]) {
        const lo = Math.min(...t.v), hi = Math.max(...t.v);
        g.lineWidth = 9;
        t.q.forEach((a, i) => {
            const b = t.q[(i + 1) % t.N];
            g.strokeStyle = 'hsl(' + (cl((t.v[i] / STANDARD_CAR.vm - .35) / .55, 0, 1) * 120 | 0) + ',90%,55%)';
            g.beginPath();
            g.moveTo(a.x, a.y);
            g.lineTo(b.x, b.y);
            g.stroke();
        });
    }
    const p = t.pts[0], q = t.pts[1], h = t.road / 2;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(Math.atan2(q.y - p.y, q.x - p.x));
    for (let i = 0; i < 8; i++)
        for (let j = 0; j < 2; j++) {
            g.fillStyle = (i + j) % 2 ? '#17232b' : '#fff';
            g.fillRect(-12 + j * 12, -h + i * h / 4, 12, h / 4);
        }
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0);
}
const reviewInputs = () => shownQuestions.map(q => [...document.querySelectorAll('input[name="review_' + q.id + '"]')]);
const reviewValues = () => Object.fromEntries(shownQuestions.map((q, i) => [q.id, reviewInputs()[i].find(x => x.checked)?.value || '']));
function reviewProgress() {
    const values = reviewValues(), count = Object.values(values).filter(Boolean).length;
    $('reviewProgress').textContent = count + '/' + shownQuestions.length + ' terjawab';
    $('reviewError').textContent = '';
}
function openReview(r) {
    shownQuestions = questionsFor(r.mode);
    $('tl').innerHTML = shownQuestions.map((q, i) => `<fieldset class="review-question"><legend>${i + 1}. ${q.name}</legend><p class="review-q" id="q_${q.id}">${q.q}</p><div class="review-options" role="radiogroup" aria-labelledby="q_${q.id}">${LEVELS.map((label, j) => `<label class="review-option" title="${label}"><input type="radio" name="review_${q.id}" value="${j + 1}" aria-label="${label}" required><strong>${SHORT_LEVELS[j]}</strong></label>`).join('')}</div></fieldset>`).join('');
    reviewInputs().forEach((group, i) => group.forEach(input => {
        input.checked = input.value === String(r.draft?.[shownQuestions[i].id] ?? '');
        input.addEventListener('change', () => {
            reviewProgress();
            if (exp?.phase === 'review' && hist[pend] === r) {
                r.draft = reviewValues();
                save();
            }
        });
    }));
    $('reviewTrackName').textContent = TRACK_NAMES[r.tk];
    $('reviewMode').textContent = MODE_NAMES[r.mode];
    $('reviewCount').textContent = 'Sesi ' + r.session + '/' + TEST_COUNT;
    $('reviewCues').innerHTML = '<span class="' + (MODES[r.mode][0] ? 'enabled' : '') + '">Visual ' + (MODES[r.mode][0] ? 'ON' : 'OFF') + '</span><span class="' + (MODES[r.mode][1] ? 'enabled' : '') + '">Audio ' + (MODES[r.mode][1] ? 'ON' : 'OFF') + '</span>';
    drawReviewTrack(r);
    reviewProgress();
    $('tlx').hidden = false;
    $('start').disabled = true;
    $('tsave').textContent = reviewDone() === TEST_COUNT - 1 ? 'Lanjut ke kritik & saran' : 'Simpan & lanjut';
}
function nextReview(scroll = true) {
    const rows = reviewRows();
    const r = rows.find(x => !hasReview(x));
    if (r) {
        pend = hist.indexOf(r);
        openReview(r);
        $('status').textContent = 'Isi evaluasi sesi ' + r.session + '/' + TEST_COUNT + '.';
        if (scroll)
            $('tlx').scrollIntoView({ block: 'start' });
        return;
    }
    if (rows.length === TEST_COUNT && reviewDone() === TEST_COUNT) {
        pend = -1;
        openFinalFeedback(scroll);
    }
    else {
        $('status').textContent = 'Data tes tidak lengkap. Ekspor data yang tersedia sebelum memulai ulang.';
        $('storageWarning').hidden = false;
        $('storageWarning').textContent = 'Data tes tidak lengkap.';
    }
}
function openFinalFeedback(scroll = true) {
    $('tlx').hidden = true;
    $('finalFeedback').hidden = false;
    $('feedbackText').value = exp.feedbackDraft ?? '';
    updateFeedbackCount();
    $('feedbackError').textContent = '';
    updateExperiment();
    if (scroll)
        $('finalFeedback').scrollIntoView({ block: 'start' });
}
function updateFeedbackCount() {
    $('feedbackCount').textContent = $('feedbackText').value.length + '/1000';
}
$('feedbackText').addEventListener('input', () => {
    updateFeedbackCount();
    if (exp?.phase === 'review' && reviewDone() === TEST_COUNT) {
        exp.feedbackDraft = $('feedbackText').value;
        save();
    }
});
$('feedbackSave').onclick = () => {
    if (exp?.phase !== 'review' || reviewRows().length !== TEST_COUNT || reviewDone() !== TEST_COUNT)
        return;
    const r = reviewRows().find(x => x.session === TEST_COUNT);
    if (!r)
        return;
    const text = $('feedbackText').value.trim();
    if (text.length > 1000) {
        $('feedbackError').textContent = 'Maksimal 1000 karakter.';
        return;
    }
    r.finalFeedback = text;
    delete exp.feedbackDraft;
    exp.phase = 'done';
    $('finalFeedback').hidden = true;
    save();
    prepareNext('Seluruh eksperimen selesai.');
};
$('tsave').onclick = () => {
    if (!exp || exp.phase !== 'review' || !hist[pend] || hist[pend].experiment !== exp.uid)
        return;
    const values = reviewValues(), missing = shownQuestions.findIndex(q => !['1', '2', '3', '4', '5'].includes(values[q.id]));
    if (missing !== -1) {
        $('reviewError').textContent = 'Lengkapi semua pertanyaan sebelum menyimpan.';
        reviewInputs()[missing][0].focus();
        return;
    }
    hist[pend].review = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v)]));
    delete hist[pend].draft;
    save();
    render();
    updateExperiment();
    nextReview();
};
