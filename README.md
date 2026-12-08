# AVA Underwriting — V1.0.0 development foundation

**Draft only. Not a functioning underwriting application. Do not deploy.**

The repository contains no U&I PDF or confidential source rules. The customer UI now has a GAS adapter, and the repository GAS provides a public presentation-only lookup for source-checked, questionless entries where every outcome is individual assessment. It returns disease and product labels and the simplified result only; it rejects answers and does not return source rules or footnotes. The restricted workbook contains one such source-compared entry. The owner’s V3 deployment does not yet contain these new interfaces, so the live customer flow remains unavailable. No customer health information is required or transmitted for this limited lookup.

Other diseases and conditional questions remain unavailable until their source conversion and a suitable non-Admin confidentiality boundary are complete. The existing admin endpoint remains separate and protected; Admin, User Edit, PWA, release/forced-update lifecycle and live integration are incomplete. Do not deploy this draft over the owner’s V3 code: its complete source is not synchronized and live Apps Script transport has not been verified.

Run `python3 -m http.server 3000`, then open `http://localhost:3000`. Run synthetic tests with `node --test tests/*.test.cjs`. Run the extraction safety tests with `python3 -m unittest discover -s tests -p test_extract_tables.py` (requires PyMuPDF). Browser smoke checks: `python3 tests/browser_smoke.py` (requires Python Playwright and Chromium). Do not use real customer data while testing.

See `docs/STATUS.md` and `docs/SECURITY-ARCHITECTURE.md` for release blockers and proposed trust boundaries. Design System CSS files are a snapshot of the canonical AVA Platform sources as inspected for this work.
