# Running and deployment

## Windows

Install Node 22.12+ and optionally Python 3.11+. Double-click start.cmd. With dist present it only starts the loopback server. Otherwise it installs the locked npm dependencies if needed and builds the static site. Open http://127.0.0.1:4192/ and use Ctrl+C to stop. A fresh clone needs internet for dependency installation. Rebuild with `npm run build` after source changes.

Development uses `npm ci` then `npm run dev`. For tests run `npm test`, `python -m unittest discover -s tests`, `npm run build` and `npm run e2e`. Set `$env:PW_CHANNEL='chrome'` in PowerShell for an installed Chrome or install Playwright Chromium. The test server needs local port 4187. Set CAPTURE=1 only to update the screenshots. Test browser profiles are isolated.

## Public data

Run `python collector.py --discover` to review candidate announcements. Use `python collector.py --refresh --out candidate.local.json` to stage a snapshot and `npx --no-install tsx tests/validate.ts candidate.local.json` to validate it. A nonzero refresh result can still produce a candidate with cached records. Inspect errors and differences before replacing public/data.json. To update the working copy directly, run refresh.cmd or `python collector.py --refresh` followed by `npm run build`. Do not commit local exports.

## Static hosting

Vite uses relative asset and dataset paths. Serve only dist, preserving .mjs as JavaScript and JSON as application/json. No server-side collector is needed. The refresh workflow on main runs at 00:17, 06:17, 12:17 and 18:17 UTC or via Run workflow. Pushes build the checked-in snapshot. Scheduled and manual runs use python feeds.py and persist only the validated public data files. GitHub Actions publishes the dist artifact via Pages. A failed build keeps the previous deployment. GitHub may delay cron runs. The separate candidate workflow is build-only.
