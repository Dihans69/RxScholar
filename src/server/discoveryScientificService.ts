import { createHash } from 'node:crypto';
import { validateHttpsUrl } from './integrationConfigService';
import { ScientificApisService } from './scientificApisService';
import { ResearchDrugLabComputeService } from './researchDrugLabComputeService';
import { DuplicateDetectionService } from './duplicateDetectionService';
import type {
  AminoAcidCount,
  DiscoveryCompoundRecord,
  DiscoveryProteinRecord,
  DrugTargetInteractionRecord,
  InterProDomain,
  NaturalProductRecord,
  ProteinSequenceAnalysis,
} from '../types/discoveryAi';

const DISCOVERY_ALLOWED_HOSTS = new Set([
  'eutils.ncbi.nlm.nih.gov',
  'www.ebi.ac.uk',
  'api.crossref.org',
  'api.openalex.org',
  'clinicaltrials.gov',
  'pubchem.ncbi.nlm.nih.gov',
  'rest.uniprot.org',
  'data.rcsb.org',
  'search.rcsb.org',
  'files.rcsb.org',
  'alphafold.ebi.ac.uk',
  'api.fda.gov',
  'rest.ensembl.org',
  'lotus.naturalproducts.net',
]);

interface CacheItem {
  expiresAt: number;
  value: unknown;
}
const cache = new Map<string, CacheItem>();

function assertDiscoveryUrl(rawUrl: string): URL {
  const parsed = validateHttpsUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();
  if (!DISCOVERY_ALLOWED_HOSTS.has(host)) {
    throw new Error(`Blocked host "${host}": not in Discovery AI verified HTTPS allowlist.`);
  }
  return parsed;
}

async function fetchJson<T>(
  url: string,
  init: RequestInit = {},
  ttlMs = 180_000,
  timeoutMs = 10_000
): Promise<T> {
  assertDiscoveryUrl(url);
  const key = `${init.method || 'GET'}:${url}:${typeof init.body === 'string' ? init.body : ''}`;
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.value as T;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'RxScholarDiscoveryAI/1.0 (mailto:research@rxscholar.edu)',
        ...(init.headers || {}),
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
    }
    const data = (await res.json()) as T;
    if (cache.size > 400) cache.clear();
    cache.set(key, { value: data, expiresAt: Date.now() + ttlMs });
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(url: string, ttlMs = 300_000, timeoutMs = 12_000): Promise<string> {
  assertDiscoveryUrl(url);
  const key = `TXT:${url}`;
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    return String(hit.value);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'RxScholarDiscoveryAI/1.0' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
    }
    const text = await res.text();
    if (text.length > 18_000_000) {
      throw new Error('Structure file exceeds 18 MB safe transfer limit.');
    }
    if (cache.size > 100) cache.clear();
    cache.set(key, { value: text, expiresAt: Date.now() + ttlMs });
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

// ====================================================
// DETERMINISTIC AMINO ACID PROPERTIES (AVERAGE MASSES, EMBOSS pKa, KYTE-DOOLITTLE)
// ====================================================
const AA_INFO: Record<
  string,
  { name: string; mw: number; kd: number; cat: AminoAcidCount['category'] }
> = {
  A: { name: 'Alanine', mw: 71.0788, kd: 1.8, cat: 'hydrophobic' },
  R: { name: 'Arginine', mw: 156.1875, kd: -4.5, cat: 'positive' },
  N: { name: 'Asparagine', mw: 114.1038, kd: -3.5, cat: 'polar' },
  D: { name: 'Aspartic acid', mw: 115.0886, kd: -3.5, cat: 'negative' },
  C: { name: 'Cysteine', mw: 103.1388, kd: 2.5, cat: 'special' },
  E: { name: 'Glutamic acid', mw: 129.1155, kd: -3.5, cat: 'negative' },
  Q: { name: 'Glutamine', mw: 128.1307, kd: -3.5, cat: 'polar' },
  G: { name: 'Glycine', mw: 57.0519, kd: -0.4, cat: 'special' },
  H: { name: 'Histidine', mw: 137.1411, kd: -3.2, cat: 'positive' },
  I: { name: 'Isoleucine', mw: 113.1594, kd: 4.5, cat: 'hydrophobic' },
  L: { name: 'Leucine', mw: 113.1594, kd: 3.8, cat: 'hydrophobic' },
  K: { name: 'Lysine', mw: 128.1741, kd: -3.9, cat: 'positive' },
  M: { name: 'Methionine', mw: 131.1926, kd: 1.9, cat: 'hydrophobic' },
  F: { name: 'Phenylalanine', mw: 147.1766, kd: 2.8, cat: 'hydrophobic' },
  P: { name: 'Proline', mw: 97.1167, kd: -1.6, cat: 'special' },
  S: { name: 'Serine', mw: 87.0782, kd: -0.8, cat: 'polar' },
  T: { name: 'Threonine', mw: 101.1051, kd: -0.7, cat: 'polar' },
  W: { name: 'Tryptophan', mw: 186.2132, kd: -0.9, cat: 'hydrophobic' },
  Y: { name: 'Tyrosine', mw: 163.176, kd: -1.3, cat: 'polar' },
  V: { name: 'Valine', mw: 99.1326, kd: 4.2, cat: 'hydrophobic' },
};

const PKA_POS = { Nterm: 8.6, K: 10.8, R: 12.5, H: 6.5 };
const PKA_NEG = { Cterm: 3.6, D: 3.9, E: 4.1, C: 8.5, Y: 10.1 };

export function cleanFastaSequence(input: string): { header: string; sequence: string } {
  const lines = String(input || '')
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  let header = 'Custom Sequence';
  const seqParts: string[] = [];
  for (const line of lines) {
    if (line.startsWith('>')) {
      header = line.slice(1).trim() || header;
    } else {
      seqParts.push(line.replace(/[^A-Za-z]/g, '').toUpperCase());
    }
  }
  return { header, sequence: seqParts.join('') };
}

