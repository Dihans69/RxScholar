import { describe, it, expect, beforeEach, vi } from 'vitest';

const {
  memStore,
  getCollectionMap,
  mockAdminDb,
  mockAdminStorage,
  SERVER_TS_SENTINEL,
  resetMocks,
} = vi.hoisted(() => {
  type StoreRecord = Record<string, any>;
  const memStore = new Map<string, Map<string, StoreRecord>>();
  let idCounter = 1;
  let tsTick = 1_700_000_000_000;
  const SERVER_TS_SENTINEL = { __isServerTimestamp: true };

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

  const mockAdminDb: any = {
    collection(name: string) {
      return {
        doc(id?: string) {
          const docId = id || `auto_${idCounter++}`;
          return makeDocRef(name, docId);
        },
        async add(data: StoreRecord) {
          const docId = `auto_${idCounter++}`;
          const ref = makeDocRef(name, docId);
          await ref.set(data);
          return ref;
        },
        limit() {
          return this;
        },
        async get() {
          const entries = Array.from(getCollectionMap(name).entries());
          return {
            empty: entries.length === 0,
            size: entries.length,
            docs: entries.map(([id, data]) => ({
              id,
              exists: true,
              ref: makeDocRef(name, id),
              data: () => ({ ...data }),
            })),
          };
        },
      };
    },
    batch() {
      const ops: Array<() => Promise<void>> = [];
      return {
        set(ref: any, data: StoreRecord, opts?: { merge?: boolean }) {
          ops.push(() => ref.set(data, opts));
        },
        update(ref: any, data: StoreRecord) {
          ops.push(() => ref.update(data));
        },
        delete(ref: any) {
          ops.push(() => ref.delete());
        },
        async commit() {
          for (const op of ops) await op();
        },
      };
    },
  };

  const mockAdminStorage = {
    bucket: () => ({
      exists: async () => [true],
    }),
  };

  function resetMocks() {
    memStore.clear();
    idCounter = 1;
  }

  return { memStore, getCollectionMap, mockAdminDb, mockAdminStorage, SERVER_TS_SENTINEL, resetMocks };
});

vi.mock('../src/firebaseAdmin', () => ({
  DEFAULT_FIRESTORE_DATABASE_ID: 'ai-studio-rxscholar-fc70c43d-facd-4369-8cf1-017b270735b5',
  adminApp: { options: {} },
  adminAuth: {},
  adminDb: mockAdminDb,
  adminStorage: mockAdminStorage,
  FieldValue: {
    serverTimestamp: () => SERVER_TS_SENTINEL,
  },
  Timestamp: {},
}));

vi.mock('firebase-functions/v2/https', () => {
  class HttpsError extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
      this.name = 'HttpsError';
    }
  }
  return {
    HttpsError,
    onCall: (optsOrHandler: any, maybeHandler?: any) => {
      const handler = typeof optsOrHandler === 'function' ? optsOrHandler : maybeHandler;
      return { run: (req: any) => handler(req) };
    },
  };
});

import {
  getIntegrationList,
  createIntegration,
  updateIntegration,
  updateIntegrationSecret,
  deleteIntegration,
  toggleIntegration,
  testIntegrationConnection,
  getIntegrationStatus,
  INTEGRATION_CATEGORIES,
  INITIAL_INTEGRATION_CATALOG,
  resolveIntegrationRuntimeConfig,
} from '../src/integrations';
import { invalidateIntegrationCache, validateHttpsUrl } from '../src/integrationVault';

function seedAdmins() {
  getCollectionMap('adminProfiles').set('super_1', {
    uid: 'super_1',
    email: 'super@rxscholar.edu',
    adminRole: 'super_admin',
    status: 'active',
    permissions: { manageIntegrations: true, manageIntegrationSecrets: true },
  });
  getCollectionMap('adminProfiles').set('int_admin', {
    uid: 'int_admin',
    email: 'intadmin@rxscholar.edu',
    adminRole: 'admin',
    status: 'active',
    permissions: { manageIntegrations: true, manageIntegrationSecrets: false },
  });
  getCollectionMap('adminProfiles').set('content_admin', {
    uid: 'content_admin',
    email: 'editor@rxscholar.edu',
    adminRole: 'admin',
    status: 'active',
    permissions: { manageIntegrations: false, manageIntegrationSecrets: false, manageContent: true },
  });
}

