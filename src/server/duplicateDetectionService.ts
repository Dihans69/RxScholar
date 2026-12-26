import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CompoundRegistryRecord,
  DataIntegrityOverview,
  DuplicateCheckResult,
  DuplicateDataType,
  DuplicatePolicySettings,
  DuplicateReviewItem,
  FileRegistryRecord,
  FileVersionRecord,
  ProteinRegistryRecord,
  RecordMergeHistoryEntry,
  ResearchPaperRegistryRecord,
} from '../types/discoveryAi';

const DATA_DIR = path.join(process.cwd(), '.data');
const REGISTRY_FILE = path.join(DATA_DIR, 'duplicate-registry-db.json');

interface DuplicateLogEntry {
  id: string;
  dataType: DuplicateDataType;
  action: string;
  outcome: 'duplicate_prevented' | 'variant_linked' | 'registered' | 'failed';
  detail: string;
  actorId: string;
  timestamp: string;
}

interface DuplicateDetectionJob {
  jobId: string;
  dataType: DuplicateDataType;
  status: 'completed' | 'failed';
  checkedAt: string;
  actorId: string;
  isDuplicate: boolean;
  matchType?: string;
}

interface DuplicateRegistryState {
  fileRegistry: FileRegistryRecord[];
  fileVersions: FileVersionRecord[];
  documentRegistry: Array<{ docId: string; ownerId: string; sha256: string; title: string; sourceModule: string; version: number; createdAt: string }>;
  researchPaperRegistry: ResearchPaperRegistryRecord[];
  compoundRegistry: CompoundRegistryRecord[];
  proteinRegistry: ProteinRegistryRecord[];
  aiOutputKeys: Array<{ idempotencyKey: string; outputHash: string; ownerId: string; recordId: string; module: string; createdAt: string }>;
  duplicateDetectionJobs: DuplicateDetectionJob[];
  duplicateDetectionLogs: DuplicateLogEntry[];
  duplicateReviewQueue: DuplicateReviewItem[];
  recordMergeHistory: RecordMergeHistoryEntry[];
  policies: DuplicatePolicySettings;
  stats: {
    duplicateUploadsPrevented: number;
    duplicatePapersPrevented: number;
    duplicateCompoundsDetected: number;
    duplicateProteinsDetected: number;
    duplicateAiOutputsPrevented: number;
    storageBytesSaved: number;
    failedChecks: number;
  };
}

function defaultState(): DuplicateRegistryState {
  return {
    fileRegistry: [],
    fileVersions: [],
    documentRegistry: [],
    researchPaperRegistry: [],
    compoundRegistry: [],
    proteinRegistry: [],
    aiOutputKeys: [],
    duplicateDetectionJobs: [],
    duplicateDetectionLogs: [],
    duplicateReviewQueue: [],
    recordMergeHistory: [],
    policies: {
      enableFileDedup: true,
      enablePaperDedup: true,
      enableCompoundDedup: true,
      enableProteinDedup: true,
      enableAiOutputDedup: true,
      strictStereoSeparation: true,
      strictIsoformSeparation: true,
      updatedAt: new Date().toISOString(),
    },
    stats: {
      duplicateUploadsPrevented: 0,
      duplicatePapersPrevented: 0,
      duplicateCompoundsDetected: 0,
      duplicateProteinsDetected: 0,
      duplicateAiOutputsPrevented: 0,
      storageBytesSaved: 0,
      failedChecks: 0,
    },
  };
}