function netChargeAtPh(counts: Record<string, number>, ph: number): number {
  const pos =
    1 / (1 + Math.pow(10, ph - PKA_POS.Nterm)) +
    (counts.K || 0) / (1 + Math.pow(10, ph - PKA_POS.K)) +
    (counts.R || 0) / (1 + Math.pow(10, ph - PKA_POS.R)) +
    (counts.H || 0) / (1 + Math.pow(10, ph - PKA_POS.H));
  const neg =
    1 / (1 + Math.pow(10, PKA_NEG.Cterm - ph)) +
    (counts.D || 0) / (1 + Math.pow(10, PKA_NEG.D - ph)) +
    (counts.E || 0) / (1 + Math.pow(10, PKA_NEG.E - ph)) +
    (counts.C || 0) / (1 + Math.pow(10, PKA_NEG.C - ph)) +
    (counts.Y || 0) / (1 + Math.pow(10, PKA_NEG.Y - ph));
  return pos - neg;
}

export function analyzeProteinSequence(fastaOrRaw: string): ProteinSequenceAnalysis {
  const { sequence } = cleanFastaSequence(fastaOrRaw);
  const validSeq = sequence
    .split('')
    .filter((ch) => Boolean(AA_INFO[ch]))
    .join('');
  if (validSeq.length === 0) {
    throw new Error('No valid standard amino acid residues (A–Y) found in sequence.');
  }

  const counts: Record<string, number> = {};
  let mw = 18.01528; // H2O terminal mass
  let kdSum = 0;

  for (const ch of validSeq) {
    counts[ch] = (counts[ch] || 0) + 1;
    mw += AA_INFO[ch].mw;
    kdSum += AA_INFO[ch].kd;
  }

  const n = validSeq.length;
  // Bisection pI (EMBOSS pKa set)
  let low = 0;
  let high = 14;
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2;
    const ch = netChargeAtPh(counts, mid);
    if (ch > 0) low = mid;
    else high = mid;
  }
  const pI = Number(((low + high) / 2).toFixed(2));
  const charge74 = Number(netChargeAtPh(counts, 7.4).toFixed(2));
  const gravy = Number((kdSum / n).toFixed(3));
  const xAla = ((counts.A || 0) / n) * 100;
  const xVal = ((counts.V || 0) / n) * 100;
  const xIle = ((counts.I || 0) / n) * 100;
  const xLeu = ((counts.L || 0) / n) * 100;
  const aliphaticIndex = Number((xAla + 2.9 * xVal + 3.9 * (xIle + xLeu)).toFixed(2));
  const extReduced = (counts.Y || 0) * 1490 + (counts.W || 0) * 5500;
  const aromaticity = Number(((((counts.F || 0) + (counts.W || 0) + (counts.Y || 0)) / n) * 100).toFixed(2));

  const composition: AminoAcidCount[] = Object.entries(AA_INFO)
    .map(([code, meta]) => {
      const count = counts[code] || 0;
      return {
        code,
        name: meta.name,
        count,
        percentage: Number(((count / n) * 100).toFixed(2)),
        category: meta.cat,
      };
    })
    .sort((a, b) => b.count - a.count);

  return {
    sequenceLength: n,
    sequenceHashSha256: sha256(validSeq),
    molecularWeightDa: Number(mw.toFixed(2)),
    molecularWeightKDa: Number((mw / 1000).toFixed(3)),
    isoelectricPoint: pI,
    netChargeAtPh74: charge74,
    gravyHydropathy: gravy,
    aliphaticIndex,
    extinctionCoeffReduced: extReduced,
    aromaticityPct: aromaticity,
    composition,
    methodNote:
      'Deterministic physicochemical calculation using IUPAC average residue masses, EMBOSS pKa values (bisection pI), Kyte-Doolittle hydropathy (GRAVY), Ikai aliphatic index, and Pace reduced molar extinction coefficient (280 nm).',
  };
}

function calcLipinskiVeberGhose(d: {
  mw: number;
  xlogP?: number;
  hbd?: number;
  hba?: number;
  tpsa?: number;
  rotatableBonds?: number;
  heavyAtomCount?: number;
}) {
  let violations = 0;
  if (d.mw > 500) violations += 1;
  if (typeof d.xlogP === 'number' && d.xlogP > 5) violations += 1;
  if (typeof d.hbd === 'number' && d.hbd > 5) violations += 1;
  if (typeof d.hba === 'number' && d.hba > 10) violations += 1;

  const veberCompliant =
    (typeof d.rotatableBonds === 'number' ? d.rotatableBonds <= 10 : true) &&
    (typeof d.tpsa === 'number' ? d.tpsa <= 140 : true);

  const ghoseCompliant =
    d.mw >= 160 &&
    d.mw <= 480 &&
    (typeof d.xlogP === 'number' ? d.xlogP >= -0.4 && d.xlogP <= 5.6 : true) &&
    (typeof d.heavyAtomCount === 'number' ? d.heavyAtomCount >= 20 && d.heavyAtomCount <= 70 : true);

  return { lipinskiViolations: violations, veberCompliant, ghoseCompliant };
}

