# Development status

Target V1.0.0. This PR is a draft and is not ready to merge or deploy.

The restricted workbook contains source-checked information for a subset of the original PDF. At the latest read on 9 December 2026, 15 directory entries and 185 lookup rows were active; 56 directory entries, 148 draft rows and 30 previously compared rows remained inactive. These counts describe entries and rows, not the number of whole PDF chapters completed. Original source text and detailed lookup rules stay in the restricted workbook.

Repository GAS exposes normal `version`, `getDiseases`, `getQuestions` and `evaluate` interfaces with no Admin proof, and projects presentation questions and simplified outcomes only. Public access was selected by the Product Owner; repeated requests can reveal associations. The code does not persist answers, while service-provider logging has not been audited. Protected Admin status and directory reads are separate; Admin write functionality and User Edit remain incomplete.

The App supports multiple selections, conditional questions, simplified result cards and shortcuts. A service worker caches the static app shell only and automatically updates controlled pages when a new worker is installed. It does not cache disease data or responses. Offline assessments are unavailable; an update reload loses in-memory answers. The server-managed minimum version gate, complete release management and full AVA integration remain unfinished.

Local automated checks include Node and Python tests, Chromium responsive smoke checks, and local App/GAS flows against filtered snapshots from the actual workbook using synthetic answers. These do not establish live deployment, cross-origin transport, physical-device behavior, or the completeness and accuracy of all source conversion. The existing deployed V3 source has not been synchronized to the repository; do not overwrite the deployment with this draft. More PDF conversion, live integration, security verification and final QA remain required.