function normalizeText(value?: string | null): string {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeDoi(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .replace(/[.,;]+$/, '')
    .toLowerCase();
}

function extractFirstAuthorSurname(authors?: string[] | string): string {
  const first = Array.isArray(authors) ? authors[0] || '' : String(authors || '').split(/[,;]/)[0] || '';
  const cleaned = first.replace(/[^a-z0-9\s]/gi, '').trim();
  if (!cleaned) return '';
  const tokens = cleaned.split(/\s+/);
  return (tokens[tokens.length - 1] || tokens[0]).toLowerCase();
}

function normalizeSmilesKey(raw?: string | null): string {
  return String(raw || '').trim();
}

function getInchiConnectivity(inchiKey?: string | null): string {
  const k = String(inchiKey || '').trim().toUpperCase();
  if (!k) return '';
  return k.split('-')[0] || '';
}

export function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

class DuplicateDetectionServiceClass {
  private state: DuplicateRegistryState | null = null;
  private lockChain: Promise<void> = Promise.resolve();

  private ensureLoaded(): DuplicateRegistryState {
    if (this.state) return this.state;
    try {
      if (fs.existsSync(REGISTRY_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(REGISTRY_FILE, 'utf8')) as Partial<DuplicateRegistryState>;
        this.state = {
          ...defaultState(),
          ...parsed,
          policies: { ...defaultState().policies, ...(parsed.policies || {}) },
          stats: { ...defaultState().stats, ...(parsed.stats || {}) },
        };
        return this.state;
      }
    } catch {
      // Safe fallback to clean state
    }
    this.state = defaultState();
    return this.state;
  }

  private persist(): void {
    const s = this.ensureLoaded();
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${REGISTRY_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(s, null, 2), { mode: 0o600 });
      fs.renameSync(tmp, REGISTRY_FILE);
    } catch {
      // Safe non-fatal fallback on read-only FS
    }
  }

  /** Serializes critical check-and-register mutations so concurrent identical uploads cannot race. */
  private async withLock<T>(fn: () => T | Promise<T>): Promise<T> {
    let release!: () => void;
    const prev = this.lockChain;
    this.lockChain = new Promise<void>((res) => {
      release = res;
    });
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  private pushLog(
    dataType: DuplicateDataType,
    action: string,
    outcome: DuplicateLogEntry['outcome'],
    detail: string,
    actorId: string
  ) {
    const s = this.ensureLoaded();
    s.duplicateDetectionLogs.unshift({
      id: `dlog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      dataType,
      action,
      outcome,
      detail,
      actorId,
      timestamp: new Date().toISOString(),
    });
    if (s.duplicateDetectionLogs.length > 400) {
      s.duplicateDetectionLogs = s.duplicateDetectionLogs.slice(0, 400);
    }
  }

  private enqueueReview(
    dataType: DuplicateDataType,
    recordAId: string,
    recordATitle: string,
    recordBId: string,
    recordBTitle: string,
    matchReason: string,
    confidence: number
  ) {
    const s = this.ensureLoaded();
    const exists = s.duplicateReviewQueue.some(
      (r) =>
        r.status === 'pending' &&
        ((r.recordAId === recordAId && r.recordBId === recordBId) ||
          (r.recordAId === recordBId && r.recordBId === recordAId))
    );
    if (exists) return;
    s.duplicateReviewQueue.unshift({
      id: `drev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      dataType,
      recordAId,
      recordATitle,
      recordBId,
      recordBTitle,
      matchReason,
      confidence,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
  }

  // ====================================================
  // 1. FILE DUPLICATE CHECK & ATOMIC REGISTRATION (OWNER-SCOPED PRIVACY)
  // ====================================================
  public checkFileDuplicate(params: {
    ownerId: string;
    sha256: string;
    filename: string;
    sizeBytes: number;
  }): DuplicateCheckResult {
    const s = this.ensureLoaded();
    const hash = params.sha256.trim().toLowerCase();
    if (!s.policies.enableFileDedup) {
      return { isDuplicate: false, message: 'File deduplication policy is currently disabled.' };
    }
    if (!/^[a-f0-9]{64}$/.test(hash)) {
      throw new Error('A valid 64-character lowercase SHA-256 hex digest is required.');
    }
    // Strictly owner-scoped: never reveal whether another user possesses the same file hash!
    const existing = s.fileRegistry.find(
      (f) => f.ownerId === params.ownerId && f.sha256 === hash && f.uploadStatus === 'active'
    );
    if (existing) {
      return {
        isDuplicate: true,
        matchType: 'exact_sha256',
        relationship: 'identical',
        existingId: existing.fileId,
        existingTitle: existing.originalFilename,
        existingLocation: existing.sourceModule,
        existingCreatedAt: existing.createdAt,
        message: 'Duplicate file detected. This file already exists in your library.',
        similarityScore: 1,
      };
    }
    return {
      isDuplicate: false,
      message: 'No identical file found in your library. Upload approved.',
    };
  }

  public async registerFileAtomic(params: {
    ownerId: string;
    sha256: string;
    originalFilename: string;
    sizeBytes: number;
    mimeType: string;
    storagePath: string;
    sourceModule: string;
    allowNewVersion?: boolean;
    parentFileId?: string;
    note?: string;
  }): Promise<{ duplicate: DuplicateCheckResult; record?: FileRegistryRecord; versionRecord?: FileVersionRecord }> {
    return this.withLock(() => {
      const s = this.ensureLoaded();
      const hash = params.sha256.trim().toLowerCase();
      const check = this.checkFileDuplicate({
        ownerId: params.ownerId,
        sha256: hash,
        filename: params.originalFilename,
        sizeBytes: params.sizeBytes,
      });

      s.duplicateDetectionJobs.unshift({
        jobId: `djob_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        dataType: 'file',
        status: 'completed',
        checkedAt: new Date().toISOString(),
        actorId: params.ownerId,
        isDuplicate: check.isDuplicate,
        matchType: check.matchType,
      });
      if (s.duplicateDetectionJobs.length > 200) s.duplicateDetectionJobs.length = 200;

      if (check.isDuplicate && !params.allowNewVersion) {
        s.stats.duplicateUploadsPrevented += 1;
        s.stats.storageBytesSaved += Math.max(0, Number(params.sizeBytes) || 0);
        this.pushLog(
          'file',
          'upload_check',
          'duplicate_prevented',
          `Prevented duplicate upload "${params.originalFilename}" matching existing file "${check.existingTitle}" (SHA-256).`,
          params.ownerId
        );
        this.persist();
        return { duplicate: check };
      }

      const now = new Date().toISOString();
      const existingParent = params.parentFileId
        ? s.fileRegistry.find((f) => f.fileId === params.parentFileId && f.ownerId === params.ownerId)
        : undefined;
      const version = existingParent ? existingParent.version + 1 : 1;
      const fileId = `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const record: FileRegistryRecord = {
        fileId,
        originalFilename: params.originalFilename.slice(0, 240),
        sha256: hash,
        sizeBytes: Math.max(0, Number(params.sizeBytes) || 0),
        mimeType: params.mimeType || 'application/octet-stream',
        storagePath: params.storagePath,
        ownerId: params.ownerId,
        sourceModule: params.sourceModule,
        version,
        parentFileId: existingParent?.fileId,
        uploadStatus: 'active',
        createdAt: now,
      };

      const versionRecord: FileVersionRecord = {
        versionId: `fver_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fileId: existingParent?.fileId || fileId,
        version,
        sha256: hash,
        filename: params.originalFilename.slice(0, 240),
        sizeBytes: record.sizeBytes,
        ownerId: params.ownerId,
        createdAt: now,
        note: params.note,
      };

      if (existingParent) {
        existingParent.uploadStatus = 'superseded';
      }
      s.fileRegistry.unshift(record);
      s.fileVersions.unshift(versionRecord);
      s.documentRegistry.unshift({
        docId: fileId,
        ownerId: params.ownerId,
        sha256: hash,
        title: record.originalFilename,
        sourceModule: record.sourceModule,
        version,
        createdAt: now,
      });

      this.pushLog(
        'file',
        existingParent ? 'new_version_registered' : 'file_registered',
        'registered',
        `Registered "${record.originalFilename}" (v${version}, ${record.sourceModule}).`,
        params.ownerId
      );
      this.persist();
      return { duplicate: { isDuplicate: false, message: 'File registered cleanly.' }, record, versionRecord };
    });
  }

  // ====================================================
  // 2. RESEARCH PAPER DEDUPLICATION (DOI -> PMID -> PMCID -> EXT ID -> SHA256 -> TITLE+AUTHOR+YEAR)
  // ====================================================
  public async checkAndRegisterPaper(params: {
    ownerId: string;
    canonicalPaperId: string;
    title: string;
    authors?: string[] | string;
    year?: number;
    doi?: string;
    pmid?: string;
    pmcid?: string;
    externalIds?: string[];
    sha256?: string;
    publicationVersion?: ResearchPaperRegistryRecord['publicationVersion'];
    source: string;
  }): Promise<{ duplicate: DuplicateCheckResult; record: ResearchPaperRegistryRecord }> {
    return this.withLock(() => {
      const s = this.ensureLoaded();
      const doi = normalizeDoi(params.doi);
      const pmid = String(params.pmid || '').trim();
      const pmcid = String(params.pmcid || '').trim().toUpperCase();
      const extIds = (params.externalIds || []).map((x) => x.trim()).filter(Boolean);
      const hash = params.sha256?.trim().toLowerCase();
      const normTitle = normalizeText(params.title);
      const surname = extractFirstAuthorSurname(params.authors);
      const year = params.year ? Number(params.year) : undefined;
      const version = params.publicationVersion || 'unknown';

      let matched: ResearchPaperRegistryRecord | undefined;
      let matchType: DuplicateCheckResult['matchType'];

      if (s.policies.enablePaperDedup) {
        if (doi) {
          matched = s.researchPaperRegistry.find((p) => p.doi && p.doi === doi);
          if (matched) matchType = 'doi';
        }
        if (!matched && pmid) {
          matched = s.researchPaperRegistry.find((p) => p.pmid && p.pmid === pmid);
          if (matched) matchType = 'pmid';
        }
        if (!matched && pmcid) {
          matched = s.researchPaperRegistry.find((p) => p.pmcid && p.pmcid === pmcid);
          if (matched) matchType = 'pmcid';
        }
        if (!matched && extIds.length > 0) {
          matched = s.researchPaperRegistry.find((p) => p.externalIds.some((e) => extIds.includes(e)));
          if (matched) matchType = 'external_id';
        }
        if (!matched && hash) {
          matched = s.researchPaperRegistry.find((p) => p.sha256 && p.sha256 === hash);
          if (matched) matchType = 'exact_sha256';
        }
        if (!matched && normTitle && surname && year) {
          matched = s.researchPaperRegistry.find(
            (p) =>
              p.normalizedTitle === normTitle &&
              p.firstAuthorSurname === surname &&
              p.year === year
          );
          if (matched) matchType = 'title_author_year';
        }
      }

      const now = new Date().toISOString();
      if (matched) {
        const isVersionVariant =
          version !== 'unknown' &&
          matched.publicationVersion !== 'unknown' &&
          version !== matched.publicationVersion;

        if (isVersionVariant) {
          const variantId = `pr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          const variantRecord: ResearchPaperRegistryRecord = {
            registryId: variantId,
            canonicalPaperId: params.canonicalPaperId,
            title: params.title,
            normalizedTitle: normTitle,
            firstAuthorSurname: surname,
            year,
            doi: doi || undefined,
            pmid: pmid || undefined,
            pmcid: pmcid || undefined,
            externalIds: extIds,
            sha256: hash,
            publicationVersion: version,
            relatedVersionIds: [matched.registryId],
            sources: [params.source],
            ownerRefs: [params.ownerId],
            createdAt: now,
            updatedAt: now,
          };
          matched.relatedVersionIds = Array.from(new Set([...matched.relatedVersionIds, variantId]));
          matched.updatedAt = now;
          s.researchPaperRegistry.unshift(variantRecord);
          this.pushLog('paper', 'version_linked', 'variant_linked', `Linked ${version} version of "${params.title}" to existing ${matched.publicationVersion} record.`, params.ownerId);
          this.persist();
          return {
            duplicate: {
              isDuplicate: true,
              matchType,
              relationship: 'version_variant',
              existingId: matched.registryId,
              existingTitle: matched.title,
              existingLocation: 'Literature & Paper Registry',
              existingCreatedAt: matched.createdAt,
              message: `Version variant detected (${version} vs ${matched.publicationVersion}). Linked as related paper version instead of overwriting.`,
            },
            record: variantRecord,
          };
        }

        // Exact duplicate: preserve sources & owner refs without duplicating row
        matched.sources = Array.from(new Set([...matched.sources, params.source]));
        matched.ownerRefs = Array.from(new Set([...matched.ownerRefs, params.ownerId]));
        if (doi && !matched.doi) matched.doi = doi;
        if (pmid && !matched.pmid) matched.pmid = pmid;
        if (pmcid && !matched.pmcid) matched.pmcid = pmcid;
        matched.updatedAt = now;
        s.stats.duplicatePapersPrevented += 1;

        if (matchType === 'title_author_year') {
          this.enqueueReview(
            'paper',
            matched.registryId,
            matched.title,
            params.canonicalPaperId,
            params.title,
            `Matched by normalized title + author (${surname}) + year (${year}) without shared DOI/PMID.`,
            0.82
          );
        }

        this.pushLog('paper', 'dedup_check', 'duplicate_prevented', `Linked duplicate paper "${params.title}" by ${matchType}.`, params.ownerId);
        this.persist();
        return {
          duplicate: {
            isDuplicate: true,
            matchType,
            relationship: 'identical',
            existingId: matched.registryId,
            existingTitle: matched.title,
            existingLocation: 'Literature & Paper Registry',
            existingCreatedAt: matched.createdAt,
            message: `Existing paper record found via ${matchType?.toUpperCase()}. Source reference preserved without duplication.`,
          },
          record: matched,
        };
      }

      const record: ResearchPaperRegistryRecord = {
        registryId: `pr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        canonicalPaperId: params.canonicalPaperId,
        title: params.title,
        normalizedTitle: normTitle,
        firstAuthorSurname: surname,
        year,
        doi: doi || undefined,
        pmid: pmid || undefined,
        pmcid: pmcid || undefined,
        externalIds: extIds,
        sha256: hash,
        publicationVersion: version,
        relatedVersionIds: [],
        sources: [params.source],
        ownerRefs: [params.ownerId],
        createdAt: now,
        updatedAt: now,
      };
      s.researchPaperRegistry.unshift(record);
      this.pushLog('paper', 'registered', 'registered', `Registered paper "${params.title}" (${doi || pmid || params.source}).`, params.ownerId);
      this.persist();
      return { duplicate: { isDuplicate: false, message: 'Paper registered cleanly.' }, record };
    });
  }

  // ====================================================
  // 3. COMPOUND DEDUPLICATION (PRESERVES STEREOISOMERS, SALTS & TAUTOMERS)
  // ====================================================
  public async checkAndRegisterCompound(params: {
    actorId: string;
    name: string;
    pubchemCid?: number;
    chemblId?: string;
    inchiKey?: string;
    canonicalSmiles?: string;
    source: string;
  }): Promise<{ duplicate: DuplicateCheckResult; record: CompoundRegistryRecord }> {
    return this.withLock(() => {
      const s = this.ensureLoaded();
      const cid = params.pubchemCid ? Number(params.pubchemCid) : undefined;
      const chembl = params.chemblId?.trim().toUpperCase() || undefined;
      const ik = params.inchiKey?.trim().toUpperCase() || undefined;
      const conn = getInchiConnectivity(ik);
      const smiles = normalizeSmilesKey(params.canonicalSmiles);
      const hasStereoOrSalt = Boolean(smiles.includes('@') || smiles.includes('/') || smiles.includes('\\') || smiles.includes('.'));

      let exact: CompoundRegistryRecord | undefined;
      let matchType: DuplicateCheckResult['matchType'];
      let variantParent: CompoundRegistryRecord | undefined;

      if (s.policies.enableCompoundDedup) {
        if (ik) {
          exact = s.compoundRegistry.find((c) => c.inchiKey && c.inchiKey === ik);
          if (exact) matchType = 'inchikey';
        }
        if (!exact && cid) {
          exact = s.compoundRegistry.find((c) => c.pubchemCid === cid);
          if (exact) matchType = 'pubchem_cid';
        }
        if (!exact && chembl) {
          exact = s.compoundRegistry.find((c) => c.chemblId === chembl);
          if (exact) matchType = 'chembl_id';
        }
        if (!exact && smiles) {
          exact = s.compoundRegistry.find((c) => c.canonicalSmiles && c.canonicalSmiles === smiles);
          if (exact) matchType = 'smiles';
        }
        // Check connectivity layer ONLY to link as variant — NEVER merge distinct stereoisomers/salts!
        if (!exact && conn && s.policies.strictStereoSeparation) {
          variantParent = s.compoundRegistry.find((c) => c.inchiKeyConnectivity && c.inchiKeyConnectivity === conn && c.inchiKey !== ik);
        }
      }

      const now = new Date().toISOString();
      if (exact) {
        exact.sources = Array.from(new Set([...exact.sources, params.source]));
        if (cid && !exact.pubchemCid) exact.pubchemCid = cid;
        if (chembl && !exact.chemblId) exact.chemblId = chembl;
        if (ik && !exact.inchiKey) {
          exact.inchiKey = ik;
          exact.inchiKeyConnectivity = conn;
        }
        exact.updatedAt = now;
        s.stats.duplicateCompoundsDetected += 1;
        this.pushLog('compound', 'dedup_check', 'duplicate_prevented', `Matched existing compound "${exact.name}" via ${matchType}.`, params.actorId);
        this.persist();
        return {
          duplicate: {
            isDuplicate: true,
            matchType,
            relationship: 'identical',
            existingId: exact.registryId,
            existingTitle: exact.name,
            existingLocation: 'Compound Registry',
            existingCreatedAt: exact.createdAt,
            message: `Existing compound identified via ${matchType?.toUpperCase()} (${exact.name}). Sources linked.`,
          },
          record: exact,
        };
      }

      const rec: CompoundRegistryRecord = {
        registryId: `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: params.name,
        pubchemCid: cid,
        chemblId: chembl,
        inchiKey: ik,
        inchiKeyConnectivity: conn || undefined,
        canonicalSmiles: smiles || undefined,
        saltOrStereoNote: hasStereoOrSalt ? 'Contains explicit stereochemistry or salt component' : undefined,
        parentRegistryId: variantParent?.registryId,
        variantRegistryIds: [],
        sources: [params.source],
        createdAt: now,
        updatedAt: now,
      };
      if (variantParent) {
        variantParent.variantRegistryIds = Array.from(new Set([...variantParent.variantRegistryIds, rec.registryId]));
        variantParent.updatedAt = now;
        this.enqueueReview(
          'compound',
          variantParent.registryId,
          variantParent.name,
          rec.registryId,
          rec.name,
          `Shared InChIKey connectivity block (${conn}) with different stereochemistry/protonation/salt.`,
          0.74
        );
        this.pushLog('compound', 'variant_linked', 'variant_linked', `Kept "${rec.name}" separate from "${variantParent.name}" (shared connectivity block ${conn}).`, params.actorId);
      } else {
        this.pushLog('compound', 'registered', 'registered', `Registered compound "${rec.name}".`, params.actorId);
      }
      s.compoundRegistry.unshift(rec);
      this.persist();
      return {
        duplicate: variantParent
          ? {
              isDuplicate: true,
              matchType: 'inchikey',
              relationship: 'stereo_or_salt_variant',
              existingId: variantParent.registryId,
              existingTitle: variantParent.name,
              existingLocation: 'Compound Registry',
              existingCreatedAt: variantParent.createdAt,
              message: `Related stereoisomer/salt/tautomer detected (connectivity ${conn}). Kept separate and linked to parent "${variantParent.name}".`,
            }
          : { isDuplicate: false, message: 'Compound registered cleanly.' },
        record: rec,
      };
    });
  }

  // ====================================================
  // 4. PROTEIN DEDUPLICATION (PRESERVES ISOFORMS & EXPERIMENTAL STRUCTURES)
  // ====================================================
  public async checkAndRegisterProtein(params: {
    actorId: string;
    proteinName: string;
    uniprotAccession?: string;
    isoform?: string;
    pdbId?: string;
    chain?: string;
    organism?: string;
    sequenceHash?: string;
    structureHash?: string;
  }): Promise<{ duplicate: DuplicateCheckResult; record: ProteinRegistryRecord }> {
    return this.withLock(() => {
      const s = this.ensureLoaded();
      const acc = params.uniprotAccession?.trim().toUpperCase() || undefined;
      const iso = params.isoform?.trim() || 'canonical';
      const pdb = params.pdbId?.trim().toUpperCase() || undefined;
      const chain = params.chain?.trim().toUpperCase() || undefined;
      const seqHash = params.sequenceHash?.trim().toLowerCase() || undefined;
      const strHash = params.structureHash?.trim().toLowerCase() || undefined;

      let exact: ProteinRegistryRecord | undefined;
      let matchType: DuplicateCheckResult['matchType'];
      let variant: ProteinRegistryRecord | undefined;

      if (s.policies.enableProteinDedup) {
        if (pdb && chain) {
          exact = s.proteinRegistry.find((p) => p.pdbId === pdb && p.chain === chain);
          if (exact) matchType = 'pdb_chain';
        }
        if (!exact && strHash) {
          exact = s.proteinRegistry.find((p) => p.structureHash === strHash);
          if (exact) matchType = 'exact_sha256';
        }
        if (!exact && acc) {
          exact = s.proteinRegistry.find((p) => p.uniprotAccession === acc && (p.isoform || 'canonical') === iso && !pdb && !p.pdbId);
          if (exact) matchType = 'uniprot_isoform';
          else if (s.policies.strictIsoformSeparation) {
            variant = s.proteinRegistry.find((p) => p.uniprotAccession === acc);
          }
        }
        if (!exact && !variant && seqHash) {
          exact = s.proteinRegistry.find((p) => p.sequenceHash === seqHash && (!pdb || p.pdbId === pdb));
          if (exact) matchType = 'sequence_hash';
        }
      }

      const now = new Date().toISOString();
      if (exact) {
        s.stats.duplicateProteinsDetected += 1;
        exact.updatedAt = now;
        this.pushLog('protein', 'dedup_check', 'duplicate_prevented', `Matched existing protein "${exact.proteinName}" via ${matchType}.`, params.actorId);
        this.persist();
        return {
          duplicate: {
            isDuplicate: true,
            matchType,
            relationship: 'identical',
            existingId: exact.registryId,
            existingTitle: exact.proteinName,
            existingLocation: 'Protein Registry',
            existingCreatedAt: exact.createdAt,
            message: `Existing protein record matched via ${matchType?.toUpperCase()}.`,
          },
          record: exact,
        };
      }

      const rec: ProteinRegistryRecord = {
        registryId: `prt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        proteinName: params.proteinName,
        uniprotAccession: acc,
        isoform: iso,
        pdbId: pdb,
        chain,
        organism: params.organism,
        sequenceHash: seqHash,
        structureHash: strHash,
        relatedRecordIds: variant ? [variant.registryId] : [],
        createdAt: now,
        updatedAt: now,
      };
      if (variant) {
        variant.relatedRecordIds = Array.from(new Set([...variant.relatedRecordIds, rec.registryId]));
        this.pushLog('protein', 'variant_linked', 'variant_linked', `Kept isoform/structure "${pdb || iso}" separate for ${acc}.`, params.actorId);
      } else {
        this.pushLog('protein', 'registered', 'registered', `Registered protein "${rec.proteinName}" (${acc || pdb || 'custom'}).`, params.actorId);
      }
      s.proteinRegistry.unshift(rec);
      this.persist();
      return {
        duplicate: variant
          ? {
              isDuplicate: true,
              matchType: 'uniprot_isoform',
              relationship: 'isoform_or_structure_variant',
              existingId: variant.registryId,
              existingTitle: variant.proteinName,
              existingLocation: 'Protein Registry',
              existingCreatedAt: variant.createdAt,
              message: `Different isoform or experimental structure of ${acc}. Kept separate and cross-linked.`,
            }
          : { isDuplicate: false, message: 'Protein registered cleanly.' },
        record: rec,
      };
    });
  }

  // ====================================================
  // 5. AI OUTPUT IDEMPOTENCY DEDUPLICATION
  // ====================================================
  public async checkOrRegisterAiOutput(params: {
    ownerId: string;
    idempotencyKey?: string;
    outputContent: string;
    recordId: string;
    module: string;
  }): Promise<{ isDuplicate: boolean; existingRecordId?: string; sha256: string }> {
    return this.withLock(() => {
      const s = this.ensureLoaded();
      const sha256 = sha256Hex(params.outputContent);
      if (!s.policies.enableAiOutputDedup) {
        return { isDuplicate: false, sha256 };
      }
      if (params.idempotencyKey) {
        const hit = s.aiOutputKeys.find((k) => k.idempotencyKey === params.idempotencyKey && k.ownerId === params.ownerId);
        if (hit) {
          s.stats.duplicateAiOutputsPrevented += 1;
          this.pushLog('ai_output', 'idempotency_check', 'duplicate_prevented', `Returned existing record ${hit.recordId} for retried key ${params.idempotencyKey}.`, params.ownerId);
          this.persist();
          return { isDuplicate: true, existingRecordId: hit.recordId, sha256 };
        }
      }
      const sameHash = s.aiOutputKeys.find((k) => k.outputHash === sha256 && k.ownerId === params.ownerId && k.module === params.module);
      if (sameHash) {
        s.stats.duplicateAiOutputsPrevented += 1;
        this.pushLog('ai_output', 'hash_check', 'duplicate_prevented', `Identical AI output hash matched existing record ${sameHash.recordId}.`, params.ownerId);
        this.persist();
        return { isDuplicate: true, existingRecordId: sameHash.recordId, sha256 };
      }

      s.aiOutputKeys.unshift({
        idempotencyKey: params.idempotencyKey || `auto_${sha256.slice(0, 16)}`,
        outputHash: sha256,
        ownerId: params.ownerId,
        recordId: params.recordId,
        module: params.module,
        createdAt: new Date().toISOString(),
      });
      if (s.aiOutputKeys.length > 500) s.aiOutputKeys.length = 500;
      this.persist();
      return { isDuplicate: false, sha256 };
    });
  }

  // ====================================================
  // 6. ADMIN DATA INTEGRITY DASHBOARD, POLICIES & REVERSIBLE MERGE
  // ====================================================
  public listUserFiles(ownerId: string): FileRegistryRecord[] {
    return this.ensureLoaded().fileRegistry.filter((f) => f.ownerId === ownerId);
  }

  public getAdminOverview(): DataIntegrityOverview {
    const s = this.ensureLoaded();
    return {
      stats: {
        totalFiles: s.fileRegistry.length,
        duplicateUploadsPrevented: s.stats.duplicateUploadsPrevented,
        duplicatePapersPrevented: s.stats.duplicatePapersPrevented,
        duplicateCompoundsDetected: s.stats.duplicateCompoundsDetected,
        duplicateProteinsDetected: s.stats.duplicateProteinsDetected,
        duplicateAiOutputsPrevented: s.stats.duplicateAiOutputsPrevented,
        storageBytesSaved: s.stats.storageBytesSaved,
        pendingReviews: s.duplicateReviewQueue.filter((r) => r.status === 'pending').length,
        failedChecks: s.stats.failedChecks,
      },
      policies: s.policies,
      reviewQueue: s.duplicateReviewQueue.slice(0, 100),
      mergeHistory: s.recordMergeHistory.slice(0, 80),
      recentLogs: s.duplicateDetectionLogs.slice(0, 120),
    };
  }

  public updatePolicies(patch: Partial<DuplicatePolicySettings>, actorId: string): DuplicatePolicySettings {
    const s = this.ensureLoaded();
    s.policies = {
      ...s.policies,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.pushLog('document', 'policy_updated', 'registered', `Updated deduplication policies.`, actorId);
    this.persist();
    return s.policies;
  }

  public async resolveReview(
    reviewId: string,
    action: 'merge' | 'keep_separate',
    actorId: string
  ): Promise<{ review: DuplicateReviewItem; mergeEntry?: RecordMergeHistoryEntry }> {
    return this.withLock(() => {
      const s = this.ensureLoaded();
      const review = s.duplicateReviewQueue.find((r) => r.id === reviewId);
      if (!review) throw new Error('Duplicate review item not found.');
      const now = new Date().toISOString();
      review.status = action === 'merge' ? 'merged' : 'kept_separate';
      review.resolvedAt = now;
      review.resolvedBy = actorId;

      let mergeEntry: RecordMergeHistoryEntry | undefined;
      if (action === 'merge') {
        let snapshot: Record<string, unknown> = { id: review.recordBId, title: review.recordBTitle };
        if (review.dataType === 'paper') {
          const rec = s.researchPaperRegistry.find((p) => p.registryId === review.recordBId);
          if (rec) snapshot = { ...rec };
        } else if (review.dataType === 'compound') {
          const rec = s.compoundRegistry.find((c) => c.registryId === review.recordBId);
          if (rec) snapshot = { ...rec };
        }
        mergeEntry = {
          mergeId: `mrg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          dataType: review.dataType,
          primaryId: review.recordAId,
          mergedId: review.recordBId,
          mergedSnapshot: snapshot,
          mergedBy: actorId,
          mergedAt: now,
          status: 'merged',
        };
        s.recordMergeHistory.unshift(mergeEntry);
      }

      this.pushLog(
        review.dataType,
        `review_${action}`,
        'registered',
        `Admin ${action === 'merge' ? 'merged' : 'kept separate'} ${review.recordATitle} & ${review.recordBTitle}.`,
        actorId
      );
      this.persist();
      return { review, mergeEntry };
    });
  }

  public async restoreMerge(mergeId: string, actorId: string): Promise<RecordMergeHistoryEntry> {
    return this.withLock(() => {
      const s = this.ensureLoaded();
      const entry = s.recordMergeHistory.find((m) => m.mergeId === mergeId);
      if (!entry) throw new Error('Merge history entry not found.');
      if (entry.status === 'restored') return entry;
      entry.status = 'restored';
      entry.restoredAt = new Date().toISOString();
      entry.restoredBy = actorId;
      this.pushLog(entry.dataType, 'merge_restored', 'registered', `Restored merged record ${entry.mergedId}.`, actorId);
      this.persist();
      return entry;
    });
  }
}

export const DuplicateDetectionService = new DuplicateDetectionServiceClass();