export class DiscoveryScientificServiceClass {
  // ====================================================
  // 1. PROTEIN INTELLIGENCE (UNIPROT + RCSB PDB + ALPHAFOLD + INTERPRO)
  // ====================================================
  public async lookupProteinFull(
    rawQuery: string,
    userId = 'system',
    projectId?: string
  ): Promise<{ protein: DiscoveryProteinRecord; warnings: string[]; duplicateNote?: string }> {
    const query = String(rawQuery || '').trim();
    if (!query) throw new Error('Enter a protein name, gene symbol, UniProt accession, or PDB ID.');

    const warnings: string[] = [];
    const isPdbId = /^[0-9][A-Za-z0-9]{3}$/.test(query);
    const isUniProtAcc = /^[OPQ][0-9][A-Z0-9]{3}[0-9](-\d+)?$|^[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2}(-\d+)?$/i.test(query);

    let uniprotEntry: any = null;
    let resolvedPdbId: string | undefined = isPdbId ? query.toUpperCase() : undefined;

    // Step 1: Resolve PDB → UniProt if user passed a PDB ID
    if (isPdbId) {
      try {
        const entry = await fetchJson<any>(`https://data.rcsb.org/rest/v1/core/polymer_entity/${resolvedPdbId}/1`);
        const acc = entry?.rcsb_polymer_entity_container_identifiers?.uniprot_ids?.[0];
        if (acc) {
          uniprotEntry = await fetchJson<any>(`https://rest.uniprot.org/uniprotkb/${encodeURIComponent(acc)}.json`);
        }
      } catch (e: any) {
        warnings.push(`RCSB PDB lookup for ${resolvedPdbId}: ${e?.message || 'not found'}`);
      }
    }

    // Step 2: UniProt accession or search
    if (!uniprotEntry) {
      try {
        if (isUniProtAcc) {
          uniprotEntry = await fetchJson<any>(
            `https://rest.uniprot.org/uniprotkb/${encodeURIComponent(query.toUpperCase())}.json`
          );
        } else {
          const searchUrl = `https://rest.uniprot.org/uniprotkb/search?query=${encodeURIComponent(
            `(${query}) AND (reviewed:true)`
          )}&size=5&format=json`;
          let searchData = await fetchJson<any>(searchUrl);
          if (!searchData?.results?.length) {
            searchData = await fetchJson<any>(
              `https://rest.uniprot.org/uniprotkb/search?query=${encodeURIComponent(query)}&size=5&format=json`
            );
          }
          const preferredHuman = searchData?.results?.find((r: any) => r?.organism?.taxonId === 9606);
          uniprotEntry = preferredHuman || searchData?.results?.[0] || null;
        }
      } catch (e: any) {
        warnings.push(`UniProt query failed: ${e?.message || 'unavailable'}`);
      }
    }

    if (!uniprotEntry) {
      throw new Error(`No matching protein found in UniProt for "${query}". Try a gene symbol (e.g., EGFR, TP53), UniProt accession (e.g., P00533), or PDB ID (e.g., 1M17).`);
    }

    const acc: string = uniprotEntry.primaryAccession || query.toUpperCase();
    const proteinName: string =
      uniprotEntry.proteinDescription?.recommendedName?.fullName?.value ||
      uniprotEntry.proteinDescription?.submissionNames?.[0]?.fullName?.value ||
      acc;
    const geneName: string | undefined = uniprotEntry.genes?.[0]?.geneName?.value;
    const organism: string = uniprotEntry.organism?.scientificName || 'Unknown organism';
    const seq: string = uniprotEntry.sequence?.value || '';
    const fastaSequence = `>sp|${acc}|${uniprotEntry.uniProtkbId || geneName || acc} ${proteinName} OS=${organism}\n${seq}`;
    const analysis = analyzeProteinSequence(seq);

    const comments: any[] = Array.isArray(uniprotEntry.comments) ? uniprotEntry.comments : [];
    const functionSummary =
      comments
        .filter((c) => c.commentType === 'FUNCTION')
        .flatMap((c) => c.texts || [])
        .map((t: any) => t.value)
        .filter(Boolean)
        .join(' ') || 'No curated functional summary returned by UniProt.';

    const subcellularLocation = comments
      .filter((c) => c.commentType === 'SUBCELLULAR LOCATION')
      .flatMap((c) => (c.subcellularLocations || []).map((s: any) => s.location?.value))
      .filter(Boolean)
      .slice(0, 5)
      .join('; ');

    const pathways = comments
      .filter((c) => c.commentType === 'PATHWAY')
      .flatMap((c) => (c.texts || []).map((t: any) => t.value))
      .filter(Boolean)
      .slice(0, 6);

    const diseaseAssociations = comments
      .filter((c) => c.commentType === 'DISEASE')
      .map((c) => c.disease?.diseaseId || c.disease?.acronym || c.note?.texts?.[0]?.value)
      .filter(Boolean)
      .slice(0, 8);

    const xrefs: any[] = Array.isArray(uniprotEntry.uniProtKBCrossReferences) ? uniprotEntry.uniProtKBCrossReferences : [];
    const pdbIds = Array.from(
      new Set([
        ...(resolvedPdbId ? [resolvedPdbId] : []),
        ...xrefs.filter((x) => x.database === 'PDB' && x.id).map((x) => String(x.id).toUpperCase()),
      ])
    ).slice(0, 20);

    const features: any[] = Array.isArray(uniprotEntry.features) ? uniprotEntry.features : [];
    const activeSiteResidues = features
      .filter((f) => ['Active site', 'Binding site', 'ATP binding'].includes(f.type))
      .slice(0, 12)
      .map((f) => ({
        position: f.location?.start?.value
          ? f.location.end?.value && f.location.end.value !== f.location.start.value
            ? `${f.location.start.value}-${f.location.end.value}`
            : String(f.location.start.value)
          : '—',
        description: f.description || f.type,
      }));

    const variants = features
      .filter((f) => f.type === 'Natural variant' || f.type === 'Mutagenesis')
      .slice(0, 12)
      .map((f) => ({
        position: f.location?.start?.value ? String(f.location.start.value) : '—',
        description: f.description || `${f.alternativeSequence?.originalSequence || ''}→${(f.alternativeSequence?.alternativeSequences || []).join(',')}`,
        clinicalSignificance: f.type,
      }));

    // Step 3: Parallel RCSB PDB entry metadata, AlphaFold prediction, InterPro domains
    const selectedPdbId = resolvedPdbId || pdbIds[0];
    let experimentalMethod: string | undefined;
    let resolutionAngstrom: number | undefined;
    let alphaFoldId: string | undefined;
    let alphaFoldCifUrl: string | undefined;
    let alphaFoldPdbUrl: string | undefined;
    let alphaFoldVersion: string | undefined;
    let domains: InterProDomain[] = [];

    const [pdbMetaRes, afRes, ipRes] = await Promise.allSettled([
      selectedPdbId ? fetchJson<any>(`https://data.rcsb.org/rest/v1/core/entry/${selectedPdbId}`) : Promise.resolve(null),
      fetchJson<any[]>(`https://alphafold.ebi.ac.uk/api/prediction/${encodeURIComponent(acc)}`),
      fetchJson<any>(
        `https://www.ebi.ac.uk/interpro/api/entry/interpro/protein/uniprot/${encodeURIComponent(acc)}/?page_size=15`
      ),
    ]);

    if (pdbMetaRes.status === 'fulfilled' && pdbMetaRes.value) {
      const m = pdbMetaRes.value;
      experimentalMethod = m?.exptl?.[0]?.method;
      const resArr = m?.rcsb_entry_info?.resolution_combined;
      if (Array.isArray(resArr) && typeof resArr[0] === 'number') {
        resolutionAngstrom = Number(resArr[0].toFixed(2));
      }
    } else if (selectedPdbId && pdbMetaRes.status === 'rejected') {
      warnings.push(`RCSB metadata unavailable for ${selectedPdbId}: ${pdbMetaRes.reason?.message || 'error'}`);
    }

    if (afRes.status === 'fulfilled' && Array.isArray(afRes.value) && afRes.value[0]) {
      const af = afRes.value[0];
      alphaFoldId = af.entryId;
      alphaFoldCifUrl = af.cifUrl;
      alphaFoldPdbUrl = af.pdbUrl;
      alphaFoldVersion = af.latestVersion ? `v${af.latestVersion}` : 'AFDB';
    } else if (afRes.status === 'rejected') {
      warnings.push('No AlphaFold DB entry found for this accession.');
    }

    if (ipRes.status === 'fulfilled' && Array.isArray(ipRes.value?.results)) {
      domains = ipRes.value.results.map((r: any) => ({
        accession: r?.metadata?.accession || '',
        name: r?.metadata?.name || 'Domain',
        type: r?.metadata?.type || 'domain',
        database: 'InterPro',
        start: r?.proteins?.[0]?.entry_protein_locations?.[0]?.fragments?.[0]?.start,
        end: r?.proteins?.[0]?.entry_protein_locations?.[0]?.fragments?.[0]?.end,
      }));
    } else {
      // Fallback to UniProt InterPro cross-references
      domains = xrefs
        .filter((x) => x.database === 'InterPro' && x.id)
        .slice(0, 12)
        .map((x) => ({
          accession: String(x.id),
          name: x.properties?.find((p: any) => p.key === 'EntryName')?.value || String(x.id),
          type: 'InterPro reference',
          database: 'UniProt/InterPro',
        }));
    }

    const structureKind: DiscoveryProteinRecord['structureKind'] = selectedPdbId
      ? 'experimental'
      : alphaFoldPdbUrl || alphaFoldCifUrl
      ? 'predicted'
      : 'sequence_only';

    const protein: DiscoveryProteinRecord = {
      id: `prot_${acc}_${selectedPdbId || 'seq'}`,
      userId,
      projectId,
      uniprotAccession: acc,
      isoform: 'canonical',
      geneName,
      proteinName,
      organism,
      sequenceLength: analysis.sequenceLength,
      fastaSequence,
      sequenceHash: analysis.sequenceHashSha256,
      functionSummary,
      subcellularLocation: subcellularLocation || undefined,
      pathways,
      diseaseAssociations,
      pdbIds,
      selectedPdbId,
      experimentalMethod,
      resolutionAngstrom,
      alphaFoldId,
      alphaFoldCifUrl,
      alphaFoldPdbUrl,
      alphaFoldVersion,
      pdbDownloadUrl: selectedPdbId ? `https://files.rcsb.org/download/${selectedPdbId}.pdb` : undefined,
      structureKind,
      activeSiteResidues,
      variants,
      domains,
      analysis,
      provenance: {
        userId,
        projectId,
        inputIdentifiers: [query, acc, ...(selectedPdbId ? [selectedPdbId] : [])],
        sourceDatabase: 'UniProt / RCSB PDB / AlphaFold DB / InterPro',
        toolName: 'RxScholar Protein Intelligence',
        toolVersion: '1.0',
        executedAt: new Date().toISOString(),
        status: 'retrieved',
        warnings: warnings.length > 0 ? warnings : undefined,
      },
      savedAt: new Date().toISOString(),
    };

    let duplicateNote: string | undefined;
    try {
      const reg = await DuplicateDetectionService.checkAndRegisterProtein({
        actorId: userId,
        proteinName,
        uniprotAccession: acc,
        isoform: 'canonical',
        pdbId: selectedPdbId,
        organism,
        sequenceHash: analysis.sequenceHashSha256,
      });
      if (reg.duplicate.isDuplicate) duplicateNote = reg.duplicate.message;
    } catch {
      // Non-fatal registry note
    }

    return { protein, warnings, duplicateNote };
  }

