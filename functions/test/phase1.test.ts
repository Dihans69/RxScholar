import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * In-memory stateful Firestore + Firebase Auth Admin harness to exercise
 * actual RxScholar Phase 1 Cloud Functions v2 handlers (.run) end-to-end.
 */
const {
  memStore,
  authUsers,
  getCollectionMap,
  mockAdminDb,
  mockAdminAuth,
  SERVER_TS_SENTINEL,
  nextTimestamp,
  resetMocks,
} = vi.hoisted(() => {
  type StoreRecord = Record<string, any>;

  const memStore = new Map<string, Map<string, StoreRecord>>();
  const authUsers = new Map<
    string,
    {
      uid: string;
      email: string;
      displayName: string;
      photoURL?: string | null;
      disabled: boolean;
      customClaims: Record<string, any>;
      revokedCount: number;
    }
  >();
  let idCounter = 1;
  let tsTick = 1_700_000_000_000;

  function nextTimestamp() {
    tsTick += 1000;
    const d = new Date(tsTick);
    return {
      seconds: Math.floor(tsTick / 1000),
      nanoseconds: 0,
      toDate: () => d,
      toMillis: () => tsTick,
    };
  }

  const SERVER_TS_SENTINEL = { __isServerTimestamp: true };

  function materializeValues(obj: any): any {
    if (obj === SERVER_TS_SENTINEL) return nextTimestamp();
    if (Array.isArray(obj)) return obj.map(materializeValues);
    if (obj && typeof obj === 'object' && !(obj instanceof Date) && typeof obj.toDate !== 'function') {
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(obj)) {
        if (v !== undefined) out[k] = materializeValues(v);
      }
      return out;
    }
    return obj;
  }

  function getCollectionMap(name: string): Map<string, StoreRecord> {
    if (!memStore.has(name)) memStore.set(name, new Map());
    return memStore.get(name)!;
  }

  function compareValues(a: any, b: any): number {
    const norm = (v: any): number | string => {
      if (v === null || v === undefined) return 0;
      if (typeof v?.toMillis === 'function') return v.toMillis();
      if (typeof v?.toDate === 'function') return v.toDate().getTime();
      if (typeof v === 'number') return v;
      return String(v);
    };
    const na = norm(a);
    const nb = norm(b);
    if (na < nb) return -1;
    if (na > nb) return 1;
    return 0;
  }

  function makeDocRef(colName: string, docId: string) {
    return {
      id: docId,
      path: `${colName}/${docId}`,
      async get() {
        const data = getCollectionMap(colName).get(docId);
        return {
          id: docId,
          exists: data !== undefined,
          ref: makeDocRef(colName, docId),
          data: () => (data ? { ...data } : undefined),
        };
      },
      async set(data: StoreRecord, opts?: { merge?: boolean }) {
        const col = getCollectionMap(colName);
        const materialized = materializeValues(data);
        if (opts?.merge && col.has(docId)) {
          col.set(docId, { ...col.get(docId)!, ...materialized });
        } else {
          col.set(docId, materialized);
        }
      },
      async update(patch: StoreRecord) {
        const col = getCollectionMap(colName);
        if (!col.has(docId)) throw new Error(`Document ${colName}/${docId} does not exist`);
        const materialized = materializeValues(patch);
        col.set(docId, { ...col.get(docId)!, ...materialized });
      },
      async delete() {
        getCollectionMap(colName).delete(docId);
      },
    };
  }

  function makeQuery(
    colName: string,
    filters: Array<{ field: string; op: string; val: any }> = [],
    orderSpec: { field: string; dir: 'asc' | 'desc' } | null = null,
    afterId: string | null = null,
    limitCount: number | null = null
  ) {
    const exec = () => {
      const col = getCollectionMap(colName);
      let entries = Array.from(col.entries()).map(([id, data]) => ({ id, data }));
      for (const f of filters) {
        entries = entries.filter((e) => {
          const v = e.data[f.field];
          if (f.op === '==') return v === f.val;
          return true;
        });
      }
      if (orderSpec) {
        entries.sort((a, b) => {
          const cmp = compareValues(a.data[orderSpec.field], b.data[orderSpec.field]);
          return orderSpec.dir === 'desc' ? -cmp : cmp;
        });
      }
      if (afterId) {
        const idx = entries.findIndex((e) => e.id === afterId);
        if (idx >= 0) entries = entries.slice(idx + 1);
      }
      if (limitCount !== null) {
        entries = entries.slice(0, limitCount);
      }
      const docs = entries.map((e) => ({
        id: e.id,
        exists: true,
        ref: makeDocRef(colName, e.id),
        data: () => ({ ...e.data }),
      }));
      return {
        empty: docs.length === 0,
        size: docs.length,
        docs,
      };
    };

    return {
      where(field: string, op: string, val: any) {
        return makeQuery(colName, [...filters, { field, op, val }], orderSpec, afterId, limitCount);
      },
      orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
        return makeQuery(colName, filters, { field, dir }, afterId, limitCount);
      },
      startAfter(cursorSnap: { id: string }) {
        return makeQuery(colName, filters, orderSpec, cursorSnap.id, limitCount);
      },
      limit(n: number) {
        return makeQuery(colName, filters, orderSpec, afterId, n);
      },
      count() {
        return {
          async get() {
            const snap = exec();
            return { data: () => ({ count: snap.size }) };
          },
        };
      },
      async get() {
        return exec();
      },
    };
  }

  const mockAdminDb = {
    collection(colName: string) {
      return {
        doc(id?: string) {
          const resolvedId = id || `auto_${idCounter++}`;
          return makeDocRef(colName, resolvedId);
        },
        async add(data: StoreRecord) {
          const resolvedId = `auto_${idCounter++}`;
          const ref = makeDocRef(colName, resolvedId);
          await ref.set(data);
          return ref;
        },
        where(field: string, op: string, val: any) {
          return makeQuery(colName).where(field, op, val);
        },
        orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
          return makeQuery(colName).orderBy(field, dir);
        },
        limit(n: number) {
          return makeQuery(colName).limit(n);
        },
        count() {
          return makeQuery(colName).count();
        },
        async get() {
          return makeQuery(colName).get();
        },
      };
    },
    async runTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
      const tx = {
        get: (target: any) => target.get(),
        set: (ref: any, data: StoreRecord, opts?: { merge?: boolean }) => ref.set(data, opts),
        update: (ref: any, patch: StoreRecord) => ref.update(patch),
      };
      return fn(tx);
    },
    batch() {
      const ops: Array<() => Promise<void>> = [];
      return {
        set(ref: any, data: StoreRecord, opts?: { merge?: boolean }) {
          ops.push(() => ref.set(data, opts));
        },
        async commit() {
          for (const op of ops) await op();
        },
      };
    },
  };

  const mockAdminAuth = {
    async getUser(uid: string) {
      const u = authUsers.get(uid);
      if (!u) throw new Error(`Auth user ${uid} not found`);
      return { ...u };
    },
    async getUserByEmail(email: string) {
      const target = email.toLowerCase();
      for (const u of authUsers.values()) {
        if (u.email.toLowerCase() === target) return { ...u };
      }
      throw new Error(`Auth user with email ${email} not found`);
    },
    async createUser(params: { email: string; displayName: string; password: string; disabled?: boolean }) {
      const uid = `uid_${idCounter++}`;
      const record = {
        uid,
        email: params.email,
        displayName: params.displayName,
        disabled: Boolean(params.disabled),
        customClaims: {},
        revokedCount: 0,
      };
      authUsers.set(uid, record);
      return { ...record };
    },
    async updateUser(uid: string, patch: { disabled?: boolean }) {
      const u = authUsers.get(uid);
      if (!u) throw new Error(`Auth user ${uid} not found`);
      if (typeof patch.disabled === 'boolean') u.disabled = patch.disabled;
    },
    async setCustomUserClaims(uid: string, claims: Record<string, any>) {
      const u = authUsers.get(uid);
      if (!u) throw new Error(`Auth user ${uid} not found`);
      u.customClaims = { ...claims };
    },
    async revokeRefreshTokens(uid: string) {
      const u = authUsers.get(uid);
      if (!u) throw new Error(`Auth user ${uid} not found`);
      u.revokedCount += 1;
    },
    async generatePasswordResetLink(email: string) {
      return `https://rxscholar.firebaseapp.com/__/auth/reset?email=${encodeURIComponent(email)}`;
    },
  };

  function resetMocks() {
    memStore.clear();
    authUsers.clear();
    idCounter = 1;
  }

  return {
    memStore,
    authUsers,
    getCollectionMap,
    mockAdminDb,
    mockAdminAuth,
    SERVER_TS_SENTINEL,
    nextTimestamp,
    resetMocks,
  };
});

