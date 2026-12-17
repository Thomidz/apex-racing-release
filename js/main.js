'use strict';
$('pid').oninput = () => {
    if (exp)
        return;
    const id = $('pid').value.trim();
    $('ord').textContent = id ? 'Urutan tetap: OFF → V → VA pada setiap lintasan.' : '';
};
$('doneNew').onclick = () => $('newParticipant').click();
$('start').onclick = start;
$('reset').onclick = () => cancel();
$('col').oninput = () => {
    if (!exp)
        draw();
};
$('trialName').required = true;
$('trialName').value = player.name || '';
$('trialMenu').onclick = () => showScreen('trialSetup');
$('leaderMenu').onclick = () => showScreen('leaderScreen');
$('settingsMenu').onclick = () => {
    renderVolumes();
    showScreen('settingsScreen');
};
$('creditsMenu').onclick = () => showScreen('creditsScreen');
$('howToPlay').onclick = () => showScreen('controlsScreen');
$('fullscreen').onclick = toggleFullscreen;
$('settingsFull').onclick = toggleFullscreen;
$('resetVolumes').onclick = () => {
    volumes = { ...defaults };
    writeJSON('apex-volume-v1', volumes);
    renderVolumes();
};
document.querySelectorAll('.back-menu').forEach(b => b.onclick = returnMenu);
$('trialStart').onclick = () => startTrial();
$('trialName').oninput = refreshPreview;
$('trialTrack').onchange = refreshPreview;
$('trialMode').onchange = refreshPreview;
$('lbTrack').onchange = () => loadLeaderboard(0);
$('lbMode').onchange = () => loadLeaderboard(0);
$('lbRefresh').onclick = () => loadLeaderboard(lbPage);
$('lbPrev').onclick = () => loadLeaderboard(Math.max(0, lbPage - 1));
$('lbNext').onclick = () => loadLeaderboard(lbPage + 1);
$('retryRace').onclick = restartTrial;
$('resultLeaderboard').onclick = () => {
    if (lastResult) {
        $('lbTrack').value = lastResult.track;
        $('lbMode').value = lastResult.mode;
    }
    showScreen('leaderScreen');
};
$('resumeTrial').onclick = resumeTrial;
$('restartTrial').onclick = restartTrial;
$('quitTrial').onclick = returnMenu;
$('gameMenu').onclick = () => {
    if (screen === 'trial') {
        if (counting) {
            returnMenu();
            return;
        }
        pauseTrial();
    }
    else if (screen === 'experiment') {
        if (active || counting) {
            if (!confirm('Batalkan putaran ini dan kembali ke menu?'))
                return;
            cancel();
        }
        returnMenu();
    }
};
addEventListener('keydown', e => {
    if ((active || counting) && valid.has(e.code)) {
        e.preventDefault();
        if (!paused)
            keys.add(e.code);
    }
    if (e.repeat)
        return;
    if (trial && active && (e.code === 'KeyP' || e.code === 'Escape')) {
        e.preventDefault();
        paused ? resumeTrial() : pauseTrial();
    }
    if (active && !paused && e.code === 'KeyH')
        effect('horn', .25, () => active && !paused);
});
addEventListener('keyup', e => keys.delete(e.code));
function focusLost() {
    keys.clear();
    if (trial) {
        if (counting) {
            stopCountdown();
            returnMenu();
        }
        else if (active)
            pauseTrial();
    }
    else if (active || counting)
        cancel('Sesi dibatalkan karena jendela kehilangan fokus.');
}
addEventListener('blur', focusLost);
document.addEventListener('visibilitychange', () => {
    if (document.hidden)
        focusLost();
});
// Preload on first interaction. Playback stays subject to browser gesture rules.
let warmed = false;
document.addEventListener('pointerdown', () => {
    if (warmed)
        return;
    warmed = true;
    const ac = audioContext();
    if (ac) {
        ac.resume().catch(() => {
        });
        warmSamples();
    }
}, { once: true });
if (exp) {
    updateExperiment();
    if (current())
        init();
    else {
        $('track').value = 'velocity_oval';
        init();
    }
    if (exp.phase === 'review')
        nextReview(false);
}
else
    resetSetup();
render();
showScreen('menu');
requestAnimationFrame(frame);
addEventListener('online', () => syncPending());
setInterval(() => {
    if (!document.hidden)
        syncPending();
}, 30000);
syncPending();
