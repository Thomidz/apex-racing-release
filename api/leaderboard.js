// Vercel serverless function. Never place the Supabase secret in browser code.
const version = '1.0.0', tracks = new Set(['velocity_oval', 'apex_grand', 'titan_ridge']), modes = new Set(['OFF', 'V']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const int = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
export function validateRecord(x) {
    return x && typeof x.player_id === 'string' && uuid.test(x.player_id) && typeof x.player_name === 'string' && x.player_name.trim().length >= 1 && x.player_name.trim().length <= 24 && !/[\u0000-\u001f\u007f]/.test(x.player_name) && tracks.has(x.track) && modes.has(x.mode) && x.game_version === version && int(x.lap_ms, 1000, 3600000) && int(x.off_count, 0, 10000) && int(x.off_ms, 0, x.lap_ms);
}
export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (!['GET', 'POST'].includes(req.method)) {
        res.setHeader('Allow', 'GET, POST');
        return res.status(405).json({ error: 'Method not allowed' });
    }
    const url = process.env.SUPABASE_URL?.replace(/\/$/, ''), key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key)
        return res.status(503).json({ error: 'Database not configured' });
    const headers = { apikey: key, 'Content-Type': 'application/json' };
    if (key.startsWith('eyJ'))
        headers.Authorization = 'Bearer ' + key;
    try {
        if (req.method === 'GET') {
            const { track, mode } = req.query || {};
            if (!tracks.has(track) || !modes.has(mode))
                return res.status(400).json({ error: 'Invalid filter' });
            const page = Number(req.query?.page ?? 0);
            if (!int(page, 0, 100000))
                return res.status(400).json({ error: 'Invalid page' });
            const q = new URLSearchParams({
                select: 'player_name,lap_ms,off_count,achieved_at', track: 'eq.' + track, mode: 'eq.' + mode, game_version: 'eq.' + version, order: 'lap_ms.asc,achieved_at.asc,player_id.asc', limit: '51', offset: String(page * 50)
            });
            const r = await fetch(url + '/rest/v1/apex_time_trial?' + q, { headers, signal: AbortSignal.timeout(8000) });
            if (!r.ok)
                throw Error('Database read ' + r.status);
            const rows = await r.json();
            return res.status(200).json({ rows: rows.slice(0, 50), has_more: rows.length > 50 });
        }
        let body = req.body;
        if (typeof body === 'string') {
            if (body.length > 2048)
                return res.status(413).json({ error: 'Request too large' });
            try {
                body = JSON.parse(body);
            }
            catch {
                return res.status(400).json({ error: 'Invalid JSON' });
            }
        }
        if (!validateRecord(body))
            return res.status(400).json({ error: 'Invalid record' });
        const payload = Object.fromEntries(['player_id', 'player_name', 'track', 'mode', 'lap_ms', 'off_count', 'off_ms', 'game_version'].map(k => ['p_' + k, k === 'player_name' ? body[k].trim() : body[k]]));
        const r = await fetch(url + '/rest/v1/rpc/apex_submit_record', {
            method: 'POST', headers, body: JSON.stringify(payload), signal: AbortSignal.timeout(8000)
        });
        if (!r.ok)
            throw Error('Database write ' + r.status);
        return res.status(200).json({ updated: await r.json() });
    }
    catch (e) {
        console.error('Leaderboard:', e.message);
        return res.status(502).json({ error: 'Database unavailable' });
    }
}