  // ====================================================
  // 2. ALLOWLISTED 3D STRUCTURE TEXT PROXY (PDB / mmCIF)
  // ====================================================
  public async fetchStructureText(params: {
    source: 'rcsb' | 'alphafold';
    id: string;
    format?: 'pdb' | 'cif';
  }): Promise<{ content: string; format: 'pdb' | 'cif'; sourceUrl: string; structureKind: 'experimental' | 'predicted'; sha256: string }> {
    const cleanId = String(params.id || '').trim();
    const format: 'pdb' | 'cif' = params.format === 'cif' ? 'cif' : 'pdb';
    let url = '';
    if (params.source === 'rcsb') {
      if (!/^[0-9][A-Za-z0-9]{3}$/.test(cleanId)) {
        throw new Error('Invalid RCSB PDB ID format (expected 4 alphanumeric characters, e.g., 1M17).');
      }
      url = `https://files.rcsb.org/download/${cleanId.toUpperCase()}.${format}`;
      const content = await fetchText(url);
      return {
        content,
        format,
        sourceUrl: url,
        structureKind: 'experimental',
        sha256: sha256(content),
      };
    }

    // AlphaFold DB — look up canonical file URL via official API
    if (!/^[A-Za-z0-9_-]{4,20}$/.test(cleanId)) {
      throw new Error('Invalid UniProt accession for AlphaFold DB lookup.');
    }
    const afEntries = await fetchJson<any[]>(`https://alphafold.ebi.ac.uk/api/prediction/${encodeURIComponent(cleanId.toUpperCase())}`);
    const entry = afEntries?.[0];
    if (!entry) throw new Error(`AlphaFold DB has no predicted structure for ${cleanId.toUpperCase()}.`);
    url = format === 'cif' ? entry.cifUrl : entry.pdbUrl;
    if (!url) throw new Error(`Requested ${format.toUpperCase()} format is unavailable for ${cleanId.toUpperCase()}.`);
    const content = await fetchText(url);
    return {
      content,
      format,
      sourceUrl: url,
      structureKind: 'predicted',
      sha256: sha256(content),
    };
  }

