import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';

const PROJECT_ID = 'gen-lang-client-0960618204';
const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');

let testEnv: RulesTestEnvironment;

function getEmulatorHostAndPort() {
  const raw = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
  const [host, portStr] = raw.split(':');
  return { host: host || '127.0.0.1', port: Number(portStr) || 8080 };
}

describe('RxScholar Phase 1 Firestore Security Rules', () => {
  beforeAll(async () => {
    const { host, port } = getEmulatorHostAndPort();
    try {
      testEnv = await initializeTestEnvironment({
        projectId: PROJECT_ID,
        firestore: {
          host,
          port,
          rules: fs.readFileSync(RULES_PATH, 'utf8'),
        },
      });
    } catch (err: any) {
      throw new Error(
        `Firestore Emulator unreachable at ${host}:${port}. Start the Firebase Emulator Suite (` +
          `'firebase emulators:start --only firestore,auth') with Java JRE >= 11 installed before running 'npm run test:rules'. ` +
          `Original error: ${err?.message || err}`
      );
    }
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminDb = ctx.firestore();
      await setDoc(doc(adminDb, 'users', 'user_a'), {
        uid: 'user_a',
        email: 'usera@rxscholar.edu',
        displayName: 'Student A',
        role: 'user',
        accountStatus: 'active',
        membership: { planId: 'free', planName: 'Free', status: 'active' },
      });
      await setDoc(doc(adminDb, 'users', 'user_b'), {
        uid: 'user_b',
        email: 'userb@rxscholar.edu',
        displayName: 'Student B',
        role: 'user',
        accountStatus: 'active',
        membership: { planId: 'free', planName: 'Free', status: 'active' },
      });
      await setDoc(doc(adminDb, 'adminProfiles', 'super_uid'), {
        uid: 'super_uid',
        email: 'super@rxscholar.edu',
        displayName: 'Super Admin',
        adminRole: 'super_admin',
        status: 'active',
        permissions: {
          manageUsers: true,
          manageContent: true,
          manageEquipment: true,
          manageResearch: true,
          manageMemberships: true,
          manageSystemSettings: true,
          viewAuditLogs: true,
        },
      });
      await setDoc(doc(adminDb, 'adminProfiles', 'content_admin_uid'), {
        uid: 'content_admin_uid',
        email: 'editor@rxscholar.edu',
        displayName: 'Content Admin',
        adminRole: 'admin',
        status: 'active',
        permissions: {
          manageUsers: false,
          manageContent: true,
          manageEquipment: false,
          manageResearch: false,
          manageMemberships: false,
          manageSystemSettings: false,
          viewAuditLogs: false,
        },
      });
      await setDoc(doc(adminDb, 'educationalContent', 'pub_1'), {
        title: 'Beta-Blockers Overview',
        slug: 'beta-blockers-overview',
        category: 'Pharmacology',
        status: 'published',
        version: 1,
      });
      await setDoc(doc(adminDb, 'educationalContent', 'draft_1'), {
        title: 'Unpublished Draft',
        slug: 'unpublished-draft',
        category: 'Pharmacology',
        status: 'draft',
        version: 1,
      });
      await setDoc(doc(adminDb, 'researchPapers', 'paper_verified'), {
        title: 'Clinical Trial XYZ',
        verificationStatus: 'Verified',
      });
      await setDoc(doc(adminDb, 'researchPapers', 'paper_unverified'), {
        title: 'Unverified Preprint',
        verificationStatus: 'Unverified',
        publicationStatus: 'draft',
      });
      await setDoc(doc(adminDb, 'researchPapers', 'paper_rejected'), {
        title: 'Rejected Submission',
        verificationStatus: 'Verified',
        publicationStatus: 'rejected',
      });
      await setDoc(doc(adminDb, 'researchPapers', 'paper_pending_review'), {
        title: 'Pending Review Study',
        verificationStatus: 'Unverified',
        publicationStatus: 'pending_review',
      });
      await setDoc(doc(adminDb, 'researchPapers', 'paper_published'), {
        title: 'Published Pharmacokinetics Trial',
        verificationStatus: 'Verified',
        publicationStatus: 'published',
      });
      await setDoc(doc(adminDb, 'researchTopics', 'topic_active'), {
        topicName: 'Antimicrobial Stewardship',
        isActive: true,
      });
      await setDoc(doc(adminDb, 'researchTopics', 'topic_inactive'), {
        topicName: 'Internal Draft Topic',
        isActive: false,
      });
      await setDoc(doc(adminDb, 'appSettings', 'global'), {
        maintenanceMode: false,
        registrationEnabled: true,
        publicContentEnabled: true,
      });
      await setDoc(doc(adminDb, 'membershipPlans', 'plan_pro'), {
        name: 'Scholar Pro',
        price: 19,
        isActive: true,
      });
      await setDoc(doc(adminDb, 'membershipPlans', 'plan_hidden'), {
        name: 'Internal Tier',
        price: 99,
        isActive: false,
      });
      await setDoc(doc(adminDb, 'adminAuditLogs', 'log_1'), {
        actorUid: 'super_uid',
        action: 'TEST_EVENT',
        result: 'SUCCESS',
      });
      await setDoc(doc(adminDb, 'systemLocks', 'initialAdminBootstrap'), {
        locked: true,
      });
      await setDoc(doc(adminDb, 'integrationConfigs', 'gemini'), {
        integrationId: 'gemini',
        name: 'Google Gemini',
        category: 'AI Services',
        isEnabled: true,
      });
      await setDoc(doc(adminDb, 'integrationSecrets', 'gemini'), {
        integrationId: 'gemini',
        storageMode: 'encrypted_vault',
      });
    });
  });

  it('prevents unauthenticated reads and writes to protected user profiles', async () => {
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(unauthDb, 'users', 'user_a')));
    await assertFails(getDocs(collection(unauthDb, 'users')));
    await assertFails(
      setDoc(doc(unauthDb, 'users', 'new_uid'), {
        uid: 'new_uid',
        email: 'x@rxscholar.edu',
        role: 'user',
        accountStatus: 'active',
      })
    );
  });

  it('enforces least privilege on users collection and blocks privilege escalation', async () => {
    const userADb = testEnv.authenticatedContext('user_a').firestore();
    const newUserDb = testEnv.authenticatedContext('user_new').firestore();

    // Owner read succeeds; cross-user PII read fails
    await assertSucceeds(getDoc(doc(userADb, 'users', 'user_a')));
    await assertFails(getDoc(doc(userADb, 'users', 'user_b')));
    await assertFails(getDocs(collection(userADb, 'users')));

    // Safe new user self-creation succeeds; creating with role='admin' fails
    await assertSucceeds(
      setDoc(doc(newUserDb, 'users', 'user_new'), {
        uid: 'user_new',
        email: 'new@rxscholar.edu',
        role: 'user',
        accountStatus: 'active',
        membership: { planId: 'free', planName: 'Free', status: 'active' },
      })
    );
    const maliciousUserDb = testEnv.authenticatedContext('user_malicious').firestore();
    await assertFails(
      setDoc(doc(maliciousUserDb, 'users', 'user_malicious'), {
        uid: 'user_malicious',
        email: 'evil@rxscholar.edu',
        role: 'super_admin',
        accountStatus: 'active',
      })
    );

    // Safe profile field update succeeds; role/accountStatus/membership escalation fails
    await assertSucceeds(updateDoc(doc(userADb, 'users', 'user_a'), { displayName: 'Student A Updated' }));
    await assertFails(updateDoc(doc(userADb, 'users', 'user_a'), { role: 'admin' }));
    await assertFails(updateDoc(doc(userADb, 'users', 'user_a'), { accountStatus: 'suspended' }));
    await assertFails(
      updateDoc(doc(userADb, 'users', 'user_a'), {
        membership: { planId: 'pro', planName: 'Pro', status: 'active' },
      })
    );
    await assertFails(deleteDoc(doc(userADb, 'users', 'user_a')));
  });

  it('locks adminProfiles writes to Admin SDK only and restricts reads by role', async () => {
    const userADb = testEnv.authenticatedContext('user_a').firestore();
    const contentAdminDb = testEnv
      .authenticatedContext('content_admin_uid', { admin: true })
      .firestore();
    const superDb = testEnv
      .authenticatedContext('super_uid', { admin: true, superAdmin: true })
      .firestore();

    await assertFails(getDoc(doc(userADb, 'adminProfiles', 'super_uid')));
    await assertSucceeds(getDoc(doc(contentAdminDb, 'adminProfiles', 'content_admin_uid')));
    await assertFails(getDoc(doc(contentAdminDb, 'adminProfiles', 'super_uid')));
    await assertSucceeds(getDocs(collection(superDb, 'adminProfiles')));

    // Direct client mutation denied even for Super Admin
    await assertFails(
      updateDoc(doc(superDb, 'adminProfiles', 'content_admin_uid'), { adminRole: 'super_admin' })
    );
    await assertFails(deleteDoc(doc(superDb, 'adminProfiles', 'content_admin_uid')));
  });

  it('enforces publication visibility and content permission boundaries on educationalContent', async () => {
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const userADb = testEnv.authenticatedContext('user_a').firestore();
    const contentAdminDb = testEnv
      .authenticatedContext('content_admin_uid', { admin: true })
      .firestore();
    const superDb = testEnv
      .authenticatedContext('super_uid', { admin: true, superAdmin: true })
      .firestore();

    await assertSucceeds(getDoc(doc(unauthDb, 'educationalContent', 'pub_1')));
    await assertFails(getDoc(doc(unauthDb, 'educationalContent', 'draft_1')));
    await assertFails(getDoc(doc(userADb, 'educationalContent', 'draft_1')));
    await assertSucceeds(getDoc(doc(contentAdminDb, 'educationalContent', 'draft_1')));

    await assertFails(
      setDoc(doc(userADb, 'educationalContent', 'user_hack'), {
        title: 'Hack',
        slug: 'hack',
        category: 'Pharmacology',
        status: 'published',
        version: 1,
      })
    );
    await assertSucceeds(
      setDoc(doc(contentAdminDb, 'educationalContent', 'draft_2'), {
        title: 'Pharmacokinetics Guide',
        slug: 'pk-guide',
        category: 'Pharmacology',
        status: 'draft',
        version: 1,
      })
    );

    // Only Super Admin may delete educational content directly
    await assertFails(deleteDoc(doc(contentAdminDb, 'educationalContent', 'draft_1')));
    await assertSucceeds(deleteDoc(doc(superDb, 'educationalContent', 'draft_1')));
  });

  it('protects research collections, backend-only audit logs, settings, plans, and systemLocks', async () => {
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const contentAdminDb = testEnv
      .authenticatedContext('content_admin_uid', { admin: true })
      .firestore();
    const superDb = testEnv
      .authenticatedContext('super_uid', { admin: true, superAdmin: true })
      .firestore();

    // researchPapers & researchTopics
    await assertSucceeds(getDoc(doc(unauthDb, 'researchPapers', 'paper_verified')));
    await assertSucceeds(getDoc(doc(unauthDb, 'researchPapers', 'paper_published')));
    await assertFails(getDoc(doc(unauthDb, 'researchPapers', 'paper_unverified')));
    await assertFails(getDoc(doc(unauthDb, 'researchPapers', 'paper_rejected')));
    await assertFails(getDoc(doc(unauthDb, 'researchPapers', 'paper_pending_review')));
    await assertSucceeds(getDoc(doc(superDb, 'researchPapers', 'paper_pending_review')));
    await assertSucceeds(getDoc(doc(superDb, 'researchPapers', 'paper_rejected')));
    await assertSucceeds(getDoc(doc(unauthDb, 'researchTopics', 'topic_active')));
    await assertFails(getDoc(doc(unauthDb, 'researchTopics', 'topic_inactive')));
    await assertFails(
      setDoc(doc(contentAdminDb, 'researchPapers', 'paper_3'), {
        title: 'Unauthorized',
        verificationStatus: 'Unverified',
      })
    );
    await assertSucceeds(
      setDoc(doc(superDb, 'researchPapers', 'paper_3'), {
        title: 'Authorized',
        verificationStatus: 'Unverified',
        publicationStatus: 'draft',
      })
    );

    // Backend-only pipeline, reviews, versions, auditLogs, appSettings, membershipPlans, systemLocks
    await assertFails(getDoc(doc(contentAdminDb, 'adminAuditLogs', 'log_1')));
    await assertSucceeds(getDoc(doc(superDb, 'adminAuditLogs', 'log_1')));
    await assertFails(setDoc(doc(superDb, 'adminAuditLogs', 'log_forged'), { action: 'FORGED' }));

    await assertSucceeds(getDoc(doc(unauthDb, 'appSettings', 'global')));
    await assertFails(updateDoc(doc(superDb, 'appSettings', 'global'), { maintenanceMode: true }));

    await assertSucceeds(getDoc(doc(unauthDb, 'membershipPlans', 'plan_pro')));
    await assertFails(getDoc(doc(unauthDb, 'membershipPlans', 'plan_hidden')));
    await assertFails(setDoc(doc(superDb, 'membershipPlans', 'plan_x'), { name: 'Free Override' }));

    await assertFails(getDoc(doc(superDb, 'systemLocks', 'initialAdminBootstrap')));
    await assertFails(setDoc(doc(superDb, 'systemLocks', 'initialAdminBootstrap'), { locked: false }));
  });

  it('restricts integrationConfigs reads to authorized admins and locks integrationSecrets completely from clients', async () => {
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const userADb = testEnv.authenticatedContext('user_a').firestore();
    const contentAdminDb = testEnv
      .authenticatedContext('content_admin_uid', { admin: true })
      .firestore();
    const superDb = testEnv
      .authenticatedContext('super_uid', { admin: true, superAdmin: true })
      .firestore();

    await assertFails(getDoc(doc(unauthDb, 'integrationConfigs', 'gemini')));
    await assertFails(getDoc(doc(userADb, 'integrationConfigs', 'gemini')));
    await assertFails(getDoc(doc(contentAdminDb, 'integrationConfigs', 'gemini')));
    await assertSucceeds(getDoc(doc(superDb, 'integrationConfigs', 'gemini')));

    // Direct client writes to integrationConfigs are blocked (Cloud Functions v2 / Admin SDK only)
    await assertFails(
      updateDoc(doc(superDb, 'integrationConfigs', 'gemini'), { isEnabled: false })
    );

    // Server-only encrypted vault is completely unreadable and unwritable from any client
    await assertFails(getDoc(doc(superDb, 'integrationSecrets', 'gemini')));
    await assertFails(setDoc(doc(superDb, 'integrationSecrets', 'gemini'), { apiKey: 'leak' }));
  });

  it('enforces ownership, publication boundaries, and admin config security on AI Pharmacy Notes', async () => {
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const userADb = testEnv.authenticatedContext('user_a').firestore();
    const userBDb = testEnv.authenticatedContext('user_b').firestore();
    const superDb = testEnv.authenticatedContext('super_uid', { admin: true, superAdmin: true }).firestore();

    // User A creates a private pharmacy note; User B cannot read or tamper with it
    await assertSucceeds(
      setDoc(doc(userADb, 'pharmacyNotes', 'pnote_1'), {
        id: 'pnote_1',
        ownerId: 'user_a',
        title: 'Liposomal NDDS Notes',
        publicationStatus: 'private',
      })
    );
    await assertFails(getDoc(doc(userBDb, 'pharmacyNotes', 'pnote_1')));
    await assertFails(getDoc(doc(unauthDb, 'pharmacyNotes', 'pnote_1')));

    // User A cannot self-publish a note directly
    await assertFails(
      updateDoc(doc(userADb, 'pharmacyNotes', 'pnote_1'), { publicationStatus: 'published' })
    );

    // Super Admin can publish and unauthenticated/User B can then read
    await assertSucceeds(
      updateDoc(doc(superDb, 'pharmacyNotes', 'pnote_1'), { publicationStatus: 'published' })
    );
    await assertSucceeds(getDoc(doc(unauthDb, 'pharmacyNotes', 'pnote_1')));
    await assertSucceeds(getDoc(doc(userBDb, 'pharmacyNotes', 'pnote_1')));

    // Custom syllabus cannot be marked isApprovedPublicTemplate by a student
    await assertFails(
      setDoc(doc(userADb, 'pharmacyUserSyllabi', 'usyl_evil'), {
        id: 'usyl_evil',
        ownerId: 'user_a',
        title: 'Fake Official Syllabus',
        isApprovedPublicTemplate: true,
      })
    );

    // Server-only AI usage logs and prompts block direct client writes
    await assertFails(
      setDoc(doc(userADb, 'pharmacyUsageLogs', 'log_fake'), { ownerId: 'user_a', totalTokens: 0 })
    );
    await assertFails(
      setDoc(doc(superDb, 'pharmacyPromptTemplates', 'prompt_hack'), { id: 'prompt_hack', systemInstruction: 'x' })
    );
  });
});