function makeReq(uid: string, claims: Record<string, any>, data: any = {}) {
  return {
    auth: { uid, token: { email: `${uid}@rxscholar.edu`, ...claims } },
    app: { appId: 'test-app' },
    data,
  };
}

describe('Centralized API Key & External Integration Manager (Cloud Functions v2)', () => {
  beforeEach(() => {
    resetMocks();
    invalidateIntegrationCache();
    seedAdmins();
    process.env.INTEGRATION_MASTER_KEY = 'unit-test-master-vault-key-32-bytes';
    delete process.env.GEMINI_API_KEY;
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
  });

  it('seeds all 13 initial integrations across all 9 categories and masks nothing before secret save', async () => {
    const res = await (getIntegrationList as any).run(makeReq('super_1', { admin: true, superAdmin: true }));
    expect(res.categories).toEqual(INTEGRATION_CATEGORIES);
    expect(res.categories).toHaveLength(9);
    expect(res.items).toHaveLength(INITIAL_INTEGRATION_CATALOG.length);
    expect(res.items.length).toBe(13);
    expect(res.canManageSecrets).toBe(true);
  });

  it('blocks normal users and admins lacking manageIntegrations from accessing integration APIs', async () => {
    await expect(
      (getIntegrationList as any).run(makeReq('user_1', {}))
    ).rejects.toThrow(/Administrator privileges/i);

    await expect(
      (getIntegrationList as any).run(makeReq('content_admin', { admin: true }))
    ).rejects.toThrow(/manageIntegrations/i);
  });

  it('enforces SSRF protection and blocks internal, HTTP, or metadata URLs', () => {
    expect(() => validateHttpsUrl('http://api.example.com')).toThrow(/HTTPS/i);
    expect(() => validateHttpsUrl('https://localhost:3000')).toThrow(/Internal/i);
    expect(() => validateHttpsUrl('https://169.254.169.254/latest/meta-data')).toThrow(/Private/i);
    expect(() => validateHttpsUrl('https://192.168.1.10/api')).toThrow(/Private/i);
    expect(validateHttpsUrl('https://api.crossref.org/works').hostname).toBe('api.crossref.org');
  });

  it('encrypts secrets, masks them as ••••••••1234, never exposes plaintext in response or audit logs, and rotates cache', async () => {
    await (getIntegrationList as any).run(makeReq('super_1', { admin: true, superAdmin: true }));

    // Standard admin with manageIntegrations=true CANNOT rotate secrets
    await expect(
      (updateIntegrationSecret as any).run(
        makeReq('int_admin', { admin: true }, { integrationId: 'gemini', apiKey: 'AIzaSyTestSecretKey9876' })
      )
    ).rejects.toThrow(/Super Administrators/i);

    // Super Admin CAN rotate secrets
    const updated = await (updateIntegrationSecret as any).run(
      makeReq('super_1', { admin: true, superAdmin: true }, { integrationId: 'gemini', apiKey: 'AIzaSyTestSecretKey9876' })
    );

    expect(updated.integration.maskedSecrets.apiKey).toBe('••••••••9876');
    expect(JSON.stringify(updated)).not.toContain('AIzaSyTestSecretKey9876');

    // Verify Firestore integrationConfigs has NO plaintext secret
    const configDoc = getCollectionMap('integrationConfigs').get('gemini');
    expect(JSON.stringify(configDoc)).not.toContain('AIzaSyTestSecretKey9876');

    // Verify integrationSecrets stores ciphertext, not plaintext
    const secretDoc = getCollectionMap('integrationSecrets').get('gemini');
    expect(secretDoc?.encryptedFields?.apiKey?.ciphertext).toBeTruthy();
    expect(JSON.stringify(secretDoc)).not.toContain('AIzaSyTestSecretKey9876');

    // Verify audit logs redacted everything sensitive
    const logs = Array.from(getCollectionMap('adminAuditLogs').values());
    expect(JSON.stringify(logs)).not.toContain('AIzaSyTestSecretKey9876');

    // Verify backend runtime getter decrypts the live secret accurately
    const runtime = await resolveIntegrationRuntimeConfig('gemini');
    expect(runtime.secrets.apiKey).toBe('AIzaSyTestSecretKey9876');
  });

  it('supports creating, updating publicConfig (stripping secret-like fields), toggling, and deleting integrations', async () => {
    const created = await (createIntegration as any).run(
      makeReq('int_admin', { admin: true }, {
        name: 'DrugBank Academic',
        provider: 'drugbank',
        category: 'Pharmaceutical Databases',
        publicConfig: {
          endpoint: 'https://api.drugbank.com/v1',
          apiKey: 'SHOULD_BE_STRIPPED_FROM_PUBLIC',
        },
        requiredFields: ['endpoint'],
      })
    );

    expect(created.integration.integrationId).toContain('drugbank');
    expect((created.integration.publicConfig as any).apiKey).toBeUndefined();

    const edited = await (updateIntegration as any).run(
      makeReq('int_admin', { admin: true }, {
        integrationId: created.integration.integrationId,
        publicConfig: {
          endpoint: 'https://api.drugbank.com/v2',
          toolName: 'RxScholarLab',
        },
      })
    );
    expect(edited.integration.publicConfig.endpoint).toBe('https://api.drugbank.com/v2');
    expect(edited.integration.version).toBe(2);

    const toggled = await (toggleIntegration as any).run(
      makeReq('int_admin', { admin: true }, {
        integrationId: created.integration.integrationId,
        isEnabled: false,
      })
    );
    expect(toggled.integration.isEnabled).toBe(false);
    expect(toggled.integration.connectionStatus).toBe('disabled');

    // int_admin cannot delete; super_1 can delete
    await expect(
      (deleteIntegration as any).run(
        makeReq('int_admin', { admin: true }, { integrationId: created.integration.integrationId })
      )
    ).rejects.toThrow(/Super Administrators/i);

    const deleted = await (deleteIntegration as any).run(
      makeReq('super_1', { admin: true, superAdmin: true }, { integrationId: created.integration.integrationId })
    );
    expect(deleted.success).toBe(true);
    expect(getCollectionMap('integrationConfigs').has(created.integration.integrationId)).toBe(false);
  });

  it('executes real connection tests with structured error codes and records timestamps', async () => {
    await (getIntegrationList as any).run(makeReq('super_1', { admin: true, superAdmin: true }));

    // 1. Missing configuration test for Gemini
    const missingRes = await (testIntegrationConnection as any).run(
      makeReq('int_admin', { admin: true }, { integrationId: 'gemini' })
    );
    expect(missingRes.success).toBe(false);
    expect(missingRes.code).toBe('missing_configuration');
    expect(missingRes.integration.lastFailedConnection).toBeTruthy();

    // 2. Store key and mock fetch for Gemini success & Razorpay auth failure
    await (updateIntegrationSecret as any).run(
      makeReq('super_1', { admin: true, superAdmin: true }, { integrationId: 'gemini', apiKey: 'AIzaSyValidKey1234' })
    );
    await (updateIntegrationSecret as any).run(
      makeReq(
        'super_1',
        { admin: true, superAdmin: true },
        { integrationId: 'razorpay', apiKey: 'rzp_test_1234', secretKey: 'rzp_secret_bad' }
      )
    );

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: any) => {
      const url = String(input);
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response(JSON.stringify({ name: 'models/gemini-2.5-flash' }), { status: 200 });
      }
      if (url.includes('api.razorpay.com')) {
        return new Response(JSON.stringify({ error: { code: 'BAD_REQUEST_ERROR' } }), { status: 401 });
      }
      return new Response('{}', { status: 200 });
    });

    try {
      const geminiOk = await (testIntegrationConnection as any).run(
        makeReq('int_admin', { admin: true }, { integrationId: 'gemini' })
      );
      expect(geminiOk.success).toBe(true);
      expect(geminiOk.code).toBe('connection_successful');
      expect(geminiOk.integration.connectionStatus).toBe('connected');
      expect(geminiOk.integration.lastSuccessfulConnection).toBeTruthy();

      const rzpFail = await (testIntegrationConnection as any).run(
        makeReq('int_admin', { admin: true }, { integrationId: 'razorpay' })
      );
      expect(rzpFail.success).toBe(false);
      expect(rzpFail.code).toBe('authentication_failed');
      expect(rzpFail.integration.connectionStatus).toBe('error');

      const status = await (getIntegrationStatus as any).run(
        makeReq('int_admin', { admin: true }, { integrationId: 'gemini' })
      );
      expect(status.connectionStatus).toBe('connected');
      expect(status.maskedSecrets.apiKey).toBe('••••••••1234');
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