  // ====================================================
  // 3. COMPOUND INTELLIGENCE (PUBCHEM + CHEMBL + OPENFDA)
  // ====================================================
  public async lookupCompoundFull(
    rawQuery: string,
    userId = 'system',
    projectId?: string
  ): Promise<{ compound: DiscoveryCompoundRecord; warnings: string[]; duplicateNote?: string }> {
    const query = String(rawQuery || '').trim();
    if (!query) throw new Error('Enter a compound name, PubChem CID, ChEMBL ID, or SMILES.');

    const warnings: string[] = [];
    const isCid = /^\d+$/.test(query);
    const isChembl = /^CHEMBL\d+$/i.test(query);

    let pubchemCid: number | undefined = isCid ? Number(query) : undefined;
    let props: any = null;
    let synonyms: string[] = [];
    let resolvedName = query;

    // PubChem lookup
    try {
      const idPath = isCid
        ? `cid/${pubchemCid}`
        : `name/${encodeURIComponent(query)}`;
      const propUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/${idPath}/property/IUPACName,MolecularFormula,MolecularWeight,CanonicalSMILES,IsomericSMILES,InChIKey,XLogP,TPSA,HBondDonorCount,HBondAcceptorCount,RotatableBondCount,HeavyAtomCount,Charge/JSON`;
      const propData = await fetchJson<any>(propUrl);
      props = propData?.PropertyTable?.Properties?.[0];
      if (props?.CID) pubchemCid = Number(props.CID);
      if (pubchemCid) {
        try {
          const synData = await fetchJson<any>(`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${pubchemCid}/synonyms/JSON`);
          synonyms = (synData?.InformationList?.Information?.[0]?.Synonym || []).slice(0, 12);
          if (synonyms[0] && (isCid || isChembl)) resolvedName = synonyms[0];
        } catch {
          // synonyms optional
        }
      }
    } catch (e: any) {
      warnings.push(`PubChem lookup: ${e?.message || 'not found'}`);
    }

    // ChEMBL molecule + bioactivity assays
    let chemblMol: any = null;
    let bioactivityAssays: DiscoveryCompoundRecord['bioactivityAssays'] = [];
    try {
      if (isChembl) {
        chemblMol = await fetchJson<any>(`https://www.ebi.ac.uk/chembl/api/data/molecule/${encodeURIComponent(query.toUpperCase())}.json`);
      } else {
        const searchTerm = props?.InChIKey
          ? `molecule_structures__standard_inchi_key=${encodeURIComponent(props.InChIKey)}`
          : `search?q=${encodeURIComponent(resolvedName)}`;
        const url = props?.InChIKey
          ? `https://www.ebi.ac.uk/chembl/api/data/molecule.json?${searchTerm}&limit=1`
          : `https://www.ebi.ac.uk/chembl/api/data/molecule/${searchTerm}&limit=1`;
        const molRes = await fetchJson<any>(url);
        chemblMol = molRes?.molecules?.[0] || null;
      }

      if (chemblMol?.molecule_chembl_id) {
        resolvedName = chemblMol.pref_name || resolvedName;
        const actRes = await fetchJson<any>(
          `https://www.ebi.ac.uk/chembl/api/data/activity.json?molecule_chembl_id=${encodeURIComponent(chemblMol.molecule_chembl_id)}&standard_type__in=IC50,Ki,Kd,EC50&limit=12`
        );
        bioactivityAssays = (actRes?.activities || [])
          .filter((a: any) => a?.standard_value)
          .slice(0, 12)
          .map((a: any) => ({
            assayChemblId: a.assay_chembl_id,
            targetName: a.target_pref_name || a.target_chembl_id || 'Unknown target',
            targetChemblId: a.target_chembl_id,
            standardType: a.standard_type || 'Activity',
            standardValue: String(a.standard_value),
            standardUnits: a.standard_units || '',
            pchemblValue: a.pchembl_value ? String(a.pchembl_value) : undefined,
            documentChemblId: a.document_chembl_id,
            evidenceCategory: 'experimental_finding' as const,
          }));
      }
    } catch (e: any) {
      warnings.push(`ChEMBL lookup: ${e?.message || 'unavailable'}`);
    }

    if (!props && !chemblMol) {
      throw new Error(`No matching compound found in PubChem or ChEMBL for "${query}".`);
    }

