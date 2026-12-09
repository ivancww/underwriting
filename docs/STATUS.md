# Development status

Target V1.0.0. This PR is a draft and is not ready to merge or deploy.

The restricted workbook covers all 60 executable lookups in the current catalogue: 17 original active and 43 source-checked staged/unlisted. Eleven other rows are structural headings. The newest source data, detailed rules, and raw PDFs remain restricted.

Repository GAS exposes normal `version`, `getDiseases`, `getQuestions` and `evaluate` interfaces with no Admin proof, and projects presentation questions and simplified outcomes only. Public access was selected by the Product Owner; repeated requests can reveal associations. The code does not persist answers, while service-provider logging has not been audited. Protected Admin status/directory reads are separate. Admin capability is not declared in AVA Platform. The Frontstage User entry allows only a nonclinical text-size preference to be previewed and saved on the current device.

The App supports multiple selections, conditional questions, simplified result cards and shortcuts. A service worker caches the static app shell only and automatically updates controlled pages when a new worker is installed. It does not cache disease data or responses. Offline assessments are unavailable; an update reload loses in-memory answers. The same-origin App release manifest and bounded prompt are code-only draft scaffolding and are not published. A restricted public-file allowlist build generates worker identity from shipped asset bytes. A real deployment still needs to serve that build, and publication, release management and AVA integration remain unfinished.

Local automated checks include Node and Python tests, Chromium responsive smoke checks, and local App/GAS flows against filtered snapshots from the actual workbook using synthetic answers. These do not establish live deployment, cross-origin transport, physical-device behavior, or the completeness and accuracy of all source conversion. The existing deployed V3 source has not been synchronized to the repository; do not overwrite the deployment with this draft. Live integration, security verification and final physical-device/browser QA remain required.
