import { ResearchItem, PharmaNewsItem } from '../types';
import { DbService } from './dbService';

export interface ResearchSyncResponse {
  success: boolean;
  count: number;
  items: ResearchItem[];
  timestamp: string;
}

export interface PubMedSearchResponse {
  success: boolean;
  query: string;
  count: number;
  items: ResearchItem[];
  timestamp: string;
}

export interface BreakthroughSynthesisResponse {
  success: boolean;
  item: ResearchItem | null;
  timestamp: string;
}

export class ResearchSyncService {
  /**
   * Syncs real-time peer-reviewed research from Europe PMC / PubMed
   */
  static async syncLiveResearch(
    topic: string = 'novel drug delivery Increting ADC cancer therapeutics 2026',
    count: number = 4,
    category?: string
  ): Promise<ResearchItem[]> {
    try {
      const res = await fetch('/api/research/live-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, count, category }),
      });

      if (!res.ok) {
        throw new Error(`Live research sync failed with status ${res.status}`);
      }

      const data: ResearchSyncResponse = await res.json();
      if (data.items && data.items.length > 0) {
        // Persist newly discovered papers into local database so they stay available
        for (const item of data.items) {
          await DbService.saveResearch(item);
        }
        return data.items;
      }
      return [];
    } catch (e) {
      console.warn('ResearchSyncService sync error:', e);
      return [];
    }
  }

  /**
   * Search global PubMed & Europe PMC repository on any term or disease
   */
  static async searchPubMed(
    query: string,
    limit: number = 8,
    category?: string
  ): Promise<ResearchItem[]> {
    try {
      const res = await fetch('/api/research/search-pubmed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, limit, category }),
      });

      if (!res.ok) {
        throw new Error(`PubMed search failed with status ${res.status}`);
      }

      const data: PubMedSearchResponse = await res.json();
      if (data.items && data.items.length > 0) {
        // Persist discovered papers
        for (const item of data.items) {
          await DbService.saveResearch(item);
        }
        return data.items;
      }
      return [];
    } catch (e) {
      console.warn('ResearchSyncService searchPubMed error:', e);
      return [];
    }
  }

  /**
   * Synthesize on-demand breakthrough research study using Gemini AI
   */
  static async synthesizeBreakthrough(
    topic: string,
    category?: string
  ): Promise<ResearchItem | null> {
    try {
      const res = await fetch('/api/research/synthesize-breakthrough', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, category }),
      });

      if (!res.ok) {
        throw new Error(`Breakthrough synthesis failed with status ${res.status}`);
      }

      const data: BreakthroughSynthesisResponse = await res.json();
      if (data.item) {
        await DbService.saveResearch(data.item);
        return data.item;
      }
      return null;
    } catch (e) {
      console.warn('ResearchSyncService synthesizeBreakthrough error:', e);
      return null;
    }
  }

  /**
   * Syncs real-time breaking pharmaceutical industry and regulatory news
   */
  static async syncLiveNews(): Promise<PharmaNewsItem[]> {
    try {
      const res = await fetch('/api/news/live-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      if (res.ok) {
        const data = await res.json();
        if (data.items && data.items.length > 0) {
          for (const item of data.items) {
            await DbService.saveNews(item);
          }
          return data.items;
        }
      }
      return [];
    } catch (e) {
      console.warn('ResearchSyncService syncLiveNews error:', e);
      return [];
    }
  }
}
