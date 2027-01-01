> Historical V1.0 notes. See [V1.1 status and limitations](V1.1_REPORT.md). The public site serves main/docs.

# Verification report · 2026-12-30

Windows, Node 26.13.1, Python 3.12.16, Chrome 159.0.8154.113, Vite 7.3.8. See [reproduction steps](DEPLOYMENT.md). The browser suite uses a fixed UTC clock on the snapshot date and fresh local browser contexts.

| Check | Observed outcome |
| --- | --- |
| npm run build | Passed strict TS, Zod snapshot validation and static Vite build. 11 events, 18 tracks |
| npm test | 30 passed, 0 failed. Rules, aliases, retrieval, evidence, dates, annual editions, costs, travel, project restrictions, combined filters |
| python -m unittest discover -s tests | 6 passed. Validation, private URLs, redirect bounds, fictional failure preserving cache, rule candidates, inert HTML and discovery |
| Playwright in installed Chrome | 7 passed in 9.7 s in the final recorded run |
| Separate loopback smoke test | Landing page loaded 15 visible tracks. An out-of-scope server path returned 404 |
| Live public GitHub request | Owner/repository metadata and README both returned HTTP 200. Candidate terms appeared in the project form |
| Live source checks | Eight tracks verified automatically across three sources. MLH returned 400. Discovery returned seven review candidates |
| npm run bench | Completed. [Methods and measured values](MATCHING_EVALUATION.md) |

## Browser coverage

1. Desktop and 390 px mobile captures, viewport overflow, traditional Chinese and English switching.
2. Fictional personal profile, domains and roles, combined region and eligibility filters, official-link navigation, bookmark and persistent status. The external destination was intercepted in the test. The source page was separately fetched during collection.
3. New project with generated text PDF, keyword/domain review, CHI matches, algorithm disclosure, task creation, saving and completion after reload.
4. Four tracks in one FOSDEM dialog, two distinct expired deadlines and one saved volunteer role.
5. Profile duplication and deletion, project duplication, backup, clearing and restoration.
6. Minimal Office XML archives with notes, TXT, Markdown, JSON, inert HTML, blank PDF warning, malformed PDF, malformed DOCX and unsupported file handling.
7. Intercepted GitHub responses, missing README, simulated network failure and unsafe URL fallback.

The seven supported text-bearing fixture formats yielded expected terms in 7/7 cases, including the PDF workflow. The blank PDF checks the no-text heuristic. It is not a corpus of real scans. Minimal PPTX/DOCX ZIP fixtures exercise the target XML paths, not full Office fidelity. No genuine private project document was used.

Build warnings concern Zod annotation removal and large client chunks. The main bundle is about 643 kB gzip including multilingual conversion tables. Document parsing and the PDF worker are lazy loaded.

Not executed on Firefox, Safari, physical phones, a clean Windows installation or GitHub Actions. No hosted end-to-end, accessibility audit, authoritative eligibility review or production deployment. The Node loopback server was tested directly. The interactive batch wrappers and all third-party registration destinations were not independently exercised.
