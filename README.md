# AVA Underwriting — V1.0.0 development foundation

**Draft only. Not a functioning underwriting application. Do not deploy.**

The repository contains no U&I PDF, extracted disease directory, questions, medical content, or rules. The customer UI supports multiple selection, conditional questions and result presentation through an injected authenticated service. No such customer service is configured, so the default flow stops with a clear unavailable message. No customer information is persisted or sent in that default flow. User and Admin entry requests fail closed; the bottom Admin control does not grant access.

A synthetic-only server-side matcher, an injected-service UI, a private table-extraction script, and a GAS sheet-schema helper are included; no customer endpoint or verified dataset is connected. They do not authenticate users, approve rules, process customer health data, or constitute a deployed backend.

The target is 1.0.0; the displayed version is explicitly marked as under development. PWA, release/forced-update lifecycle, accessibility verification, authoritative dataset, customer authorization, live integration and Admin are **not implemented**. This branch is not production-ready or AVA-integrated.

Run `python3 -m http.server 8000`, then open `http://localhost:8000`. Run synthetic tests with `node --test tests/*.test.cjs`. Run the extraction safety tests with `python3 -m unittest discover -s tests -p test_extract_tables.py` (requires PyMuPDF). Browser smoke checks: `python3 tests/browser_smoke.py` (requires Python Playwright and Chromium). Do not use real customer data while testing.

See `docs/STATUS.md` and `docs/SECURITY-ARCHITECTURE.md` for release blockers and proposed trust boundaries. Design System CSS files are a snapshot of the canonical AVA Platform sources as inspected for this work.
