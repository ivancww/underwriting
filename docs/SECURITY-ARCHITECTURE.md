# Proposed trust boundaries — not implemented

## Confidential source

U&I source and derived content are sensitive. Keep the PDF, raw extraction, tables, page mappings, questions and outcomes out of this public repository, public URLs, public static assets, logs, service-worker caches, client storage and analytics. Source ownership and permission to process and provide derived material must be established before production provisioning. Authentication and purpose limitation must cover *customer* endpoints as well as admin: an unrestricted directory, questionnaire, or evaluation API could disclose proprietary material by enumeration. Do not assume a restricted Sheet makes a published Apps Script web app private.

## App and service

An authenticated, authorized server-side service should read a restricted versioned data store; evaluate in memory; return only minimum necessary questions and result; disable logging of request/response health information; prohibit caching; and enforce rate limits and authorization on every action. An App-only web API key, public URL, referrer, hidden UI or CORS is not an access boundary. Verify actual Google Apps Script identity, exposure, CORS and deployment behavior; use an appropriately authenticated backend instead of GAS if these requirements cannot be met. No frontend secret. No PDF download endpoint. No client-directed rule execution or bulk export. Careful threat modelling is needed because an authorized consumer can still reconstruct content over repeated requests.

Server-side Admin must meet `ava-admin-session-v1` including Platform session, app-bound one-time ticket, nonce, retained-opener proof, expiry, replay prevention and authorization on each official write. Admin entry is intentionally unavailable until the real Platform contract and backend have been inspected, implemented and tested. Production permissions, Sheet, GAS or deployments are not modified by this draft.

## Data schema proposal

The following Chinese worksheet names are proposed; no sheet has been created. Common metadata for each row: stable ID, source document version, PDF page, status (draft/verified/approved/active/retired), reviewer, review date and activation version. Each released dataset is immutable and auditable; validation checks referential integrity, missing sources, conflicting rules and approval before atomic activation/rollback.

| Worksheet | Additional fields (schema only) |
| --- | --- |
| 疾病分類 | category ID, Chinese/English names, ordering |
| 疾病目錄 | disease ID, category ID, Chinese/English names, aliases |
| 疾病提問 | question ID, disease ID, prompt, type, required condition, visibility condition |
| 提問選項 | option ID, question ID, display, value, ordering |
| 核保準則 | rule ID, disease ID, product ID, predicates, outcome ID, exception reference |
| 核保要求 | requirement ID, rule ID, evidence type and condition |
| 產品分類 | product ID, label, applicability |
| 醫生與核保角度 | disease ID, separately sourced and verified perspective content |
| 文件版本 | document version, internal source identifier, verification and activation state |
| 系統設定 | schema version, active version, operational settings; **never secrets** |

## Conservative evaluation

Use strict validation and three-valued predicates: unknown/missing is not false and never equals a normal finding. An unverified, conflicting, stale, unsupported or partially matching rule must not yield a definitive favorable decision. Evaluate each product independently. Never add, combine or infer multiple-condition outcomes without an explicitly verified rule. Return `需進一步核保評估` where data, eligibility, conflicts, combinations or verification are unresolved. Keep questions and outcomes linked to source page and revision internally. These are design requirements, not a claim that an engine exists.
