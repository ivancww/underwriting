# Development and source verification status

Target: V1.0.0. This foundation is incomplete and is not authorized for deployment.

## Source extraction

The supplied U&I V22-2025.pdf has 285 physical pages. A local layout-text extraction produced nonempty text for every page and preserved physical page numbers. Its contents and a 43-item top-level index were stored outside this public repository as an **unverified** private review checkpoint. This is a raw extraction, not a complete structured bilingual disease directory or independently reviewed underwriting dataset. Index subentries, table columns, product-specific conditions, questions, exceptions and footnotes require structured transcription and page-by-page visual verification. PyMuPDF table detection found 142 candidate regions across 139 pages; this is not a coverage count or verification, and footnotes or merged cells may be missed. Four neighboring source pages were visually inspected; they do not establish verification of the full document. Zero source rules are approved or activated. This repository does not contain a copy, excerpts, disease names or source-specific rules.

## Prototype scope

- `engine/evaluator.cjs` and `engine/questions.cjs` are **synthetic-only, server-side prototypes**, not wired to the frontend, an endpoint, a Sheet or a GAS deployment. They implement conservative unknown/conflict and multiple-condition fallback behavior and conditional question filtering for synthetic examples. They do not establish clinical correctness, enforce identity or independently verify the reviewer fields. Date-based eligibility, safe authenticated input validation, product exceptions and full source semantics remain unimplemented.
- `ui/results.js` is an isolated results presentation prototype, not wired to the app. It renders two perspective cards inside a default-collapsed disclosure, resets the disclosure on a new assessment, and uses the Medical and Critical Illness frontend URLs found in the Platform registry. The rendered UI and live destinations have not been verified in a browser.
- `scripts/extract_tables.py` produces an unverified table-geometry checkpoint outside the repository. It does not derive or validate underwriting rules.
- `gas/Template.gs` contains an empty schema helper only. It adds ten empty header-only tabs to a blank Sheet after checking for collisions. It does not create or deploy a web app, enforce access, sync data, authorize admins, verify content, or ensure rollback if Sheet insertion fails. Never run against a production workbook or load confidential data without an approved secure architecture and explicit authorized processing.
- Automated tests use invented fixture data only; no source content or customer health data is present.

## Acceptance status

- PASS (static inspection): baseline repo/main, existing PR, AVA Platform Mother Rules, Design System and integration rules inspected; no machine-extracted or source-specific content intentionally added to repo.
- PASS (Node synthetic unit tests): isolated conditional visibility, preservation of hidden data exclusion, unknown values, invalid dates, product separation, unverified rules, overlap, conservative multiple-disease fallback, and isolated mock-DOM presentation behavior. Two Python tests check private-output boundaries. These are prototype tests, not browser QA or official underwriting certification.
- BLOCKED: complete structured disease directory, classifications, bilingual names, question/answer/branching, product outcomes, evidence, exceptions, page references and independent source verification. No source rule can be activated until it is independently verified.
- BLOCKED: disease search, multi-select, questionnaires, multi-condition/product evaluation, results, perspective cards and shortcuts. No verified dataset or secure service exists.
- BLOCKED: Admin functionality, official read/write authorization and Sheet synchronization. Requires the reviewed `ava-admin-session-v1` integration and a trusted private service. A query parameter is not authorization.
- BLOCKED: restricted Sheet/GAS setup and deployment; no approved secure execution environment or authorization for transferring derived confidential content to a backend has been established. The helper is an unexecuted template, not a complete GAS project.
- PASS: GitHub Actions synthetic Node checks for commit `6f4c953fcfb4e6ff4214dd928104e600e6e9a0e5` (push run 47749199675 and pull request run 47749201420). Always recheck the newest PR HEAD after further commits; Python extraction and browser checks are not part of this CI workflow.
- BLOCKED: browser QA. The local Chromium executable is absent; attempted Playwright installation was denied by the environment network proxy (HTTP 403); the cloud browser could not reach the local preview. The smoke script has not passed.
- BLOCKED: PWA, app-shell updates, forced-update gate, release notes/history, User Edit, verified live production destinations, physical devices, integration and production QA. No claim of compliance or deployability is made.

Required before release: full source verification by an authorized independent reviewer, complete secure service with customer and admin authorization, adversarial testing of all data flows and access controls, complete UI and rules logic, and all AVA integration and QA gates. Synthetic test data only.
