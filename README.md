# RxScholar — Pharmacy Education & Research Intelligence Platform

RxScholar combines a pharmacy curriculum workspace (3D Lab, Medicinal Chemistry Synthesis Studio, Pharmacology Notes, MCQ Question Bank, Syllabus Explorer, Community Q&A, Presentation Studio, Offline PWA Caching, and Admin Governance Console) with a **Firebase Phase 1 Backend** built on Firebase Authentication, Cloud Firestore, Cloud Functions v2, Firebase Storage, and Firebase App Check.

---

## Architecture Overview (Phase 1)

| Layer | Implementation | Key Files |
| :--- | :--- | :--- |
| **Client Firebase SDK** | Singleton app, Auth, Firestore (`experimentalForceLongPolling`), Storage, Cloud Functions (`us-central1`), optional App Check & Emulator binding | `src/firebase/config.ts`, `src/firebase/collections.ts`, `src/firebase/cloudFunctionsClient.ts` |
| **User Authentication** | Firebase Email/Password & Google Sign-In (`AuthContext`) + server-verified `updateLastLogin` suspension check | `src/context/AuthContext.tsx`, `src/components/auth/AuthModal.tsx` |
| **Admin RBAC & Console** | Firebase Admin Authentication (Custom Claims `admin` / `superAdmin` + `adminProfiles` verification), initial Super Admin bootstrapper, live Firestore metrics, Admin/User/Audit managers | `src/services/adminAuthService.ts`, `src/components/admin/AdminLoginView.tsx`, `src/components/admin/AdminDashboard.tsx`, `src/components/admin/AdminAccountManager.tsx`, `src/components/admin/AdminUserManager.tsx`, `src/components/admin/AdminSecurityActivityLog.tsx`, `src/components/admin/AdminOverview.tsx` |
| **Cloud Functions v2** | Strict server-side authorization (`requireAuthenticated`, `requireAdmin`, `requireSuperAdmin`), Secret Manager bootstrap, immutable version snapshots, sanitized audit logs | `functions/src/index.ts`, `functions/src/firebaseAdmin.ts`, `functions/src/authGuards.ts`, `functions/src/authTriggers.ts`, `functions/src/adminManagement.ts`, `functions/src/userManagement.ts`, `functions/src/educationalContent.ts`, `functions/src/dashboard.ts`, `functions/src/auditLogger.ts` |
| **Security & Storage** | Least-privilege Firestore rules across all 13 Phase 1 collections + existing modules, composite indexes, Storage rules | `firestore.rules`, `firestore.indexes.json`, `storage.rules`, `security_spec.md` |

---

## Firebase Project Configuration

- **Firebase Project ID**: `gen-lang-client-0960618204` (`.firebaserc`)
- **Named Firestore Database ID**: `ai-studio-rxscholar-fc70c43d-facd-4369-8cf1-017b270735b5` (`firebase-applet-config.json` and `firebase.json`)
- **Cloud Storage Bucket**: `gen-lang-client-0960618204.firebasestorage.app`
- **Cloud Functions Region**: `us-central1`

Both the client SDK (`src/firebase/config.ts`) and the Firebase Admin SDK (`functions/src/firebaseAdmin.ts`) initialize a single centralized Firebase app bound explicitly to the named Firestore database ID.

---

## Firestore Database Collections (Phase 1)

1. `users` — User profile, role (`user`), `accountStatus`, `membership`, `preferences`, timestamps
2. `adminProfiles` — Admin role (`admin` | `super_admin`), granular permissions (`manageUsers`, `manageContent`, `manageEquipment`, `manageResearch`, `manageMemberships`, `manageSystemSettings`, `viewAuditLogs`), `status`, `createdBy`
3. `educationalContent` — Curriculum notes, monographs, guides, difficulty, references, publication workflow status, `version`
4. `researchPapers` — Metadata, DOI/PMID/PMC identifiers, AI summaries, verification status
5. `researchTopics` — Tracked therapeutic/pharmaceutical topics, keywords, queries, update cadence
6. `researchUpdates` — Queued research updates pending editorial review
7. `sourceRegistry` — External scientific API source health & toggle registry
8. `researchJobs` — Ingestion/verification background job tracking
9. `contentReviews` — Editorial submission & approval records
10. `contentVersions` — Immutable previous-version snapshots recorded on every `updateEducationalContent`
11. `adminAuditLogs` — Tamper-resistant server-written audit trail with sensitive key redaction
12. `appSettings` — Global platform switches (`maintenanceMode`, `registrationEnabled`, `publicContentEnabled`, `featureFlags`)
13. `membershipPlans` — Active subscription plan definitions (`price`, `currency`, `durationDays`, `features`)

