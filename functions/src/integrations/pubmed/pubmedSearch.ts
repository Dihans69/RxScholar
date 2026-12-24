import { pubmedClient } from './pubmedClient';
import type { PubMedDateRangePreset, PubMedSearchInput, PubMedSortOption } from '../../types';

const CATEGORY_PUBMED_FILTERS: Record<string, string> = {
  Pharmacology: '("Pharmacology"[MeSH Terms] OR pharmacology[Title/Abstract])',
  Pharmaceutics: '("Pharmaceutics"[Title/Abstract] OR "Drug Delivery Systems"[MeSH Terms] OR formulation[Title/Abstract])',
  'Medicinal Chemistry': '("Chemistry, Pharmaceutical"[MeSH Terms] OR "Drug Design"[MeSH Terms] OR SAR[Title/Abstract])',
  'Clinical Pharmacy': '("Pharmacy Service, Hospital"[MeSH Terms] OR "Clinical Pharmacy"[Title/Abstract] OR pharmacotherapy[Title/Abstract])',
  Pharmacognosy: '("Pharmacognosy"[MeSH Terms] OR "Plants, Medicinal"[MeSH Terms] OR phytochemical[Title/Abstract])',
  'Pharmaceutical Analysis': '("Chromatography"[MeSH Terms] OR "Spectrometry"[Title/Abstract] OR assay[Title/Abstract])',
  'Regulatory Affairs': '("Drug Approval"[MeSH Terms] OR "United States Food and Drug Administration"[MeSH Terms] OR pharmacovigilance[Title/Abstract])',
  Toxicology: '("Toxicology"[MeSH Terms] OR toxicity[Title/Abstract] OR "Drug-Related Side Effects and Adverse Reactions"[MeSH Terms])',
};

function formatPubMedDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}/${m}/${d}`;
}

export function resolvePubMedDateWindow(
  preset?: PubMedDateRangePreset,
  customStartDate?: string,
  customEndDate?: string
): { mindate?: string; maxdate?: string; datetype?: 'pdat' | 'edat' } {
  const now = new Date();
  if (!preset || preset === 'all') {
    return {};
  }
  if (preset === 'custom') {
    const start = customStartDate ? new Date(customStartDate) : null;
    const end = customEndDate ? new Date(customEndDate) : now;
    if (start && !Number.isNaN(start.getTime())) {
      const safeEnd = end && !Number.isNaN(end.getTime()) ? end : now;
      return {
        mindate: formatPubMedDate(start),
        maxdate: formatPubMedDate(safeEnd),
        datetype: 'pdat',
      };
    }
    return {};
  }

  const daysMap: Record<Exclude<PubMedDateRangePreset, 'custom' | 'all'>, number> = {
    '7d': 7,
    '30d': 30,
    '90d': 90,
    '1y': 365,
  };
  const days = daysMap[preset];
  const from = new Date(now.getTime() - days * 86_400_000);
  return {
    mindate: formatPubMedDate(from),
    maxdate: formatPubMedDate(now),
    datetype: 'pdat',
  };
}

export function buildPubMedQuery(input: PubMedSearchInput): string {
  const parts: string[] = [];
  const rawQuery = (input.query || '').trim();
  const advancedQuery = (input.advancedQuery || '').trim();

  if (rawQuery) {
    parts.push(rawQuery.includes('[') || /\b(AND|OR|NOT)\b/.test(rawQuery) ? `(${rawQuery})` : `(${rawQuery})`);
  }
  if (advancedQuery) {
    parts.push(`(${advancedQuery})`);
  }
  const cat = (input.category || '').trim();
  if (cat && cat !== 'All' && cat !== 'all') {
    const mapped = CATEGORY_PUBMED_FILTERS[cat];
    if (mapped) {
      parts.push(mapped);
    } else {
      parts.push(`("${cat}"[Title/Abstract])`);
    }
  }

  return parts.join(' AND ');
}

export function mapSortToNcbiSort(sortBy?: PubMedSortOption): string {
  if (sortBy === 'best_match') return 'relevance';
  if (sortBy === 'most_recent') return 'most+recent';
  return 'pub+date';
}

export interface ESearchResultPayload {
  pmids: string[];
  totalCount: number;
  retstart: number;
  retmax: number;
  queryUsed: string;
  queryTranslation?: string;
}

export async function searchPubMedIds(input: PubMedSearchInput): Promise<ESearchResultPayload> {
  const queryUsed = buildPubMedQuery(input);
  if (!queryUsed) {
    throw new Error('A search keyword, topic, drug/disease, or advanced PubMed query is required.');
  }

  const cfg = await pubmedClient.getRuntimeConfig();
  const retstart = Math.max(0, Number.isFinite(Number(input.retstart)) ? Number(input.retstart) : 0);
  const requestedRetmax = Number(input.retmax || cfg.defaultRetmax || 20);
  const retmax = Math.max(1, Math.min(100, Number.isFinite(requestedRetmax) ? requestedRetmax : 20));

  const params: Record<string, string> = {
    db: 'pubmed',
    term: queryUsed,
    retstart: String(retstart),
    retmax: String(retmax),
    retmode: 'json',
    sort: mapSortToNcbiSort(input.sortBy),
  };

  const dateWindow = resolvePubMedDateWindow(
    input.dateRange,
    input.customStartDate,
    input.customEndDate
  );
  if (dateWindow.mindate && dateWindow.maxdate) {
    params.mindate = dateWindow.mindate;
    params.maxdate = dateWindow.maxdate;
    params.datetype = dateWindow.datetype || 'pdat';
  }

  const { json } = await pubmedClient.requestJson<any>('esearch.fcgi', params);
  const esearch = json?.esearchresult;
  if (!esearch) {
    throw new Error('NCBI ESearch returned an unexpected payload.');
  }
  if (esearch.ERROR) {
    throw new Error(`NCBI ESearch error: ${String(esearch.ERROR)}`);
  }

  const pmids: string[] = Array.isArray(esearch.idlist)
    ? esearch.idlist.map((id: unknown) => String(id).trim()).filter(Boolean)
    : [];

  return {
    pmids,
    totalCount: Number(esearch.count || pmids.length || 0),
    retstart: Number(esearch.retstart ?? retstart),
    retmax: Number(esearch.retmax ?? retmax),
    queryUsed,
    queryTranslation: typeof esearch.querytranslation === 'string' ? esearch.querytranslation : undefined,
  };
}