    // OpenFDA safety / labeling (non-blocking)
    let adverseEffectsText: string | undefined;
    let boxedWarning: string | undefined;
    let pharmacokineticsText: string | undefined;
    let indications: string[] | undefined;
    let fdaStatus: string | undefined;
    try {
      const fda = await fetchJson<any>(
        `https://api.fda.gov/drug/label.json?search=openfda.generic_name:"${encodeURIComponent(resolvedName.toLowerCase())}"&limit=1`
      );
      const lbl = fda?.results?.[0];
      if (lbl) {
        fdaStatus = 'FDA-labeled drug record found';
        boxedWarning = lbl.boxed_warning?.[0]?.slice(0, 600);
        adverseEffectsText = lbl.adverse_reactions?.[0]?.slice(0, 800);
        pharmacokineticsText = lbl.clinical_pharmacology?.[0]?.slice(0, 800);
        if (lbl.indications_and_usage?.[0]) {
          indications = [lbl.indications_and_usage[0].slice(0, 500)];
        }
      }
    } catch {
      // Many experimental compounds are not FDA approved — not an error.
    }

    const smiles =
      props?.IsomericSMILES ||
      props?.CanonicalSMILES ||
      chemblMol?.molecule_structures?.canonical_smiles ||
      '';
    const canonicalSmiles =
      props?.CanonicalSMILES ||
      chemblMol?.molecule_structures?.canonical_smiles ||
      smiles;
    const inchiKey =
      props?.InChIKey || chemblMol?.molecule_structures?.standard_inchi_key || undefined;
    const mw = Number(props?.MolecularWeight || chemblMol?.molecule_properties?.full_mwt || 0);
    const xlogP =
      props?.XLogP !== undefined
        ? Number(props.XLogP)
        : chemblMol?.molecule_properties?.alogp !== undefined
        ? Number(chemblMol.molecule_properties.alogp)
        : undefined;
    const tpsa =
      props?.TPSA !== undefined
        ? Number(props.TPSA)
        : chemblMol?.molecule_properties?.psa !== undefined
        ? Number(chemblMol.molecule_properties.psa)
        : undefined;
    const hbd =
      props?.HBondDonorCount !== undefined
        ? Number(props.HBondDonorCount)
        : chemblMol?.molecule_properties?.hbd !== undefined
        ? Number(chemblMol.molecule_properties.hbd)
        : undefined;
    const hba =
      props?.HBondAcceptorCount !== undefined
        ? Number(props.HBondAcceptorCount)
        : chemblMol?.molecule_properties?.hba !== undefined
        ? Number(chemblMol.molecule_properties.hba)
        : undefined;
    const rotatableBonds =
      props?.RotatableBondCount !== undefined
        ? Number(props.RotatableBondCount)
        : chemblMol?.molecule_properties?.rtb !== undefined
        ? Number(chemblMol.molecule_properties.rtb)
        : undefined;
    const heavyAtomCount =
      props?.HeavyAtomCount !== undefined ? Number(props.HeavyAtomCount) : undefined;
    const formalCharge = props?.Charge !== undefined ? Number(props.Charge) : undefined;
    const rules = calcLipinskiVeberGhose({ mw, xlogP, hbd, hba, tpsa, rotatableBonds, heavyAtomCount });

    const compound: DiscoveryCompoundRecord = {
      id: `cmp_${pubchemCid || chemblMol?.molecule_chembl_id || sha256(smiles || resolvedName).slice(0, 10)}`,
      userId,
      projectId,
      name: resolvedName,
      synonyms,
      pubchemCid,
      chemblId: chemblMol?.molecule_chembl_id,
      iupacName: props?.IUPACName,
      smiles,
      canonicalSmiles,
      inchiKey,
      inchiKeyConnectivity: inchiKey ? inchiKey.split('-')[0] : undefined,
      molecularFormula: props?.MolecularFormula || chemblMol?.molecule_properties?.full_molformula || '—',
      descriptors: {
        molecularWeight: mw,
        xlogP,
        tpsa,
        hbd,
        hba,
        rotatableBonds,
        heavyAtomCount,
        formalCharge,
        lipinskiViolations: rules.lipinskiViolations,
        veberCompliant: rules.veberCompliant,
        ghoseCompliant: rules.ghoseCompliant,
      },
      clinicalMaxPhase: chemblMol?.max_phase ?? undefined,
      fdaStatus,
      mechanismOfAction: chemblMol?.molecule_type || undefined,
      indications,
      adverseEffectsText,
      boxedWarning,
      pharmacokineticsText,
      bioactivityAssays,
      sourceDatabase: [props ? 'PubChem' : '', chemblMol ? 'ChEMBL' : '', fdaStatus ? 'OpenFDA' : '']
        .filter(Boolean)
        .join(' / '),
      sourceUrl: pubchemCid
        ? `https://pubchem.ncbi.nlm.nih.gov/compound/${pubchemCid}`
        : chemblMol?.molecule_chembl_id
        ? `https://www.ebi.ac.uk/chembl/compound_report_card/${chemblMol.molecule_chembl_id}/`
        : undefined,
      provenance: {
        userId,
        projectId,
        inputIdentifiers: [query, pubchemCid ? `CID:${pubchemCid}` : '', chemblMol?.molecule_chembl_id || ''].filter(Boolean),
        sourceDatabase: 'PubChem / ChEMBL / OpenFDA',
        toolName: 'RxScholar Compound Intelligence',
        toolVersion: '1.0',
        executedAt: new Date().toISOString(),
        status: 'retrieved',
        warnings: warnings.length > 0 ? warnings : undefined,
      },
      savedAt: new Date().toISOString(),
    };

    let duplicateNote: string | undefined;
    try {
      const reg = await DuplicateDetectionService.checkAndRegisterCompound({
        actorId: userId,
        name: resolvedName,
        pubchemCid,
        chemblId: chemblMol?.molecule_chembl_id,
        inchiKey,
        canonicalSmiles,
        source: 'Discovery AI Compound Lookup',
      });
      if (reg.duplicate.isDuplicate) duplicateNote = reg.duplicate.message;
    } catch {
      // Non-fatal
    }