vi.mock('../src/firebaseAdmin', () => ({
  DEFAULT_FIRESTORE_DATABASE_ID: 'ai-studio-rxscholar-fc70c43d-facd-4369-8cf1-017b270735b5',
  adminDb: mockAdminDb,
  adminAuth: mockAdminAuth,
  adminApp: {},
  adminStorage: {},
  FieldValue: {
    serverTimestamp: () => SERVER_TS_SENTINEL,
  },
  Timestamp: {
    now: () => nextTimestamp(),
  },
}));

vi.mock('firebase-functions/params', () => ({
  defineSecret: (name: string) => ({
    value: () => process.env[name] || '',
  }),
}));

import {
  bootstrapInitialAdmin,
  createAdmin,
  updateAdminRole,
  updateAdminPermissions,
  deactivateAdmin,
  listAdminProfiles,
} from '../src/adminManagement';
import { getUserManagementList, updateUserStatus } from '../src/userManagement';
import {
  createEducationalContent,
  updateEducationalContent,
  publishEducationalContent,
  archiveEducationalContent,
} from '../src/educationalContent';
import { getAdminDashboard, getAppSettings, updateAppSettings, getAuditLogs } from '../src/dashboard';
import { updateLastLogin, requestAccountDeletion } from '../src/authTriggers';
import { sanitizeAuditDetails } from '../src/auditLogger';

