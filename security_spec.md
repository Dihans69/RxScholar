# RxScholar Phase 1 — Firestore & Storage Security Specification

## 1. Entities & Collections (13 Core Phase 1 Collections + Supporting Locks)
1. `users/{uid}`: End-user accounts (`role: 'user'`, `accountStatus`, `membership`, `preferences`, academic fields).
2. `adminProfiles/{uid}`: Admin & Super Admin records (`adminRole: 'admin' | 'super_admin'`, granular `permissions` map, `status`).
3. `educationalContent/{contentId}`: Curated notes, monographs, study guides (`status`: `draft | pending_review | published | archived`, `version`).
4. `researchPapers/{paperId}`: Indexed biomedical literature (`verificationStatus`, `accessType`, `publicationStatus`).
5. `researchTopics/{topicId}`: Active research ingestion topics (`isActive`, `category`, `searchQuery`).
6. `researchUpdates/{updateId}`: Pending/reviewed research discovery deltas (`status`).
7. `sourceRegistry/{sourceId}`: External scientific API sources registry (`isEnabled`, `requiresAPIKey`).
8. `researchJobs/{jobId}`: Research pipeline job telemetry (`status`, `jobType`, `processedItems`).
9. `contentReviews/{reviewId}`: Content approval & editorial review audit trail (`status`, `reviewerId`).
10. `contentVersions/{versionId}`: Immutable historical snapshots (`version`, `previousContent`, `changedBy`).
11. `adminAuditLogs/{logId}`: Immutable administrative & security audit trail (`actorUid`, `action`, `result`, `timestamp`).
12. `appSettings/{settingId}`: Global maintenance, registration, and feature flag settings (`global`).
13. `membershipPlans/{planId}`: Subscription & membership plan definitions (`price`, `currency`, `isActive`).
14. `systemLocks/{lockId}`: Backend-only transaction locks (e.g., `initialAdminBootstrap`).

## 2. Adversarial Threat Matrix (Dirty Dozen Attack Payloads)
1. **Unauthenticated PII Enumeration**: `list /users` or `get /users/{otherUid}` without auth -> **DENIED**.
2. **Self-Role Escalation on Signup**: `create /users/{uid}` with `role: 'admin'` or `role: 'super_admin'` -> **DENIED**.
3. **Self-Role Escalation on Profile Update**: `update /users/{uid}` changing `role` from `'user'` to `'super_admin'` -> **DENIED**.
4. **Membership Tampering**: `create` or `update /users/{uid}` modifying `membership.planId` or `accountStatus` -> **DENIED**.
5. **Direct Admin Profile Forgery**: `create` or `update /adminProfiles/{uid}` from client SDK (even by admin) -> **DENIED** (Cloud Functions Admin SDK only).
6. **Disabled Admin Bypass**: User retains cached custom claim token after `status` becomes `'disabled'` -> **DENIED** by rule checking `get(/databases/$(database)/documents/adminProfiles/$(request.auth.uid)).data.status == 'active'` AND backend token revocation.
7. **Unpublished Educational Content Leak**: Unauthenticated or standard user reading `educationalContent` where `status != 'published'` -> **DENIED**.
8. **Audit Log Forgery / Deletion**: Any client attempting `create`, `update`, or `delete` on `adminAuditLogs` -> **DENIED** (server Admin SDK only).
9. **Content Version Tampering**: Any client attempting `write` to `contentVersions` -> **DENIED**.
10. **Source Registry & Research Job Tampering**: Client writes to `sourceRegistry`, `researchJobs`, `researchUpdates`, `appSettings`, `membershipPlans`, or `systemLocks` -> **DENIED**.
11. **Arbitrary Path Traversal / Unbounded Storage Upload**: Uploading executable MIME types or >25MB files to Storage -> **DENIED** by `storage.rules`.
12. **Unclaimed Collection Wildcard**: Accessing unknown collections like `/secrets/{id}` -> **DENIED** by default-deny rule.