---

## Required Firebase Console & Secret Manager Setup

Before deploying or running against live Firebase project `gen-lang-client-0960618204`, complete the following Console steps:

1. **Firebase Authentication Providers**
   - Go to **Firebase Console → Authentication → Sign-in method**.
   - Enable **Email/Password** authentication.
   - Verify **Google** sign-in is enabled and confirm your authorized domains include `localhost`, `127.0.0.1`, and your production Run/Hosting domain.
2. **Cloud Firestore & Storage**
   - Confirm named Firestore database `ai-studio-rxscholar-fc70c43d-facd-4369-8cf1-017b270735b5` is active in **Native mode**.
   - Confirm Cloud Storage bucket `gen-lang-client-0960618204.firebasestorage.app` is initialized.
3. **Firebase App Check (reCAPTCHA v3)**
   - Register the web app under **Firebase Console → App Check** with **reCAPTCHA v3**.
   - Add the generated Site Key to `firebase-applet-config.json` (`"recaptchaSiteKey"`) or `VITE_FIREBASE_APP_CHECK_SITE_KEY`.
   - Once verified in staging, enable `ENFORCE_APP_CHECK=true` for production Cloud Functions.
4. **Firebase Blaze Plan & Secret Manager (for Cloud Functions v2)**
   - Cloud Functions v2 & Cloud Secret Manager require the Firebase **Blaze (pay-as-you-go)** billing plan.
   - Set the required secrets using the Firebase CLI:
     ```bash
     firebase use gen-lang-client-0960618204
     firebase functions:secrets:set ADMIN_BOOTSTRAP_SECRET
     firebase functions:secrets:set GEMINI_API_KEY
     firebase functions:secrets:set NCBI_API_KEY
     ```
   - *(Optional)* Set `ADMIN_BOOTSTRAP_EMAIL` in Cloud Functions environment config if you want to restrict initial bootstrap to one specific email address.

---

## Initial Super Admin Bootstrap Procedure

RxScholar never ships with hardcoded admin passwords or secrets. To create the first Firebase Super Admin after deploying Cloud Functions:

1. Create or sign in with your intended Super Admin Firebase Auth email/password user (e.g., via Firebase Auth Sign-Up or Firebase Console → Authentication → Add user).
2. Open the RxScholar **Admin Console** login screen and ensure **Firebase Admin** mode is selected.
3. Expand **"First-Time Setup: Initial Super Admin Bootstrap"**, enter your Firebase Auth email/password, display name, and the `ADMIN_BOOTSTRAP_SECRET` value stored in Secret Manager, and complete the security challenge.
4. `bootstrapInitialAdmin` verifies the secret using constant-time comparison, atomically writes `systemLocks/initialAdminBootstrap` inside a Firestore transaction, creates `adminProfiles/{uid}`, and sets `{ admin: true, superAdmin: true }` custom claims. Subsequent bootstrap calls are permanently rejected.

---

## Local Development & Firebase Emulator Suite

### Prerequisites
- Node.js 20+
- Java JRE 11+ (required locally by `firebase emulators:start` for Firestore & Auth Emulators)
- Firebase CLI (`npm i -g firebase-tools`)

### Run Locally
```bash
# 1. Install frontend & server dependencies
npm install

# 2. Install Cloud Functions dependencies & build TypeScript
npm --prefix functions install
npm --prefix functions run build

# 3. (Optional) Start Firebase Emulators (Auth:9099, Firestore:8080, Functions:5001, Storage:9199, UI:4000)
firebase emulators:start

# 4. Run RxScholar Vite + Express server (port 3000)
# Set VITE_USE_FIREBASE_EMULATOR="true" in .env to bind the frontend SDKs to local emulators
npm run dev
```

