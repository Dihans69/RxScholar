import { auth } from '../firebase/config';
import { adminAuthService } from './adminAuthService';
import type {
  ChartSpec,
  Presentation3DModelItem,
  PresentationAdminSettings,
  PresentationDocument,
  PresentationInputMode,
  PresentationPurpose,
  PresentationQualityReport,
  PresentationReference,
  PresentationSlide,
  PresentationTemplateConfig,
  PresentationVersionSnapshot,
  PresentationVisualMode,
} from '../types/presentationTypes';

async function buildAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const adminSess = adminAuthService.getSession();
  if (adminSess?.token) {
    headers.Authorization = `Bearer ${adminSess.token}`;
    return headers;
  }
  try {
    const user = auth?.currentUser;
    if (user) {
      const idToken = await user.getIdToken();
      headers.Authorization = `Bearer ${idToken}`;
    }
  } catch {
    // Allow guest preview mode when no Firebase user is active
  }
  return headers;
}

async function apiJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = await buildAuthHeaders();
  const res = await fetch(url, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface PresentationBootstrapPayload {
  actor: { uid: string; email?: string; isAdmin: boolean };
  settings: Partial<PresentationAdminSettings>;
  usage: {
    tier: string;
    tierLabel: string;
    decksThisMonth: number;
    maxDecksPerMonth: number;
    maxSlidesPerDeck: number;
    totalDecksOwned: number;
    allow3DStudio: boolean;
    allowAnimationStudio: boolean;
    allowPptxExport: boolean;
    allowVideoExport: boolean;
  };
  templates: PresentationTemplateConfig[];
  models3D: Presentation3DModelItem[];
  presentations: PresentationDocument[];
  sourcesCatalog: {
    writingDocs: Array<{ id: string; title: string; docCategory: string; wordCount: number }>;
    pharmacyNotes: Array<{ id: string; title: string; subjectName: string }>;
    researchPapers: Array<{ paperId: string; title: string; journal: string; year?: number }>;
  };
}

export const PresentationClientService = {
  async bootstrap(includeDeleted = false): Promise<PresentationBootstrapPayload> {
    return apiJson(`/api/presentations/bootstrap?includeDeleted=${includeDeleted ? 'true' : 'false'}`);
  },

  async listPresentations(params?: {
    includeDeleted?: boolean;
    search?: string;
    purpose?: string;
    sortBy?: 'updatedAt' | 'title' | 'createdAt';
  }): Promise<PresentationDocument[]> {
    const qs = new URLSearchParams();
    if (params?.includeDeleted) qs.set('includeDeleted', 'true');
    if (params?.search) qs.set('search', params.search);
    if (params?.purpose) qs.set('purpose', params.purpose);
    if (params?.sortBy) qs.set('sortBy', params.sortBy);
    const res = await apiJson<{ presentations: PresentationDocument[] }>(`/api/presentations?${qs.toString()}`);
    return res.presentations;
  },

  async getSharedPresentation(token: string): Promise<PresentationDocument> {
    const res = await apiJson<{ presentation: PresentationDocument }>(
      `/api/presentations/share/${encodeURIComponent(token)}`
    );
    return res.presentation;
  },

  async savePresentation(
    deck: Partial<PresentationDocument>,
    versionLabel?: string
  ): Promise<PresentationDocument> {
    if (deck.id) {
      const res = await apiJson<{ presentation: PresentationDocument }>(
        `/api/presentations/${encodeURIComponent(deck.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ presentation: deck, versionLabel }),
        }
      );
      return res.presentation;
    }
    const res = await apiJson<{ presentation: PresentationDocument }>('/api/presentations', {
      method: 'POST',
      body: JSON.stringify({ presentation: deck, versionLabel }),
    });
    return res.presentation;
  },

  async duplicatePresentation(id: string): Promise<PresentationDocument> {
    const res = await apiJson<{ presentation: PresentationDocument }>(
      `/api/presentations/${encodeURIComponent(id)}/duplicate`,
      { method: 'POST' }
    );
    return res.presentation;
  },

  async deletePresentation(id: string, permanent = false): Promise<void> {
    await apiJson(`/api/presentations/${encodeURIComponent(id)}?permanent=${permanent ? 'true' : 'false'}`, {
      method: 'DELETE',
    });
  },

  async restorePresentation(id: string): Promise<PresentationDocument> {
    const res = await apiJson<{ presentation: PresentationDocument }>(
      `/api/presentations/${encodeURIComponent(id)}/restore`,
      { method: 'POST' }
    );
    return res.presentation;
  },

  async updateShareVisibility(id: string, visibility: 'private' | 'shared'): Promise<PresentationDocument> {
    const res = await apiJson<{ presentation: PresentationDocument }>(
      `/api/presentations/${encodeURIComponent(id)}/share`,
      {
        method: 'POST',
        body: JSON.stringify({ visibility }),
      }
    );
    return res.presentation;
  },

  async listVersions(id: string): Promise<PresentationVersionSnapshot[]> {
    const res = await apiJson<{ versions: PresentationVersionSnapshot[] }>(
      `/api/presentations/${encodeURIComponent(id)}/versions`
    );
    return res.versions;
  },

  async restoreVersion(id: string, versionId: string): Promise<PresentationDocument> {
    const res = await apiJson<{ presentation: PresentationDocument }>(
      `/api/presentations/${encodeURIComponent(id)}/versions/restore`,
      {
        method: 'POST',
        body: JSON.stringify({ versionId }),
      }
    );
    return res.presentation;
  },

  async extractSource(payload: {
    mode: PresentationInputMode;
    text?: string;
    url?: string;
    fileName?: string;
    mimeType?: string;
    base64Content?: string;
    writingDocId?: string;
    noteId?: string;
    paperId?: string;
  }): Promise<{
    extractedText: string;
    wordCount: number;
    sourceSummary: string;
    references: PresentationReference[];
    csvChartSpec?: ChartSpec;
    warnings: string[];
  }> {
    return apiJson('/api/presentations/extract-source', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async generatePresentation(payload: {
    title?: string;
    topic: string;
    sourceText?: string;
    purpose: PresentationPurpose;
    inputMode: PresentationInputMode;
    visualMode: PresentationVisualMode;
    academicLevel: string;
    targetAudience: string;
    tone: string;
    language: string;
    slideCount: number;
    durationMinutes: number;
    themeId: string;
    accentColor: string;
    fontChoice: 'sans' | 'serif' | 'mono';
    presenterName?: string;
    institutionName?: string;
    references?: PresentationReference[];
    csvChartSpec?: ChartSpec;
  }): Promise<{ presentation: PresentationDocument; jobId: string }> {
    return apiJson('/api/presentations/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async runAISlideAction(payload: {
    deckTopic: string;
    slide: PresentationSlide;
    action:
      | 'rewrite-clearer'
      | 'simplify-audience'
      | 'expand-academic'
      | 'convert-comparison-table'
      | 'generate-speaker-notes'
      | 'generate-viva-questions'
      | 'custom-instruction';
    instruction?: string;
  }): Promise<{ proposedSlide: PresentationSlide; summary: string }> {
    return apiJson('/api/presentations/ai-slide-action', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async evaluateQuality(presentation: PresentationDocument): Promise<PresentationQualityReport> {
    const res = await apiJson<{ report: PresentationQualityReport }>('/api/presentations/quality-check', {
      method: 'POST',
      body: JSON.stringify({ presentation }),
    });
    return res.report;
  },

  async upload3DModel(payload: {
    name: string;
    category?: Presentation3DModelItem['category'];
    format: 'glb' | 'gltf' | 'obj' | 'stl';
    fileName: string;
    base64Content: string;
    description?: string;
  }): Promise<Presentation3DModelItem> {
    const res = await apiJson<{ model: Presentation3DModelItem }>('/api/presentations/3d-models', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.model;
  },

  async explain3DComponent(payload: {
    modelName: string;
    componentName: string;
    componentDescription?: string;
    deckTopic?: string;
  }): Promise<string> {
    const res = await apiJson<{ explanation: string }>('/api/presentations/3d-models/explain', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.explanation;
  },

  async logExport(payload: {
    presentationId: string;
    format: 'pptx' | 'pdf' | 'png' | 'jpeg' | 'html' | 'webm' | 'glb';
    slideCount: number;
    includedAnimations: boolean;
    included3DSnapshots: boolean;
    compatibilityNotes: string;
  }): Promise<void> {
    await apiJson('/api/presentations/exports/log', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async adminGetOverview(): Promise<{
    settings: PresentationAdminSettings;
    templates: PresentationTemplateConfig[];
    models3D: Presentation3DModelItem[];
    analytics: any;
  }> {
    return apiJson('/api/admin/presentations/overview');
  },

  async adminUpdateSettings(partial: Partial<PresentationAdminSettings>): Promise<PresentationAdminSettings> {
    const res = await apiJson<{ settings: PresentationAdminSettings }>('/api/admin/presentations/settings', {
      method: 'PUT',
      body: JSON.stringify(partial),
    });
    return res.settings;
  },

  async adminUpsertTemplate(tpl: Partial<PresentationTemplateConfig>): Promise<PresentationTemplateConfig> {
    const res = await apiJson<{ template: PresentationTemplateConfig }>('/api/admin/presentations/templates', {
      method: 'POST',
      body: JSON.stringify(tpl),
    });
    return res.template;
  },

  async adminDeleteTemplate(templateId: string): Promise<void> {
    await apiJson(`/api/admin/presentations/templates/${encodeURIComponent(templateId)}`, {
      method: 'DELETE',
    });
  },

  async adminUpdate3DModel(
    modelId: string,
    patch: Partial<Presentation3DModelItem>
  ): Promise<Presentation3DModelItem> {
    const res = await apiJson<{ model: Presentation3DModelItem }>(
      `/api/admin/presentations/3d-models/${encodeURIComponent(modelId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      }
    );
    return res.model;
  },
};
