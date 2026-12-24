export interface GroundingSource {
  title: string;
  url: string;
  domain?: string;
}

export interface SearchGroundingResult {
  query: string;
  summary: string;
  keyFindings: string[];
  clinicalImplications: string;
  sources: GroundingSource[];
  webSearchQueries: string[];
  timestamp: string;
  modelUsed: string;
  isLiveGrounded: boolean;
}

export class SearchGroundingClient {
  static async searchLiveMedicalWeb(query: string): Promise<SearchGroundingResult | null> {
    try {
      const res = await fetch('/api/search/grounding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query.trim() }),
      });

      if (!res.ok) {
        throw new Error(`Search grounding failed with status ${res.status}`);
      }

      const json = await res.json();
      return json.data || null;
    } catch (err) {
      console.warn('SearchGroundingClient fetch error:', err);
      return null;
    }
  }
}