---

## Automated Verification & Tests

```bash
# TypeScript check & Vite/Express production build
npm run lint
npm run build

# Cloud Functions TypeScript compilation
npm --prefix functions run build

# Cloud Functions v2 security, RBAC, versioning, dashboard & audit unit suite
npm test

# Lint firestore.rules using @firebase/eslint-plugin-security-rules
npm run lint:rules

# Firestore Security Rules live emulator integration tests (requires Java JRE >= 11 + running Firestore emulator on port 8080)
firebase emulators:exec --only firestore,auth "npm run test:rules"
```

---

## Deployment Checklist

```bash
# 1. Build Cloud Functions
npm --prefix functions run build

# 2. Deploy Firestore rules, composite indexes, Storage rules, and Cloud Functions v2
firebase use gen-lang-client-0960618204
firebase deploy --only firestore:rules,firestore:indexes,storage,functions

# 3. Build web application for production
npm run build
npm start
```

---

## Centralized External Integrations & API Configuration Manager (`Settings → API & Integrations`)

RxScholar includes a centralized **External Integrations & API Configuration Manager** inside the Admin Panel (`Settings → API & Integrations`) backed by Cloud Functions v2, a server-only encrypted secret vault (`integrationSecrets`), and an Express runtime bridge (`src/server/integrationConfigService.ts`) with versioned TTL caching.

### Supported Categories (9) & Initial Integrations (13)

- **Categories**: `AI Services`, `Research Databases`, `Pharmaceutical Databases`, `Authentication Services`, `Cloud Services`, `Payment Gateways`, `Email and Notification Services`, `Analytics Services`, `Other External APIs`.
- **Pre-seeded Services**: Google Gemini, Firebase Core & Auth, PubMed / NCBI E-Utilities, Crossref, OpenAlex, Europe PMC, PubChem, UniProt, RCSB Protein Data Bank, EMBL-EBI ChEMBL, Razorpay Payments, Email & Notification Provider, and Firebase Cloud Storage — plus custom integrations creatable directly from the Admin UI.

### Firestore Collections & Secret Storage Security

1. `integrationConfigs`: Stores non-secret metadata, public configuration (`projectId`, `applicationId`, `modelName`, `endpoint`, `senderId`, `bucketName`, `email`, `toolName`), masked secret previews (`••••••••1234`), and connection probe timestamps (`lastSuccessfulConnection`, `lastFailedConnection`, `lastErrorCode`). Readable only by admins with `manageIntegrations` or `superAdmin`; client writes are blocked (`if false`).
2. `integrationSecrets`: Server-only collection (`allow read, write: if false;`) storing AES-256-GCM encrypted credentials (`INTEGRATION_MASTER_KEY`) and Secret Manager resource references. Full secret values are never returned to the frontend after saving and are redacted from `adminAuditLogs`.

### Secret Manager & IAM Roles (Optional GCP Secret Manager Mode)

- In production Cloud Functions v2, `functions/src/integrationVault.ts` automatically stores secret versions in Google Cloud Secret Manager (`projects/{projectId}/secrets/rxscholar_int_{id}_{field}`) when the Cloud Functions service account has `roles/secretmanager.admin` and `roles/secretmanager.secretAccessor`, and transparently falls back to the AES-256-GCM encrypted server-only vault (`INTEGRATION_MASTER_KEY`) when running locally or without Secret Manager IAM.
- Configure the master encryption secret in Firebase CLI when deploying:
  ```bash
  firebase functions:secrets:set INTEGRATION_MASTER_KEY
  ```

### Integration Cloud Functions v2 & Permissions

- Permissions: `manageIntegrations` (view, create, edit public config, enable/disable, test connections) and `manageIntegrationSecrets` / `superAdmin` (rotate/replace secrets and delete integrations).
- Exported Callables: `getIntegrationList`, `createIntegration`, `updateIntegration`, `updateIntegrationSecret`, `deleteIntegration`, `toggleIntegration`, `testIntegrationConnection`, `getIntegrationStatus`.

