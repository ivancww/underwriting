# AVA Underwriting — V1.0.0 development foundation

**Draft only. Not a functioning underwriting application. Do not deploy.**

The repository contains no U&I PDF, extracted disease directory, questions, medical content, or rules. The only implemented customer flow collects age and gender temporarily and then stops with a clear unavailable message. No customer information is persisted or sent. User and Admin entry requests fail closed; the bottom Admin control does not grant access.

Server-side synthetic-only prototypes and an empty GAS sheet-schema helper are included but are not connected to the app or any endpoint. They do not authenticate users, approve rules, process customer health data, or constitute a deployed backend.

The target is 1.0.0; the displayed version is explicitly marked as under development. PWA, release/forced-update lifecycle, accessibility verification, authoritative dataset, multi-disease flow, question engine, results and Admin are **not implemented**. This branch is not production-ready or AVA-integrated.

Run `python3 -m http.server 8000`, then open `http://localhost:8000`. Run synthetic tests with `node --test tests/*.test.cjs`. Browser smoke checks: `python3 tests/browser_smoke.py` (requires Python Playwright and Chromium). Do not use real customer data while testing.

See `docs/STATUS.md` and `docs/SECURITY-ARCHITECTURE.md` for release blockers and proposed trust boundaries. Design System CSS files are a snapshot of the canonical AVA Platform sources as inspected for this work.
