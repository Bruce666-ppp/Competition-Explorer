> Historical V1.0 notes. See [V1.1 status and limitations](V1.1_REPORT.md). The public site serves main/docs.

# Running and deployment

## Windows

Install Node 22.12+ and optionally Python 3.11+. Double-click start.cmd. With dist present it only starts the loopback server. Otherwise it installs the locked npm dependencies if needed and builds the static site. Open http://127.0.0.1:4192/ and use Ctrl+C to stop. A fresh clone needs internet for dependency installation. Rebuild with `npm run build` after source changes.

Development uses `npm ci` then `npm run dev`. For tests run `npm test`, `python -m unittest discover -s tests`, `npm run build` and `npm run e2e`. Set `$env:PW_CHANNEL='chrome'` in PowerShell for an installed Chrome or install Playwright Chromium. The test server needs local port 4187. Set CAPTURE=1 only to update the screenshots. Test browser profiles are isolated.

## Public data

Run `python collector.py --discover` to review candidate announcements. Use `python collector.py --refresh --out candidate.local.json` to stage a snapshot and `npx --no-install tsx tests/validate.ts candidate.local.json` to validate it. A nonzero refresh result can still produce a candidate with cached records. Inspect errors and differences before replacing public/data.json. To update the working copy directly, run refresh.cmd or `python collector.py --refresh` followed by `npm run build`. Do not commit local exports.

## Static hosting

Vite uses relative asset and dataset paths. Serve only dist, preserving .mjs as JavaScript and JSON as application/json. No server-side collector is needed. The Pages candidate workflow creates a downloadable build only. The refresh workflow generates a validated candidate, source health log and unreviewed leads. It flags partial source failures. The workflows request read-only repository access and exclude private repositories. No workflow is scheduled, deploys, pushes code or processes user documents.

After explicit publication approval, a repository owner could enable GitHub Pages, configure a reviewed deployment workflow for the static folder and verify the project subpath, worker, CSP, dataset, persistence and HTTPS. GitHub's manual trigger must be available on the default branch before relying on it. No merge, workflow run, Pages activation or production publication is part of this delivery.

See [manual trigger requirements](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) and [GitHub Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
