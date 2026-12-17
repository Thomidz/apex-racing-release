# APEX//RACING v1.0.0 — Full Game Revision 4

Final release based on Build 19, with a fixed fullscreen game shell, Time Trial, in-game menus, settings, original experiment and contextual reviews. Browser fullscreen is entered by pressing the button (browser permission); otherwise the game fills the viewport. Desktop keyboard recommended.

## Run
Open the folder with VS Code and use Live Server to serve index.html. Time Trial and Experiment work without database; leaderboard displays **OFFLINE** and local personal bests until the API is deployed. To run the serverless API locally, install/use Vercel CLI (`npx vercel dev`) and configure local environment variables. No external JS libraries are needed by the game.

## Database / leaderboard (Supabase + Vercel)
1. Create a Supabase project at https://supabase.com/dashboard. Keep Data API enabled.
2. Open SQL Editor > New query, paste the complete contents of `database/schema.sql`, then Run. Verify `apex_time_trial` exists in Table Editor.
3. Get the project URL (Connect or Settings > API) and create/copy a server-side secret key (Settings > API Keys). Never copy the secret to browser JavaScript or GitHub. If using the legacy service_role key, use `SUPABASE_SERVICE_ROLE_KEY` instead.
4. Extract this deployment ZIP into the Git repository root (index.html, css/, js/, assets/, api/, database/, package.json at root). Vercel Framework Preset: Other; no build command, leave output directory default; ensure project Root Directory is the repository root.
5. In Vercel Project > Settings > Environment Variables, set `SUPABASE_URL` to project URL and `SUPABASE_SECRET_KEY` to secret key, for Production (and Preview if desired). Redeploy after saving variables. Use `git add .`, `git commit -m "Release fullscreen Time Trial and leaderboard"`, `git push origin main` if Git integration is connected.
6. Verify API endpoint `/api/leaderboard?track=velocity_oval&mode=OFF` returns `{"rows":[],"has_more":false}` on an empty database. Run a Time Trial, complete all checkpoints and finish, then open Leaderboard. Check the row in Supabase Table Editor. A slower repeat must not replace the faster record. Try filtering a different track/mode.

Ranking: ascending milliseconds; tie-break earliest achievement. One best per device-generated anonymous player ID, track, mode, version. Public nickname is not an authenticated identity. Paused/blurred runs are excluded from ranking; aborted and experiment runs do not upload. OFF and Visual are the only Time Trial ranking categories (six boards total). Existing VA database rows are retained but hidden. Every eligible finish queues the best record automatically; failed uploads retry on opening the leaderboard, reconnect, startup, and every 30 seconds while the tab is visible. Multiple nicknames on one device have separate local IDs; same nickname on another device is a separate identity. Leaderboard pages contain 50 entries, with next/previous navigation. The API validates data types/ranges; RLS blocks direct anonymous access; the server key remains in Vercel. Client-generated times are not cheat-proof; a public competitive deployment would require authentication, abuse/rate limits and server-side replay verification. No user testing data or photos belong in the public repository.

## Controls
W/Up accelerate; S/Down/Space/right Shift brake; A/D or Left/Right steer; H horn. P/Esc pause Time Trial (unranked after pause). Finish all three checkpoints then cross the start/finish line in the correct direction. Time Trial countdown not included in lap time. Racing line colors now reflect target speed relative to maximum speed. The canvas preserves its 1440×900 aspect ratio inside the viewport with dedicated HUD space. Audio assistant is disabled in Time Trial but retained in Experiment. Experiment retains three practice runs, nine tests, nine evaluations and final feedback; CSV stays local, independent of leaderboard.

## Assets and source
See CREDITS.md. This version uses real uploaded samples (idle / mid / high crossfade, acceleration, start/shutdown, braking and tire squeal), supplied Porsche sprite, and Indonesian assistant clips. Unnecessary truck/motorcycle sounds and duplicate WAV/OGG variants are not shipped. The original user testing version v0.1.0 is kept separately in the UAS package; do not merge its records with the release experiment.

## Revision 4 — Fictional circuits

- Velocity Oval: original oval shape, 110 simulation-pixel road width.
- Apex Grand Circuit: adapted from the original Panjang circuit, rounded corners, 100 simulation-pixel road width.
- Titan Ridge Circuit: new long flowing layout, 100 simulation-pixel road width.
- New track IDs isolate leaderboard records from all older layouts. No database records are deleted. Old local records remain under their previous storage keys.
- Existing database: run `database/migration-r4.sql` before deployment. Fresh installation: `database/schema.sql`.
- Physics and audio code unchanged. Source indentation retained. Experiment: three practices, nine tests and nine reviews.
- Verification: Node syntax checks, sampled geometry and simulated checkpoints/finish. Actual browser driving and Supabase connection require manual testing.