    return { compound, warnings, duplicateNote };
  }

  public computeCompoundSimilarity(smilesA: string, smilesB: string) {
    return ResearchDrugLabComputeService.computeSmilesSimilarity(smilesA, smilesB);
  }

  // ====================================================
  // 4. DRUG–TARGET INTERACTION (CHEMBL REAL BIOACTIVITY DATA)
  // ====================================================
  public async searchDrugTargetInteractions(rawQuery: string): Promise<{
    interactions: DrugTargetInteractionRecord[];
    queryType: 'target' | 'compound';
    warnings: string[];
  }> {
    const query = String(rawQuery || '').trim();
    if (!query) throw new Error('Enter a drug name, ChEMBL ID, or protein target (e.g., EGFR, imatinib).');
    const warnings: string[] = [];
    const interactions: DrugTargetInteractionRecord[] = [];
    let queryType: 'target' | 'compound' = 'target';

    try {
      // Check if ChEMBL target search returns strong match first (prioritize human SINGLE PROTEIN over PPI complexes)
      const targetRes = await fetchJson<any>(
        `https://www.ebi.ac.uk/chembl/api/data/target/search.json?q=${encodeURIComponent(query)}&limit=10`
      );
      const targets: any[] = targetRes?.targets || [];
      const bestTarget =
        targets.find((t) => t.organism === 'Homo sapiens' && t.target_type === 'SINGLE PROTEIN') ||
        targets.find((t) => t.target_type === 'SINGLE PROTEIN') ||
        targets.find((t) => t.organism === 'Homo sapiens') ||
        targets[0];

      // Also check molecule search
      const molRes = await fetchJson<any>(
        `https://www.ebi.ac.uk/chembl/api/data/molecule/search.json?q=${encodeURIComponent(query)}&limit=1`
      );
      const bestMol = molRes?.molecules?.[0];

      const exactMol =
        bestMol &&
        ((bestMol.pref_name || '').toLowerCase() === query.toLowerCase() ||
          (bestMol.molecule_chembl_id || '').toLowerCase() === query.toLowerCase());

      if (exactMol || (!bestTarget && bestMol)) {
        queryType = 'compound';
        const actRes = await fetchJson<any>(
          `https://www.ebi.ac.uk/chembl/api/data/activity.json?molecule_chembl_id=${encodeURIComponent(
            bestMol.molecule_chembl_id
          )}&standard_type__in=IC50,Ki,Kd,EC50&limit=25`
        );
        for (const a of actRes?.activities || []) {
          if (!a?.standard_value) continue;
          interactions.push({
            id: `dti_${a.activity_id || Math.random().toString(36).slice(2, 8)}`,
            compoundName: a.molecule_pref_name || bestMol.pref_name || bestMol.molecule_chembl_id,
            chemblMoleculeId: a.molecule_chembl_id,
            targetName: a.target_pref_name || a.target_chembl_id || 'Unknown target',
            targetChemblId: a.target_chembl_id,
            organism: a.target_organism,
            activityType: a.standard_type || 'IC50',
            activityValue: String(a.standard_value),
            activityUnits: a.standard_units || '',
            pchemblValue: a.pchembl_value ? String(a.pchembl_value) : undefined,
            relation: a.standard_relation || '=',
            assayChemblId: a.assay_chembl_id,
            documentChemblId: a.document_chembl_id,
            sourceDatabase: 'ChEMBL',
            evidenceCategory: 'experimental_finding',
            sourceUrl: a.assay_chembl_id
              ? `https://www.ebi.ac.uk/chembl/assay_report_card/${a.assay_chembl_id}/`
              : undefined,
          });
        }
      } else if (bestTarget?.target_chembl_id) {
        queryType = 'target';
        const actRes = await fetchJson<any>(
          `https://www.ebi.ac.uk/chembl/api/data/activity.json?target_chembl_id=${encodeURIComponent(
            bestTarget.target_chembl_id
          )}&standard_type__in=IC50,Ki,Kd,EC50&pchembl_value__isnull=false&limit=25`
        );
        for (const a of actRes?.activities || []) {
          if (!a?.standard_value) continue;
          interactions.push({
            id: `dti_${a.activity_id || Math.random().toString(36).slice(2, 8)}`,
            compoundName: a.molecule_pref_name || a.molecule_chembl_id || 'Compound',
            chemblMoleculeId: a.molecule_chembl_id,
            targetName: bestTarget.pref_name || a.target_pref_name || query,
            targetChemblId: bestTarget.target_chembl_id,
            uniprotAccession: bestTarget.target_components?.[0]?.accession,
            organism: bestTarget.organism,
            activityType: a.standard_type || 'IC50',
            activityValue: String(a.standard_value),
            activityUnits: a.standard_units || '',
            pchemblValue: a.pchembl_value ? String(a.pchembl_value) : undefined,
            relation: a.standard_relation || '=',
            assayChemblId: a.assay_chembl_id,
            documentChemblId: a.document_chembl_id,
            sourceDatabase: 'ChEMBL',
            evidenceCategory: 'experimental_finding',
            sourceUrl: a.molecule_chembl_id
              ? `https://www.ebi.ac.uk/chembl/compound_report_card/${a.molecule_chembl_id}/`
              : undefined,
          });
        }
      } else {
        warnings.push(`No ChEMBL target or compound matched "${query}".`);
      }
    } catch (e: any) {
      warnings.push(`ChEMBL DTI lookup failed: ${e?.message || 'unavailable'}`);
    }

    return { interactions, queryType, warnings };
  }

  // ====================================================
  // 5. NATURAL PRODUCT DISCOVERY (LOTUS + EUROPE PMC + PUBCHEM)
  // ====================================================
  public async searchNaturalProducts(rawQuery: string): Promise<{
    records: NaturalProductRecord[];
    sourcesChecked: Array<{ source: string; status: 'ok' | 'unavailable'; note: string }>;
  }> {
    const query = String(rawQuery || '').trim();
    if (!query) throw new Error('Enter a plant species, compound name, or biological activity (e.g., curcumin, Taxus brevifolia).');
    const records: NaturalProductRecord[] = [];
    const sourcesChecked: Array<{ source: string; status: 'ok' | 'unavailable'; note: string }> = [];

    // 1. Try LOTUS Natural Products API (verified /api/search/simple endpoint)
    try {
      const lotusUrl = `https://lotus.naturalproducts.net/api/search/simple?query=${encodeURIComponent(query)}`;
      const lotusData = await fetchJson<any>(lotusUrl, {}, 180_000, 9000);
      const hits: any[] = Array.isArray(lotusData?.naturalProducts)
        ? lotusData.naturalProducts
        : Array.isArray(lotusData?.content)
        ? lotusData.content
        : Array.isArray(lotusData)
        ? lotusData
        : [];
      for (const item of hits.slice(0, 12)) {
        const name = item.traditional_name || item.iupac_name || item.name || item.inchikey || 'Natural product';
        const org = item.taxonomyReferenceObjects
          ? Object.values<any>(item.taxonomyReferenceObjects)?.[0]?.[0]?.organism_name
          : item.organism_name || item.species;
        records.push({
          id: `np_lotus_${item.lotus_id || item.inchikey || Math.random().toString(36).slice(2, 8)}`,
          compoundName: name,
          smiles: item.smiles || item.canonical_smiles,
          inchiKey: item.inchikey,
          molecularFormula: item.molecular_formula,
          molecularWeight: typeof item.molecular_weight === 'number' ? item.molecular_weight : undefined,
          scientificName: org || query,
          family: item.family,
          sourceDatabase: 'LOTUS Natural Products',
          sourceUrl: item.lotus_id ? `https://lotus.naturalproducts.net/compound/lotus_id/${item.lotus_id}` : 'https://lotus.naturalproducts.net/',
          evidenceCategory: 'retrieved_evidence',
        });
      }
      sourcesChecked.push({
        source: 'LOTUS',
        status: 'ok',
        note: `Returned ${hits.length} record(s).`,
      });
    } catch (e: any) {
      sourcesChecked.push({
        source: 'LOTUS',
        status: 'unavailable',
        note: e?.message || 'Endpoint unavailable or timed out.',
      });
    }

    // 2. Always query Europe PMC literature for peer-reviewed phytochemical records
    try {
      const epmcUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(
        `(${query}) AND ("natural product" OR "phytochemical" OR "alkaloid" OR "flavonoid" OR "terpenoid" OR "isolated from")`
      )}&format=json&pageSize=8`;
      const epmc = await fetchJson<any>(epmcUrl);
      const articles: any[] = epmc?.resultList?.result || [];
      for (const art of articles) {
        records.push({
          id: `np_epmc_${art.id || art.pmid || Math.random().toString(36).slice(2, 8)}`,
          compoundName: query,
          scientificName: art.title || 'Literature record',
          biologicalActivity: art.abstractText ? String(art.abstractText).slice(0, 260) : undefined,
          referenceTitle: art.title,
          doi: art.doi,
          pmid: art.pmid,
          sourceDatabase: 'Europe PMC',
          sourceUrl: art.doi
            ? `https://doi.org/${art.doi}`
            : art.pmid
            ? `https://pubmed.ncbi.nlm.nih.gov/${art.pmid}/`
            : undefined,
          evidenceCategory: 'retrieved_evidence',
        });
      }
      sourcesChecked.push({
        source: 'Europe PMC',
        status: 'ok',
        note: `Returned ${articles.length} literature record(s).`,
      });
    } catch (e: any) {
      sourcesChecked.push({
        source: 'Europe PMC',
        status: 'unavailable',
        note: e?.message || 'Unavailable.',
      });
    }

    // 3. PubChem compound enrichment for the queried name (when LOTUS didn't already supply SMILES)
    if (!records.some((r) => Boolean(r.smiles))) {
      try {
        const pc = await fetchJson<any>(
          `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(query)}/property/MolecularFormula,MolecularWeight,CanonicalSMILES,InChIKey/JSON`
        );
        const p = pc?.PropertyTable?.Properties?.[0];
        if (p?.CID) {
          records.unshift({
            id: `np_pc_${p.CID}`,
            compoundName: query,
            smiles: p.CanonicalSMILES,
            inchiKey: p.InChIKey,
            molecularFormula: p.MolecularFormula,
            molecularWeight: Number(p.MolecularWeight),
            pubchemCid: Number(p.CID),
            scientificName: 'Matched PubChem chemical record (confirm botanical source in literature)',
            sourceDatabase: 'PubChem',
            sourceUrl: `https://pubchem.ncbi.nlm.nih.gov/compound/${p.CID}`,
            evidenceCategory: 'retrieved_evidence',
          });
          sourcesChecked.push({ source: 'PubChem', status: 'ok', note: `Matched CID ${p.CID}.` });
        }
      } catch {
        sourcesChecked.push({ source: 'PubChem', status: 'unavailable', note: 'No direct compound name match.' });
      }
    }

    return { records, sourcesChecked };
  }

  // ====================================================
  // 6. LITERATURE PROXY (REUSES EXISTING ScientificApisService)
  // ====================================================
  public async searchLiterature(query: string, limitPerSource = 5) {
    return ScientificApisService.searchLiterature({
      query,
      sources: ['pubmed', 'europe_pmc', 'crossref', 'openalex'],
      limitPerSource,
    });
  }
}

export const DiscoveryScientificService = new DiscoveryScientificServiceClass();
