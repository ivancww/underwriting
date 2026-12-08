# AVA Underwriting — V1.0.0 development foundation

**Draft only. Not a functioning underwriting application. Do not deploy.**

The repository contains no U&I PDF or confidential source rules. The customer UI has a GAS adapter, and repository GAS supplies source-checked questions and simplified lookup labels without returning rule predicates, source text, exceptions or loading percentages. The owner selected public use; repeated queries can nevertheless reveal associations between questions and results. The code does not persist submitted answers. Do not treat this as a privacy audit or a confirmed statement about service-provider logs.

The restricted workbook contains a small source-checked subset; the remaining PDF conversion is incomplete. The owner's V3 deployment does not yet contain the new interfaces, and live Apps Script cross-origin transport has not been verified. Do not overwrite that deployment with this draft: its complete V3 source is not synchronized. Admin, User Edit, PWA and release/forced-update lifecycle remain incomplete.

Run `python3 -m http.server 3000`, then open `http://localhost:3000`. Run synthetic tests with `node --test tests/*.test.cjs`. Run the extraction safety tests with `python3 -m unittest discover -s tests -p test_extract_tables.py` (requires PyMuPDF). Browser smoke checks: `python3 tests/browser_smoke.py` (requires Python Playwright and Chromium). Do not use real customer data while testing.

See `docs/STATUS.md` and `docs/SECURITY-ARCHITECTURE.md` for release blockers and proposed trust boundaries. Design System CSS files are a snapshot of the canonical AVA Platform sources as inspected for this work.
