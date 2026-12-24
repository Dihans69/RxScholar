import { getAuth } from 'firebase/auth';
import {
  EquipmentItem3D,
  Lab3DFavoriteRecord,
  Lab3DProgressRecord,
  Lab3DSettings,
  MaterialRecord,
} from '../types/equipment3d';
import type { AcademicLevel, LabAssistantResponse } from '../server/lab3dAIService';

async function buildAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const adminToken = localStorage.getItem('rxscholar_admin_session_token');
    if (adminToken) {
      headers.Authorization = `Bearer ${adminToken}`;
      return headers;
    }
    const auth = getAuth();
    if (auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      if (idToken) headers.Authorization = `Bearer ${idToken}`;
    }
  } catch {
    // Fallback to anonymous / session-less client header
  }
  return headers;
}

export interface Lab3DBootstrapPayload {
  equipment: EquipmentItem3D[];
  materials: MaterialRecord[];
  settings: Lab3DSettings;
  progress: Lab3DProgressRecord;
  favorites: Lab3DFavoriteRecord[];
}

export const lab3DBackendService = {
  async fetchBootstrap(): Promise<Lab3DBootstrapPayload | null> {
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/lab3d/bootstrap', { headers });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.success) return null;
      return {
        equipment: data.equipment || [],
        materials: data.materials || [],
        settings: data.settings,
        progress: data.progress,
        favorites: data.favorites || [],
      };
    } catch {
      return null;
    }
  },

  async recordView(equipmentId: string): Promise<Lab3DProgressRecord | null> {
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/lab3d/progress/view', {
        method: 'POST',
        headers,
        body: JSON.stringify({ equipmentId }),
      });
      const data = await res.json();
      return data?.success ? data.progress : null;
    } catch {
      return null;
    }
  },

  async recordInspect(equipmentId: string, componentId: string): Promise<Lab3DProgressRecord | null> {
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/lab3d/progress/inspect', {
        method: 'POST',
        headers,
        body: JSON.stringify({ equipmentId, componentId }),
      });
      const data = await res.json();
      return data?.success ? data.progress : null;
    } catch {
      return null;
    }
  },

  async recordPractical(practicalId: string, apparatusId?: string): Promise<Lab3DProgressRecord | null> {
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/lab3d/progress/practical', {
        method: 'POST',
        headers,
        body: JSON.stringify({ practicalId, apparatusId }),
      });
      const data = await res.json();
      return data?.success ? data.progress : null;
    } catch {
      return null;
    }
  },

  async recordQuiz(equipmentId: string, score: number, total: number): Promise<Lab3DProgressRecord | null> {
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/lab3d/progress/quiz', {
        method: 'POST',
        headers,
        body: JSON.stringify({ equipmentId, score, total }),
      });
      const data = await res.json();
      return data?.success ? data.progress : null;
    } catch {
      return null;
    }
  },

  async recordAssembly(equipmentId: string): Promise<Lab3DProgressRecord | null> {
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/lab3d/progress/assembly', {
        method: 'POST',
        headers,
        body: JSON.stringify({ equipmentId }),
      });
      const data = await res.json();
      return data?.success ? data.progress : null;
    } catch {
      return null;
    }
  },

  async toggleFavorite(equipmentId: string): Promise<{
    isBookmarked: boolean;
    bookmarkedEquipmentIds: string[];
    favorites: Lab3DFavoriteRecord[];
  } | null> {
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/lab3d/favorites/toggle', {
        method: 'POST',
        headers,
        body: JSON.stringify({ equipmentId }),
      });
      const data = await res.json();
      return data?.success ? data : null;
    } catch {
      return null;
    }
  },

  async logModelError(equipmentId: string, detail: string): Promise<void> {
    try {
      const headers = await buildAuthHeaders();
      await fetch('/api/lab3d/logs/model-error', {
        method: 'POST',
        headers,
        body: JSON.stringify({ equipmentId, detail }),
      });
    } catch {
      // Non-blocking telemetry
    }
  },

  async askLabAssistant(params: {
    equipmentId: string;
    componentId?: string | null;
    question: string;
    academicLevel?: AcademicLevel;
    learningMode?: string;
    history?: { role: 'user' | 'assistant'; text: string }[];
    equipmentSnapshot?: EquipmentItem3D;
  }): Promise<LabAssistantResponse> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/lab3d/assistant', {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      throw new Error(data?.error || `Lab Assistant failed (HTTP ${res.status})`);
    }
    return data as LabAssistantResponse;
  },

  // Admin Operations
  async fetchAdminOverview(): Promise<any> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/lab3d/overview', { headers });
    const data = await res.json();
    if (!res.ok || !data?.success) throw new Error(data?.error || 'Failed to load 3D Lab Admin overview');
    return data;
  },

  async saveAdminEquipment(item: EquipmentItem3D): Promise<EquipmentItem3D> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/lab3d/equipment', {
      method: 'POST',
      headers,
      body: JSON.stringify(item),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) throw new Error(data?.error || 'Failed to save equipment');
    return data.equipment;
  },

  async deleteAdminEquipment(id: string): Promise<void> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/admin/lab3d/equipment/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    });
    const data = await res.json();
    if (!res.ok || !data?.success) throw new Error(data?.error || 'Failed to delete equipment');
  },

  async upload3DModelAsset(payload: {
    fileName: string;
    mimeType?: string;
    base64Content: string;
    equipmentId?: string;
  }): Promise<{ assetId: string; customModelUrl: string; modelFormat: string; sizeBytes: number }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/lab3d/upload-model', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) throw new Error(data?.error || 'Failed to upload 3D model');
    return data;
  },

  async updateAdminSettings(patch: Partial<Lab3DSettings>): Promise<Lab3DSettings> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/lab3d/settings', {
      method: 'PUT',
      headers,
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) throw new Error(data?.error || 'Failed to save settings');
    return data.settings;
  },

  async saveAdminMaterial(material: MaterialRecord): Promise<MaterialRecord> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/lab3d/materials', {
      method: 'POST',
      headers,
      body: JSON.stringify(material),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) throw new Error(data?.error || 'Failed to save material');
    return data.material;
  },
};
