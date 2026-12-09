# AVA Underwriting — V1.0.0 development foundation

**Draft only. Not a functioning underwriting application. Do not deploy.**

The repository contains no U&I PDF or confidential source rules. The customer UI has a GAS adapter, and repository GAS supplies source-checked questions and simplified lookup labels without returning rule predicates, source text, exceptions or loading percentages. The owner selected public use; repeated queries can nevertheless reveal associations between questions and results. The code does not persist submitted answers. Do not treat this as a privacy audit or a confirmed statement about service-provider logs.

All 60 executable lookups in the existing restricted workbook are source-checked: 17 existing active and 43 newly staged but unlisted. Eleven structural chapter headings are reference-only. The owner's V3 deployment does not yet contain the new interfaces, and live Apps Script cross-origin transport has not been verified. Do not overwrite that deployment with this draft: its complete V3 source is not synchronized. Admin, User Edit and the server-managed release lifecycle remain incomplete.

The installable app shell caches only static application files. It never caches GAS requests, answers, questions, or results. Offline use can open the shell but cannot retrieve or evaluate disease information. A new service worker replaces the old app shell and reloads controlled pages, so in-progress answers held only in memory are lost. Change the cache version in `sw.js` for every app-shell release; a separately checked same-origin App release manifest controls update messaging and is deliberately unpublished in this draft. The manual worker cache label is not yet replaced by a deployment-generated shell revision.

Run `python3 -m http.server 3000`, then open `http://localhost:3000`. Run synthetic tests with `node --test tests/*.test.cjs`. Run the extraction safety tests with `python3 -m unittest discover -s tests -p test_extract_tables.py` (requires PyMuPDF). Browser smoke checks: `python3 tests/browser_smoke.py` and `python3 tests/pwa_smoke.py` (require Python Playwright and Chromium). Do not use real customer data while testing.

See `docs/STATUS.md` and `docs/SECURITY-ARCHITECTURE.md` for release blockers and proposed trust boundaries. Design System CSS files are a snapshot of the canonical AVA Platform sources as inspected for this work.
