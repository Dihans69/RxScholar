import { beforeEach, describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import {
  PresentationAccessError,
  PresentationNotFoundError,
  PresentationQuotaError,
  PresentationRepository,
  PresentationValidationError,
} from '../../src/server/presentationRepository';
import {
  parseCsvToChartSpec,
  PresentationAIService,
} from '../../src/server/presentationAIService';
import {
  buildPptxUint8Array,
  importPptxFromArrayBuffer,
} from '../../src/services/pptxExportImportService';
import type { PresentationDocument } from '../../src/types/presentationTypes';

const USER_A = { uid: 'user_alice', email: 'alice@rxscholar.edu', isAdmin: false };
const USER_B = { uid: 'user_bob', email: 'bob@rxscholar.edu', isAdmin: false };
const ADMIN = { uid: 'admin_root', email: 'admin@rxscholar.edu', isAdmin: true };

function buildSampleDeck(ownerId = USER_A.uid): PresentationDocument {
  const now = new Date().toISOString();
  return {
    id: 'pres_test_01',
    ownerId,
    title: 'Liposomal & LNP Drug Delivery',
    subtitle: 'Formulation & Critical Quality Attributes',
    topic: 'Lipid Nanoparticle Formulation',
    purpose: 'pharmaceutical-formulation',
    inputMode: 'topic',
    visualMode: 'animated-3d',
    academicLevel: 'M.Pharm',
    targetAudience: 'Formulation Scientists',
    tone: 'Scholarly & Concise',
    language: 'English',
    durationMinutes: 15,
    aspectRatio: '16:9',
    themeId: 'clinical-teal',
    accentColor: '#0D9488',
    fontChoice: 'sans',
    presenterName: 'Dr. Alice Researcher',
    visibility: 'private',
    status: 'ready',
    versionNumber: 1,
    references: [
      {
        id: 'ref1',
        citationKey: 'Hou2021',
        formattedText: 'Hou X, et al. (2021). Lipid nanoparticles for mRNA delivery. Nat Rev Mater.',
        verified: true,
      },
    ],
    slides: [
      {
        id: 's1',
        slideNumber: 1,
        layout: 'title',
        title: 'Liposomal & LNP Drug Delivery',
        subtitle: 'Formulation & CQAs',
        transition: { type: 'fade', durationMs: 450, pptxCompatible: true, pptxTag: 'fade' },
        elements: [
          {
            id: 'e1_h',
            type: 'heading',
            x: 7,
            y: 22,
            w: 85,
            h: 20,
            rotation: 0,
            zIndex: 2,
            opacity: 1,
            text: 'Liposomal & LNP Drug Delivery',
            fontSize: 32,
            fontWeight: 'bold',
          },
          {
            id: 'e1_b',
            type: 'bullets',
            x: 7,
            y: 55,
            w: 80,
            h: 25,
            rotation: 0,
            zIndex: 2,
            opacity: 1,
            bullets: ['Ionizable lipids mediate endosomal escape', 'PEG-2000 stabilizes colloidal size'],
          },
        ],
        animations: [
          {
            id: 'anim1',
            elementId: 'e1_b',
            phase: 'entrance',
            effect: 'fade-in',
            trigger: 'on-click',
            delayMs: 0,
            durationMs: 450,
            orderIndex: 0,
            pptxCompatible: true,
            pptxPresetId: 10,
          },
        ],
        speakerNotes: 'Introduce lipid nanoparticle composition and stealth PEG shell.',
        citationKeys: ['Hou2021'],
      },
      {
        id: 's2',
        slideNumber: 2,
        layout: 'comparison-table',
        title: 'Comparison & Release Kinetics',
        transition: { type: 'push', durationMs: 500, direction: 'left', pptxCompatible: true, pptxTag: 'push' },
        elements: [
          {
            id: 'e2_h',
            type: 'heading',
            x: 5,
            y: 5,
            w: 90,
            h: 12,
            rotation: 0,
            zIndex: 2,
            opacity: 1,
            text: 'Comparison & Release Kinetics',
            fontSize: 24,
            fontWeight: 'bold',
          },
          {
            id: 'e2_t',
            type: 'table',
            x: 5,
            y: 20,
            w: 44,
            h: 55,
            rotation: 0,
            zIndex: 2,
            opacity: 1,
            tableHeaders: ['CQA Parameter', 'Target Spec'],
            tableRows: [
              ['Z-Average Size', '70–95 nm'],
              ['PDI', '< 0.15'],
            ],
          },
          {
            id: 'e2_c',
            type: 'chart',
            x: 51,
            y: 20,
            w: 44,
            h: 55,
            rotation: 0,
            zIndex: 2,
            opacity: 1,
            chartSpec: {
              chartType: 'bar',
              title: 'Encapsulation Efficiency',
              xAxisLabel: 'Batch',
              yAxisLabel: 'EE (%)',
              labels: ['Batch A', 'Batch B'],
              series: [{ name: 'mRNA EE %', values: [92, 95] }],
              sourceLabel: 'CSV Formulation Data',
              isIllustrativePlaceholder: false,
            },
          },
        ],
        animations: [],
        speakerNotes: 'Highlight low polydispersity index and reproducible microfluidic mixing.',
        citationKeys: [],
      },
      {
        id: 's3',
        slideNumber: 3,
        layout: 'model-3d',
        title: '3D LNP Structural Architecture',
        transition: { type: 'zoom-3d-morph', durationMs: 600, pptxCompatible: false },
        elements: [
          {
            id: 'e3_h',
            type: 'heading',
            x: 5,
            y: 5,
            w: 90,
            h: 12,
            rotation: 0,
            zIndex: 2,
            opacity: 1,
            text: '3D LNP Structural Architecture',
            fontSize: 24,
            fontWeight: 'bold',
          },
          {
            id: 'e3_m',
            type: 'model3d',
            x: 42,
            y: 20,
            w: 52,
            h: 65,
            rotation: 0,
            zIndex: 3,
            opacity: 1,
            model3dSpec: {
              modelId: 'model-3d-lnp',
              modelName: 'mRNA Lipid Nanoparticle (LNP) Assembly',
              format: 'procedural',
              sourceType: 'verified-procedural',
              authenticityLabel: 'conceptual-educational',
              proceduralType: 'lnp_nanoparticle',
              autoRotate: true,
              cameraMode: 'perspective',
              lightingPreset: 'studio-neutral',
              backgroundHex: '#0F172A',
              wireframe: false,
              explodeFactor: 0.2,
            },
          },
        ],
        animations: [],
        speakerNotes: 'Interactive LNP cutaway demonstrates ionizable lipid core.',
        citationKeys: [],
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

describe('RxScholar AI PPT, Animation & 3D Presentation Studio', () => {
  beforeEach(() => {
    PresentationRepository._resetForTests();
  });

  it('enforces strict user ownership, versioning, duplicate, soft-delete, restore, and sharing', () => {
    const saved = PresentationRepository.createOrSavePresentation(buildSampleDeck(), USER_A, 'v1 init');
    expect(saved.ownerId).toBe(USER_A.uid);
    expect(saved.versionNumber).toBe(1);

    // User B cannot access, modify, or delete User A's private deck
    expect(() => PresentationRepository.getPresentation(saved.id, USER_B)).toThrow(PresentationAccessError);
    expect(() =>
      PresentationRepository.createOrSavePresentation({ id: saved.id, title: 'Hijack' }, USER_B)
    ).toThrow(PresentationAccessError);
    expect(() => PresentationRepository.softDeletePresentation(saved.id, USER_B)).toThrow(PresentationAccessError);

    // User A edits -> v2 created, and User A can restore v1
    const v1List = PresentationRepository.listVersions(saved.id, USER_A);
    const v1Id = v1List[0].id;
    const edited = PresentationRepository.createOrSavePresentation(
      { id: saved.id, title: 'Updated LNP Title' },
      USER_A,
      'Renamed'
    );
    expect(edited.versionNumber).toBe(2);
    expect(edited.title).toBe('Updated LNP Title');

    const restored = PresentationRepository.restoreVersion(saved.id, v1Id, USER_A);
    expect(restored.title).toBe('Liposomal & LNP Drug Delivery');
    expect(restored.versionNumber).toBe(3);

    // Duplicate & Soft delete & Recycle bin restore
    const copy = PresentationRepository.duplicatePresentation(saved.id, USER_A);
    expect(copy.id).not.toBe(saved.id);
    expect(copy.title).toContain('(Copy)');

    PresentationRepository.softDeletePresentation(copy.id, USER_A, false);
    expect(PresentationRepository.listUserPresentations(USER_A, { includeDeleted: false }).length).toBe(1);
    const recovered = PresentationRepository.restoreDeletedPresentation(copy.id, USER_A);
    expect(recovered.isDeleted).toBe(false);

    // Share link toggle
    const shared = PresentationRepository.updateShareSettings(saved.id, 'shared', USER_A);
    expect(shared.visibility).toBe('shared');
    expect(shared.shareToken).toBeTruthy();
    const resolved = PresentationRepository.getSharedPresentationByToken(shared.shareToken!);
    expect(resolved.id).toBe(saved.id);

    PresentationRepository.updateShareSettings(saved.id, 'private', USER_A);
    expect(() => PresentationRepository.getSharedPresentationByToken(shared.shareToken!)).toThrow(
      PresentationNotFoundError
    );
  });

  it('builds genuinely editable OOXML .pptx with transitions, timing, tables, charts, notes and round-trips via PPTX importer', async () => {
    const deck = buildSampleDeck();
    const { bytes, compatibilityNotes } = await buildPptxUint8Array(deck);
    expect(bytes.byteLength).toBeGreaterThan(5000);
    expect(compatibilityNotes.some((n) => n.includes('3D scene rendered as PowerPoint raster fallback'))).toBe(true);
    expect(compatibilityNotes.some((n) => n.includes('zoom-3d-morph'))).toBe(true);

    const zip = await JSZip.loadAsync(bytes);
    const s1Xml = await zip.file('ppt/slides/slide1.xml')!.async('string');
    const s2Xml = await zip.file('ppt/slides/slide2.xml')!.async('string');
    const s3Notes = await zip.file('ppt/notesSlides/notesSlide3.xml')!.async('string');

    expect(s1Xml).toContain('Liposomal &amp; LNP Drug Delivery');
    expect(s1Xml).toContain('<p:transition');
    expect(s1Xml).toContain('<p:fade/>');
    expect(s1Xml).toContain('<p:timing>');
    expect(s2Xml).toContain('<a:tbl>');
    expect(s2Xml).toContain('Z-Average Size');
    expect(s3Notes).toContain('RxScholar 3D Disclosure');

    // Genuine round-trip import
    const { presentation: imported, importWarnings } = await importPptxFromArrayBuffer(
      bytes,
      'lnp_deck.pptx',
      USER_A.uid
    );
    expect(imported.slides.length).toBeGreaterThanOrEqual(3);
    expect(imported.slides[0].title).toContain('Liposomal & LNP Drug Delivery');
    const tableSlide = imported.slides[1];
    expect(tableSlide.elements.some((e) => e.type === 'table')).toBe(true);
    expect(tableSlide.speakerNotes).toContain('polydispersity');
    expect(importWarnings.some((w) => w.includes('chart'))).toBe(true);
  });

  it('parses CSV numeric datasets cleanly and blocks SSRF URLs', async () => {
    const chart = parseCsvToChartSpec('Time_hr,Plasma_Cp\n0,0\n2,18.4\n6,9.2', 'PK Curve');
    expect(chart.labels).toEqual(['0', '2', '6']);
    expect(chart.series[0].values).toEqual([0, 18.4, 9.2]);
    expect(chart.isIllustrativePlaceholder).toBe(false);

    await expect(
      PresentationAIService.extractSourceMaterial({ mode: 'url', url: 'http://127.0.0.1:3000/secret' }, USER_A)
    ).rejects.toThrow(PresentationValidationError);

    await expect(
      PresentationAIService.extractSourceMaterial(
        { mode: 'url', url: 'http://169.254.169.254/latest/meta-data/' },
        USER_A
      )
    ).rejects.toThrow(PresentationValidationError);
  });

  it('validates 3D model binaries (.glb, .obj) and rejects disguised executables', () => {
    // Valid minimal GLB header ('glTF' + version 2 + length)
    const glbBuf = Buffer.alloc(20);
    glbBuf.write('glTF', 0, 'ascii');
    glbBuf.writeUInt32LE(2, 4);
    glbBuf.writeUInt32LE(20, 8);
    const glbModel = PresentationRepository.validateAndRegister3DModel(
      {
        name: 'Valid Liposome Mesh',
        format: 'glb',
        fileName: 'liposome.glb',
        base64Content: glbBuf.toString('base64'),
      },
      USER_A
    );
    expect(glbModel.format).toBe('glb');

    // Valid OBJ
    const objModel = PresentationRepository.validateAndRegister3DModel(
      {
        name: 'Tablet Die Geometry',
        format: 'obj',
        fileName: 'die.obj',
        base64Content: Buffer.from('v 0.0 0.0 0.0\nv 1.0 0.0 0.0\nv 0.0 1.0 0.0\nf 1 2 3\n').toString('base64'),
      },
      USER_A
    );
    expect(objModel.format).toBe('obj');

    // Malicious MZ executable disguised as .glb
    expect(() =>
      PresentationRepository.validateAndRegister3DModel(
        {
          name: 'Fake Binary',
          format: 'glb',
          fileName: 'malware.glb',
          base64Content: Buffer.from('MZ\x90\x00\x03\x00\x00\x00').toString('base64'),
        },
        USER_A
      )
    ).toThrow(PresentationValidationError);
  });

  it('evaluates slide quality and enforces Admin controls, quotas, and real analytics', async () => {
    const deck = buildSampleDeck();
    deck.slides[0].elements.push({
      id: 'dense_text',
      type: 'bullets',
      x: 5,
      y: 20,
      w: 80,
      h: 60,
      rotation: 0,
      zIndex: 2,
      opacity: 1,
      bullets: Array.from({ length: 8 }, () => 'Word '.repeat(14).trim()),
    });
    const report = PresentationAIService.evaluatePresentationQuality(deck);
    expect(report.overallScore).toBeLessThan(100);
    expect(report.issues.some((i) => i.category === 'density')).toBe(true);
    expect(report.issues.some((i) => i.category === 'export-compatibility')).toBe(true);

    // Non-admin cannot change settings or templates
    expect(() =>
      PresentationRepository.updateSettings({ maxSlidesHardLimit: 50 }, USER_A)
    ).toThrow(PresentationAccessError);

    const updatedSettings = PresentationRepository.updateSettings({ maxSlidesHardLimit: 24 }, ADMIN);
    expect(updatedSettings.maxSlidesHardLimit).toBe(24);

    // Quota enforcement on slide count exceeding tier max (free tier default = 15)
    expect(() => PresentationRepository.checkRateLimitAndQuota(USER_A, 18)).toThrow(PresentationQuotaError);

    PresentationRepository.createOrSavePresentation(deck, USER_A);
    PresentationRepository.recordExport({
      presentationId: deck.id,
      userId: USER_A.uid,
      format: 'pptx',
      slideCount: 3,
      includedAnimations: true,
      included3DSnapshots: true,
      compatibilityNotes: 'Verified',
    });

    const analytics = await PresentationRepository.getAdminOverviewAnalytics();
    expect(analytics.totalDecks).toBe(1);
    expect(analytics.totalSlides).toBe(3);
    expect(analytics.totalExports).toBe(1);
  });
});
