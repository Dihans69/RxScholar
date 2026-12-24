import { describe, expect, it } from 'vitest';
import {
  categorizePharmaNews,
  extractPharmaEntities,
  parseRssOrAtomXml,
} from '../../src/server/pharmaNewsIngestionService';
import {
  computeTitleSimilarity,
  normalizeUrl,
} from '../../src/server/pharmaNewsRepository';
import { validatePharmaNewsSummary } from '../../src/server/pharmaNewsAIService';
import { INITIAL_PHARMA_NEWS_SOURCES } from '../../src/data/pharmaNewsSourcesData';
import type { PharmaNewsArticle } from '../../src/types/pharmaNews';

describe('Pharmaceutical News & Alerts Center', () => {
  it('parses RSS 2.0 XML feeds cleanly without HTML leakage', () => {
    const rss = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel><title>FDA Feed</title>
        <item>
          <title><![CDATA[Safety Alert: Metformin Extended-Release Recall]]></title>
          <link>https://www.fda.gov/safety/recalls/test-123</link>
          <description><![CDATA[<p>FDA issued a <b>voluntary</b> Class II recall notice.</p>]]></description>
          <pubDate>Mon, 01 Dec 2025 12:00:00 GMT</pubDate>
        </item>
      </channel></rss>`;
    const items = parseRssOrAtomXml(rss);
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe('Safety Alert: Metformin Extended-Release Recall');
    expect(items[0].link).toBe('https://www.fda.gov/safety/recalls/test-123');
    expect(items[0].summary).not.toContain('<b>');
    expect(items[0].summary).toContain('voluntary');
  });

  it('parses Atom XML feeds (e.g., UK MHRA GOV.UK style)', () => {
    const atom = `<?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <entry>
          <title>Class 2 Medicines Recall: Sample Update</title>
          <link rel="alternate" href="https://www.gov.uk/drug-device-alerts/sample-1" />
          <summary>Updated guidance on handling specified lots.</summary>
          <updated>2025-12-05T10:00:00Z</updated>
        </entry>
      </feed>`;
    const items = parseRssOrAtomXml(atom);
    expect(items).toHaveLength(1);
    expect(items[0].link).toBe('https://www.gov.uk/drug-device-alerts/sample-1');
    expect(items[0].publishedAt).toBeTruthy();
  });

  it('categorizes recall, approval, and trial items accurately', () => {
    expect(
      categorizePharmaNews(
        'Voluntary recall of tablets due to contamination',
        'Batch withdrawal notice',
        'Latest News'
      ).category
    ).toBe('Drug Recalls');

    expect(
      categorizePharmaNews(
        'FDA approves new oncology biologic',
        'NDA approval announced',
        'Latest News'
      ).category
    ).toBe('Drug Approvals');

    expect(
      categorizePharmaNews(
        'Phase 3 clinical trial recruiting NCT01234567',
        'Randomized placebo-controlled trial',
        'Latest News'
      ).category
    ).toBe('Clinical Trials');
  });

  it('extracts pharmaceutical entities accurately', () => {
    const entities = extractPharmaEntities(
      'EMA and FDA review liposomal paclitaxel formulation for breast cancer using mRNA nanoparticle delivery'
    );
    expect(entities.organizations.length).toBeGreaterThan(0);
    expect(entities.diseases.some((d) => /cancer/i.test(d))).toBe(true);
    expect(entities.technologies.length).toBeGreaterThan(0);
  });

  it('normalizes URLs by stripping tracking params and detects title duplicates', () => {
    expect(
      normalizeUrl('https://www.fda.gov/drugs/news?utm_source=rss&utm_medium=feed#top')
    ).toBe(normalizeUrl('https://www.fda.gov/drugs/news/'));

    const sim = computeTitleSimilarity(
      'FDA issues voluntary recall of metformin extended-release tablets',
      'FDA issues voluntary recall for metformin extended release tablets'
    );
    expect(sim).toBeGreaterThan(0.75);

    const diff = computeTitleSimilarity(
      'FDA approves new diabetes therapy',
      'WHO releases vaccine cold-chain guidelines'
    );
    expect(diff).toBeLessThan(0.3);
  });

  it('validates AI summary lexical overlap against source metadata', () => {
    const article = {
      id: 'pn_test',
      dedupeKey: 'k1',
      headline: 'FDA approves novel monoclonal antibody for severe asthma',
      originalTitle: 'FDA approves novel monoclonal antibody for severe asthma',
      summary: 'The approval covers adult patients with eosinophilic asthma based on phase III data.',
      sourceId: 'openfda_approvals',
      sourceName: 'U.S. FDA',
      sourceClassification: 'Official Regulatory Source',
      isOfficialGovernment: true,
      isBreaking: false,
      priority: 'high',
      category: 'Drug Approvals',
      secondaryCategories: [],
      region: 'United States',
      country: 'United States',
      organization: 'FDA',
      publishedAt: '2025-11-10T00:00:00.000Z',
      updatedAt: null,
      retrievedAt: '2025-11-11T00:00:00.000Z',
      originalUrl: 'https://www.fda.gov/drugs',
      entities: { drugs: [], diseases: ['asthma'], technologies: ['monoclonal antibody'], organizations: ['FDA'] },
      verificationStatus: 'Verified from Official Source',
      publicationStatus: 'Published',
      version: 1,
      createdBy: 'ingestion',
      tags: [],
    } as PharmaNewsArticle;

    const aligned = validatePharmaNewsSummary(article, {
      shortSummary: 'FDA approved a novel monoclonal antibody for adult severe eosinophilic asthma.',
      detailedSummary: 'The approval is based on phase III clinical data as reported by the U.S. FDA.',
    });
    expect(aligned.status).toBe('matched');

    const unaligned = validatePharmaNewsSummary(article, {
      shortSummary: 'Quantum computer breaks cryptography benchmark tomorrow.',
      detailedSummary: 'Unrelated semiconductor fabrication yields improved globally.',
    });
    expect(unaligned.status).toBe('needs-review');
  });

  it('marks manual-only Indian/global regulators honestly without fake endpoints', () => {
    const manualSources = INITIAL_PHARMA_NEWS_SOURCES.filter((s) => s.accessMethod === 'manual_only');
    expect(manualSources.length).toBeGreaterThanOrEqual(4);
    for (const s of manualSources) {
      expect(s.liveSupported).toBe(false);
      expect(s.enabled).toBe(false);
    }
    const liveSources = INITIAL_PHARMA_NEWS_SOURCES.filter((s) => s.liveSupported);
    expect(liveSources.length).toBeGreaterThanOrEqual(10);
  });
});
