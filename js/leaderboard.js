'use strict';
// Nicknames identify separate local players on a shared computer. They are not accounts.
const RECORD_KEY = 'apex-v1-time-trial-records-r4', PLAYER_KEY = 'apex-v1-player', IDENTITY_KEY = 'apex-v1-player-identities', QUEUE_KEY = 'apex-v1-pending-records-r4';
function readJSON(k, f) {
    try {
        return JSON.parse(localStorage.getItem(k) || 'null') ?? f;
    }
    catch {
        return f;
    }
}
function writeJSON(k, v) {
    try {
        localStorage.setItem(k, JSON.stringify(v));
        return true;
    }
    catch {
        return false;
    }
}
const newId = () => globalThis.crypto?.randomUUID?.() || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const n = Math.random() * 16 | 0;
    return (c === 'x' ? n : (n & 3) | 8).toString(16);
});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let player = readJSON(PLAYER_KEY, { id: newId(), name: '' });
if (!uuid.test(player.id))
    player = { id: newId(), name: '' };
let identities = readJSON(IDENTITY_KEY, {}), records = readJSON(RECORD_KEY, {}), pending = readJSON(QUEUE_KEY, {}), lastResult = null, lbSeq = 0, lbPage = 0, syncing = null;
const nameKey = name => 'name:' + name.trim().toLocaleLowerCase('id-ID');
if (player.name && !identities[nameKey(player.name)])
    identities[nameKey(player.name)] = player.id;
function identityFor(name, create = true) {
    if (!name)
        return null;
    const key = nameKey(name);
    if (uuid.test(identities[key] || ''))
        return identities[key];
    if (!create)
        return null;
    const id = newId();
    identities[key] = id;
    writeJSON(IDENTITY_KEY, identities);
    return id;
}
function selectPlayer(name) {
    player = { id: identityFor(name), name };
    writeJSON(PLAYER_KEY, player);
}
const recordKey = (track, mode, id = player.id) => id + '_' + track + '_' + mode;
const fmtTime = ms => (Number(ms) / 1000).toFixed(3) + ' s';
function validTrial(r) {
    return r && uuid.test(r.player_id) && typeof r.player_name === 'string' && r.player_name.trim().length > 0 && r.player_name.trim().length <= 24 && ['velocity_oval', 'apex_grand', 'titan_ridge'].includes(r.track) && ['OFF', 'V'].includes(r.mode) && r.game_version === '1.0.0' && Number.isInteger(r.lap_ms) && r.lap_ms >= 1000 && r.lap_ms <= 3600000 && Number.isInteger(r.off_count) && r.off_count >= 0 && r.off_count <= 10000 && Number.isInteger(r.off_ms) && r.off_ms >= 0 && r.off_ms <= r.lap_ms;
}
function localRecord(track, mode, id = player.id) {
    return id ? records[recordKey(track, mode, id)] || null : null;
}
function storeRecord(r) {
    const k = recordKey(r.track, r.mode, r.player_id), old = records[k];
    if (!old || r.lap_ms < old.lap_ms) {
        records[k] = r;
        writeJSON(RECORD_KEY, records);
        return true;
    }
    return false;
}
function queueRecord(r) {
    if (!validTrial(r))
        return false;
    const k = recordKey(r.track, r.mode, r.player_id);
    if (!pending[k] || r.lap_ms < pending[k].lap_ms)
        pending[k] = r;
    writeJSON(QUEUE_KEY, pending);
    return true;
}
// Older circuit records and queues stay archived under their original storage keys.
async function sendRecord(r) {
    const res = await fetch('/api/leaderboard', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(r), signal: AbortSignal.timeout(12000)
    });
    if (!res.ok)
        throw Error('HTTP ' + res.status);
    const data = await res.json();
    if (typeof data.updated !== 'boolean')
        throw Error('Invalid response');
    return data;
}
function resultStatus() {
    if (!lastResult || screen !== 'raceResult' || !trialEligible)
        return;
    const r = localRecord(lastResult.track, lastResult.mode, lastResult.player_id);
    const waiting = r && pending[recordKey(r.track, r.mode, r.player_id)];
    $('resultSync').textContent = !validTrial(r) ? 'Waktu di luar batas peringkat online (1 detik–1 jam).' : waiting ? 'Rekor lokal tersimpan · menunggu sinkronisasi otomatis.' : 'Rekor online tersinkronisasi.';
}
function syncPending() {
    if (syncing)
        return syncing;
    if (!Object.keys(pending).length) {
        resultStatus();
        return Promise.resolve();
    }
    ;
    syncing = (async () => {
        for (const [k, r] of Object.entries(pending)) {
            try {
                await sendRecord(r);
                if (pending[k] === r)
                    delete pending[k];
                writeJSON(QUEUE_KEY, pending);
            }
            catch { /* Retain unsent records for automatic retry. */
            }
        }
    })().finally(() => {
        syncing = null;
        resultStatus();
    });
    return syncing;
}
function tableRows(rows, offset = 0) {
    const body = $('lbRows');
    body.replaceChildren();
    if (!rows.length) {
        const cell = body.insertRow().insertCell();
        cell.colSpan = 4;
        cell.textContent = 'Belum ada rekor.';
        return;
    }
    rows.forEach((r, i) => {
        const tr = body.insertRow();
        [offset + i + 1, r.player_name, fmtTime(r.lap_ms), r.off_count].forEach(x => tr.insertCell().textContent = x);
    });
}
async function loadLeaderboard(page = 0) {
    const seq = ++lbSeq, t = $('lbTrack').value, m = $('lbMode').value;
    lbPage = page;
    $('lbStatus').textContent = 'Memuat peringkat…';
    $('lbRows').replaceChildren();
    $('lbPrev').disabled = $('lbNext').disabled = true;
    try {
        await syncPending();
        const res = await fetch('/api/leaderboard?track=' + encodeURIComponent(t) + '&mode=' + encodeURIComponent(m) + '&page=' + page, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
        if (!res.ok)
            throw Error('HTTP ' + res.status);
        const data = await res.json();
        if (!Array.isArray(data.rows))
            throw Error('Invalid response');
        if (seq !== lbSeq)
            return;
        tableRows(data.rows, page * 50);
        $('lbStatus').textContent = 'ONLINE · Halaman ' + (page + 1) + ' · Rekor tercepat setiap pemain.';
        $('lbPrev').disabled = page === 0;
        $('lbNext').disabled = !data.has_more;
    }
    catch (e) {
        if (seq !== lbSeq)
            return;
        const rows = Object.values(records).filter(r => r.track === t && r.mode === m).sort((a, b) => a.lap_ms - b.lap_ms);
        tableRows(rows);
        $('lbStatus').textContent = 'OFFLINE · Rekor lokal perangkat ini. Sinkronisasi otomatis saat koneksi tersedia.';
        lbPage = 0;
    }
}