function makeCallableReq(
  uid: string | null,
  email: string,
  claims: Record<string, any>,
  data: any = {}
) {
  return {
    data,
    auth: uid
      ? {
          uid,
          token: { email, ...claims },
        }
      : undefined,
    app: { appId: '1:429554864710:web:test' },
    rawRequest: {} as any,
    acceptsStreaming: false,
  } as any;
}

describe('RxScholar Phase 1 Cloud Functions v2 Security & Business Logic', () => {
  beforeEach(() => {
    resetMocks();
    process.env.ADMIN_BOOTSTRAP_SECRET = 'rxscholar-unit-test-bootstrap-secret';
    delete process.env.ADMIN_BOOTSTRAP_EMAIL;

    authUsers.set('super_1', {
      uid: 'super_1',
      email: 'master@rxscholar.edu',
      displayName: 'Master Admin',
      disabled: false,
      customClaims: {},
      revokedCount: 0,
    });
    authUsers.set('student_1', {
      uid: 'student_1',
      email: 'student@rxscholar.edu',
      displayName: 'Pharmacy Student',
      disabled: false,
      customClaims: {},
      revokedCount: 0,
    });
  });

  it('rejects invalid bootstrap secret, allows valid one-time bootstrap, and locks permanently', async () => {
    // 1. Invalid secret denied & audit-logged
    await expect(
      bootstrapInitialAdmin.run(
        makeCallableReq('super_1', 'master@rxscholar.edu', {}, { bootstrapSecret: 'wrong-secret' })
      )
    ).rejects.toThrow(/Invalid bootstrap secret/);

    const deniedLogs = await getCollectionMap('adminAuditLogs');
    expect(Array.from(deniedLogs.values()).some((l) => l.action === 'BOOTSTRAP_ADMIN_REJECTED' && l.result === 'DENIED')).toBe(true);

    // 2. Valid secret succeeds, promotes user to super_admin, locks systemLocks
    const res = await bootstrapInitialAdmin.run(
      makeCallableReq(
        'super_1',
        'master@rxscholar.edu',
        {},
        { bootstrapSecret: 'rxscholar-unit-test-bootstrap-secret', displayName: 'Chief Pharmacist Admin' }
      )
    );
    expect(res).toEqual({ success: true, uid: 'super_1', adminRole: 'super_admin' });
    expect(authUsers.get('super_1')?.customClaims).toEqual({ admin: true, superAdmin: true });
    expect(getCollectionMap('systemLocks').get('initialAdminBootstrap')?.locked).toBe(true);
    expect(getCollectionMap('adminProfiles').get('super_1')?.adminRole).toBe('super_admin');

    // 3. Second bootstrap attempt fails cleanly
    await expect(
      bootstrapInitialAdmin.run(
        makeCallableReq(
          'student_1',
          'student@rxscholar.edu',
          {},
          { bootstrapSecret: 'rxscholar-unit-test-bootstrap-secret' }
        )
      )
    ).rejects.toThrow(/already completed/i);
  });

  it('enforces Super Admin vs granular Admin RBAC across adminManagement and userManagement', async () => {
    // Bootstrap super_1
    await bootstrapInitialAdmin.run(
      makeCallableReq(
        'super_1',
        'master@rxscholar.edu',
        {},
        { bootstrapSecret: 'rxscholar-unit-test-bootstrap-secret' }
      )
    );

    const superReq = (data: any = {}) =>
      makeCallableReq('super_1', 'master@rxscholar.edu', { admin: true, superAdmin: true }, data);

    // Standard user blocked from creating admin
    await expect(
      createAdmin.run(
        makeCallableReq('student_1', 'student@rxscholar.edu', {}, {
          email: 'hacker@rxscholar.edu',
          displayName: 'Hacker',
          adminRole: 'super_admin',
          initialPassword: 'StrongPassword123',
        })
      )
    ).rejects.toThrow(/Administrator privileges are required/i);

    // Super Admin creates granular content-only admin
    const created = await createAdmin.run(
      superReq({
        email: 'editor@rxscholar.edu',
        displayName: 'Curriculum Editor',
        adminRole: 'admin',
        permissions: {
          manageUsers: false,
          manageContent: true,
          manageEquipment: false,
          manageResearch: true,
          manageMemberships: false,
          manageSystemSettings: false,
          viewAuditLogs: false,
        },
        initialPassword: 'StrongPassword123',
      })
    );
    expect(created.success).toBe(true);
    const editorUid = created.adminProfile.uid;

    // Content-only admin denied access to manageUsers & viewAuditLogs
    const editorReq = (data: any = {}) =>
      makeCallableReq(editorUid, 'editor@rxscholar.edu', { admin: true, superAdmin: false }, data);

    await expect(getUserManagementList.run(editorReq({}))).rejects.toThrow(
      /Missing required administrator permission: manageUsers/i
    );
    await expect(getAuditLogs.run(editorReq({}))).rejects.toThrow(
      /Missing required administrator permission: viewAuditLogs/i
    );

    // Super Admin grants manageUsers to editor and upgrades role
    await updateAdminPermissions.run(
      superReq({ targetUid: editorUid, permissions: { manageUsers: true } })
    );
    expect(getCollectionMap('adminProfiles').get(editorUid)?.permissions.manageUsers).toBe(true);

    // Super Admin can list all admin profiles
    const listRes = await listAdminProfiles.run(superReq());
    expect(listRes.admins.length).toBe(2);

    // Cannot deactivate own Super Admin account
    await expect(deactivateAdmin.run(superReq({ targetUid: 'super_1' }))).rejects.toThrow(
      /cannot deactivate your own/i
    );

    // Deactivate editor revokes custom claims and refresh tokens
    const deactRes = await deactivateAdmin.run(superReq({ targetUid: editorUid, reactivate: false }));
    expect(deactRes.status).toBe('disabled');
    expect(authUsers.get(editorUid)?.customClaims).toEqual({ admin: false, superAdmin: false });
    expect(authUsers.get(editorUid)?.revokedCount).toBeGreaterThanOrEqual(1);

    // Disabled admin is denied on subsequent calls
    await expect(
      createEducationalContent.run(
        editorReq({
          title: 'Unauthorized',
          description: 'Desc',
          category: 'Pharmacology',
          contentType: 'note',
          difficulty: 'beginner',
          content: 'Body',
        })
      )
    ).rejects.toThrow(/disabled/i);

    // Reactivate & promote role test
    await deactivateAdmin.run(superReq({ targetUid: editorUid, reactivate: true }));
    await updateAdminRole.run(superReq({ targetUid: editorUid, adminRole: 'super_admin' }));
    expect(authUsers.get(editorUid)?.customClaims).toEqual({ admin: true, superAdmin: true });
  });

  it('manages user lifecycle (updateLastLogin, suspension block, requestAccountDeletion) and user listing', async () => {
    await bootstrapInitialAdmin.run(
      makeCallableReq(
        'super_1',
        'master@rxscholar.edu',
        {},
        { bootstrapSecret: 'rxscholar-unit-test-bootstrap-secret' }
      )
    );

    // First login initializes lowest-privilege user document
    const loginRes = await updateLastLogin.run(makeCallableReq('student_1', 'student@rxscholar.edu', {}));
    expect(loginRes).toEqual({ success: true, accountStatus: 'active' });
    expect(getCollectionMap('users').get('student_1')?.role).toBe('user');

    // Admin fetches user list and suspends student_1
    const superReq = (data: any = {}) =>
      makeCallableReq('super_1', 'master@rxscholar.edu', { admin: true, superAdmin: true }, data);

    const listRes = await getUserManagementList.run(superReq({ pageSize: 10 }));
    expect(listRes.users.length).toBe(2);

    await updateUserStatus.run(
      superReq({ targetUid: 'student_1', accountStatus: 'suspended', reason: 'Policy violation' })
    );

    // Suspended user blocked on updateLastLogin
    await expect(
      updateLastLogin.run(makeCallableReq('student_1', 'student@rxscholar.edu', {}))
    ).rejects.toThrow(/currently suspended/i);

    // Deletion request marks accountStatus cleanly
    const delRes = await requestAccountDeletion.run(
      makeCallableReq('student_1', 'student@rxscholar.edu', {}, { reason: 'Graduated' })
    );
    expect(delRes.status).toBe('deletion_requested');
    expect(getCollectionMap('users').get('student_1')?.accountStatus).toBe('deletion_requested');
  });

  it('tracks educationalContent versioning, review approvals, dashboard metrics, settings, and audit sanitization', async () => {
    await bootstrapInitialAdmin.run(
      makeCallableReq(
        'super_1',
        'master@rxscholar.edu',
        {},
        { bootstrapSecret: 'rxscholar-unit-test-bootstrap-secret' }
      )
    );

    const superReq = (data: any = {}) =>
      makeCallableReq('super_1', 'master@rxscholar.edu', { admin: true, superAdmin: true }, data);

    // Create -> Update (creates contentVersions) -> Publish (creates contentReviews) -> Archive
    const created = await createEducationalContent.run(
      superReq({
        title: 'ACE Inhibitors Clinical Monograph',
        description: 'Comprehensive clinical mechanism and ADR summary',
        category: 'Pharmacology',
        contentType: 'monograph',
        difficulty: 'intermediate',
        content: 'Lisinopril and enalapril inhibit ACE...',
      })
    );
    expect(created.success).toBe(true);

    const updated = await updateEducationalContent.run(
      superReq({
        contentId: created.contentId,
        updates: { title: 'ACE Inhibitors Monograph (Updated)' },
        changeSummary: 'Added renal dosing guidance',
      })
    );
    expect(updated.version).toBe(2);
    expect(getCollectionMap('contentVersions').size).toBe(1);

    const published = await publishEducationalContent.run(
      superReq({ contentId: created.contentId, reviewComments: 'Peer reviewed' })
    );
    expect(published.success).toBe(true);
    expect(getCollectionMap('educationalContent').get(created.contentId)?.status).toBe('published');
    expect(getCollectionMap('contentReviews').size).toBe(1);

    await archiveEducationalContent.run(superReq({ contentId: created.contentId, reason: 'Superseded' }));
    expect(getCollectionMap('educationalContent').get(created.contentId)?.status).toBe('archived');

    // App settings read & update
    const initialSettings = await getAppSettings.run(makeCallableReq(null, '', {}));
    expect(initialSettings.settings.registrationEnabled).toBe(true);

    const nextSettings = await updateAppSettings.run(
      superReq({ maintenanceMode: true, featureFlags: { lab3dEnabled: false } })
    );
    expect(nextSettings.settings.maintenanceMode).toBe(true);
    expect(nextSettings.settings.featureFlags.lab3dEnabled).toBe(false);

    // Dashboard metrics & audit logs
    const dash = await getAdminDashboard.run(superReq());
    expect(dash.metrics.totalEducationalContent).toBe(1);
    expect(dash.metrics.activeAdmins).toBe(1);
    expect(dash.metrics.recentAdminActivities.length).toBeGreaterThan(0);

    const logs = await getAuditLogs.run(superReq({ pageSize: 20, resultFilter: 'SUCCESS' }));
    expect(logs.logs.length).toBeGreaterThan(0);

    // Sensitive fields stripped from audit logs
    const sanitized = sanitizeAuditDetails({
      password: 'plain-text-secret',
      bootstrapSecret: 'top-secret',
      token: 'jwt-123',
      targetEmail: 'safe@rxscholar.edu',
    });
    expect(sanitized.password).toBe('[REDACTED]');
    expect(sanitized.bootstrapSecret).toBe('[REDACTED]');
    expect(sanitized.token).toBe('[REDACTED]');
    expect(sanitized.targetEmail).toBe('safe@rxscholar.edu');
  });
});
