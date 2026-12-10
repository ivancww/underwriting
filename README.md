# AVA Underwriting — V1.0.0 development foundation

**Draft only. Not approved for release.**

The repository contains no U&I PDF or confidential source rules. The customer UI has a GAS adapter, and repository GAS supplies source-checked questions and simplified lookup labels without returning rule predicates, source text, exceptions or loading percentages. The owner selected public use; repeated queries can nevertheless reveal associations between questions and results. The code does not persist submitted answers. Do not treat this as a privacy audit or a confirmed statement about service-provider logs.

All 60 executable lookup entries are active in the restricted workbook; 11 other rows are structural headings. The Owner reports installing the repository GAS; each live lookup passed one synthetic answer path. Deployed source identity and all rule branches were not independently verified. Normal lookup does not require Admin proof. Admin uses the browser-bound Platform session contract; production launch and owner-run write testing remain outstanding. User Edit can change the directory heading directly on the Frontstage and adjust text size, stored locally; it cannot edit official data.

The installable app shell caches only static files. GAS requests, questions, answers and outcomes are not cached. A new worker waits until a published newer release is explicitly accepted; in-progress assessment answers require confirmation before an update can discard them. Offline use can open the shell but cannot retrieve or evaluate information. The release manifest remains unpublished. Build staging assets with `node scripts/build_shell.mjs <output-directory>`; deployment must serve the generated directory.

Run `python3 -m http.server 3000`, then open `http://localhost:3000`. Run synthetic tests with `node --test tests/*.test.cjs`. Run the extraction safety tests with `python3 -m unittest discover -s tests -p test_extract_tables.py` (requires PyMuPDF). Browser smoke checks: `python3 tests/browser_smoke.py` and `python3 tests/pwa_smoke.py` (require Python Playwright and Chromium). Do not use real customer data while testing.

See `docs/STATUS.md` and `docs/SECURITY-ARCHITECTURE.md` for release blockers and proposed trust boundaries. Design System CSS files are a snapshot of the canonical AVA Platform sources as inspected for this work.

## Publication preparation

The Pages workflow is manual (`workflow_dispatch`) and restricted to `main`; merging alone does not publish the App. Once the Product Owner approves publication, configure GitHub Pages to use GitHub Actions and run the workflow from `main`. The build creates dated published release metadata only in its deployment artifact, removes the draft label from that artifact, and generates the shell revision. The repository's draft metadata remains unpublished. Confirm the deployed URL, entry routes, release metadata and update behavior before coordinating the separate Platform release.
