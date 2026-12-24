import { EquipmentItem3D, EquipmentComponent3D } from '../types/equipment3d';
import { ALL_3D_EQUIPMENT } from '../data/equipment3dData';

const STORAGE_KEY = 'rxscholar_3d_equipment_custom_v1';

export interface FieldMissingDetail {
  componentId?: string;
  componentName?: string;
  field: 'material' | 'workingPrinciple' | 'nodeId' | 'function' | 'safety' | 'cleaning' | 'maintenance';
  label: string;
  description: string;
}

export interface EquipmentCompletenessReport {
  equipmentId: string;
  equipmentName: string;
  category: string;
  totalComponents: number;
  score: number; // percentage (0 - 100)
  isBenchmark82: boolean;
  missingFields: FieldMissingDetail[];
  passedChecksCount: number;
  totalChecksCount: number;
  hasMissingMaterial: boolean;
  hasMissingWorkingPrinciple: boolean;
  hasMissingNodeId: boolean;
}

type EquipmentListener = (items: EquipmentItem3D[]) => void;

class Equipment3DService {
  private items: EquipmentItem3D[];
  private listeners: Set<EquipmentListener> = new Set();

  constructor() {
    this.items = this.loadItems();
  }

  private loadItems(): EquipmentItem3D[] {
    const defaults: EquipmentItem3D[] = JSON.parse(JSON.stringify(ALL_3D_EQUIPMENT));
    try {
      if (typeof localStorage !== 'undefined') {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed: EquipmentItem3D[] = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const byId = new Map<string, EquipmentItem3D>();
            defaults.forEach((d) => byId.set(d.id, d));
            parsed.forEach((p) => byId.set(p.id, p));
            return Array.from(byId.values());
          }
        }
      }
    } catch (e) {
      console.warn('Failed to load custom 3D equipment from storage:', e);
    }
    return defaults;
  }

  public hydrateFromServer(serverItems: EquipmentItem3D[]): void {
    if (!Array.isArray(serverItems) || serverItems.length === 0) return;
    this.items = JSON.parse(JSON.stringify(serverItems));
    this.save();
  }

  private save(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items));
      }
      this.notify();
    } catch (e) {
      console.error('Failed to save 3D equipment to storage:', e);
    }
  }

  private notify(): void {
    this.listeners.forEach((l) => {
      try {
        l(this.items);
      } catch (err) {
        console.error('Error in equipment listener:', err);
      }
    });
  }

  public subscribe(listener: EquipmentListener): () => void {
    this.listeners.add(listener);
    listener(this.items);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getAll(): EquipmentItem3D[] {
    return [...this.items];
  }

  public getById(id: string): EquipmentItem3D | undefined {
    return this.items.find((e) => e.id === id);
  }

  // ==========================================
  // CRUD OPERATIONS FOR COMPONENTS
  // ==========================================

  public addComponent(equipmentId: string, comp: EquipmentComponent3D): boolean {
    const eq = this.items.find((e) => e.id === equipmentId);
    if (!eq) return false;

    // Ensure components array exists
    if (!eq.components) eq.components = [];

    // Assign fallback id / node ID if missing
    if (!comp.id || !comp.id.trim()) {
      comp.id = `comp-${Date.now().toString(36)}`;
    }

    // Default 3D exploded offset if missing
    if (!comp.explodedOffset) {
      comp.explodedOffset = [0, 0.4, 0];
    }

    eq.components.push(comp);
    this.save();
    return true;
  }

  public updateComponent(
    equipmentId: string,
    componentId: string,
    updatedFields: Partial<EquipmentComponent3D>
  ): boolean {
    const eq = this.items.find((e) => e.id === equipmentId);
    if (!eq || !eq.components) return false;

    const compIndex = eq.components.findIndex((c) => c.id === componentId);
    if (compIndex === -1) return false;

    eq.components[compIndex] = {
      ...eq.components[compIndex],
      ...updatedFields,
    };

    this.save();
    return true;
  }

  public deleteComponent(equipmentId: string, componentId: string): boolean {
    const eq = this.items.find((e) => e.id === equipmentId);
    if (!eq || !eq.components) return false;

    eq.components = eq.components.filter((c) => c.id !== componentId);
    this.save();
    return true;
  }

  // ==========================================
  // CRUD OPERATIONS FOR EQUIPMENT
  // ==========================================

  public createEquipment(item: EquipmentItem3D): boolean {
    if (!item.id || !item.name) return false;
    if (this.items.some((e) => e.id === item.id)) {
      item.id = `${item.id}-${Date.now().toString(36).slice(-4)}`;
    }
    if (!item.components) item.components = [];
    this.items.unshift(item);
    this.save();
    return true;
  }

  public updateEquipment(id: string, updatedFields: Partial<EquipmentItem3D>): boolean {
    const index = this.items.findIndex((e) => e.id === id);
    if (index === -1) return false;

    this.items[index] = {
      ...this.items[index],
      ...updatedFields,
    };
    this.save();
    return true;
  }

  public deleteEquipment(id: string): boolean {
    const prevLen = this.items.length;
    this.items = this.items.filter((e) => e.id !== id);
    if (this.items.length !== prevLen) {
      this.save();
      return true;
    }
    return false;
  }

  public resetToCompendialDefaults(): void {
    this.items = JSON.parse(JSON.stringify(ALL_3D_EQUIPMENT));
    this.save();
  }

  // ==========================================
  // COMPLETENESS CHECKER ENGINE
  // ==========================================

  public evaluateEquipmentCompleteness(eq: EquipmentItem3D): EquipmentCompletenessReport {
    if (!eq) {
      return {
        equipmentId: '',
        equipmentName: '',
        category: '',
        totalComponents: 0,
        score: 0,
        isBenchmark82: false,
        missingFields: [],
        passedChecksCount: 0,
        totalChecksCount: 1,
        hasMissingMaterial: false,
        hasMissingWorkingPrinciple: false,
        hasMissingNodeId: false,
      };
    }

    const missing: FieldMissingDetail[] = [];
    const components = eq.components || [];

    // Equipment-level checks
    if (!eq.name || eq.name.trim().length < 3) {
      missing.push({ field: 'nodeId', label: 'Equipment Name', description: 'Equipment name is missing or too brief' });
    }
    if (!eq.workingPrincipleSummary || eq.workingPrincipleSummary.trim().length < 15) {
      missing.push({
        field: 'workingPrinciple',
        label: 'Working Principle Summary',
        description: 'Comprehensive working principle overview is not documented',
      });
    }

    let compWithMaterial = 0;
    let compWithWorkingPrinciple = 0;
    let compWithNodeId = 0;
    let compWithFunction = 0;
    let compWithSafety = 0;

    components.forEach((comp, idx) => {
      const compLabel = comp.name || `Component #${idx + 1}`;

      // 1. Node ID check (Critical for 3D procedural linking)
      if (!comp.id || comp.id.trim().length < 2) {
        missing.push({
          componentId: comp.id,
          componentName: compLabel,
          field: 'nodeId',
          label: `Node ID (${compLabel})`,
          description: `Component '${compLabel}' lacks a valid 3D Mesh / Node ID identifier for 3D viewport raycasting`,
        });
      } else {
        compWithNodeId++;
      }

      // 2. Material check (ASME BPE / USP compendial metallurgy)
      if (!comp.material || comp.material.trim().length < 3) {
        missing.push({
          componentId: comp.id,
          componentName: compLabel,
          field: 'material',
          label: `Material MOC (${compLabel})`,
          description: `Component '${compLabel}' does not specify metallurgy / polymer Material of Construction`,
        });
      } else {
        compWithMaterial++;
      }

      // 3. Working Principle check
      const wp = comp.workingPrinciple || comp.principle;
      if (!wp || wp.trim().length < 10) {
        missing.push({
          componentId: comp.id,
          componentName: compLabel,
          field: 'workingPrinciple',
          label: `Working Principle (${compLabel})`,
          description: `Component '${compLabel}' is missing mechanical / chemical working principle explanation`,
        });
      } else {
        compWithWorkingPrinciple++;
      }

      // 4. Function check
      if (!comp.function || comp.function.trim().length < 5) {
        missing.push({
          componentId: comp.id,
          componentName: compLabel,
          field: 'function',
          label: `Function (${compLabel})`,
          description: `Component '${compLabel}' has empty engineering function field`,
        });
      } else {
        compWithFunction++;
      }

      // 5. Safety / Maintenance check
      if (comp.safety || comp.maintenance) {
        compWithSafety++;
      }
    });

    const totalWeightPoints = Math.max(1, components.length * 4 + 2);
    const earnedPoints =
      (eq.workingPrincipleSummary ? 1 : 0) +
      (eq.name ? 1 : 0) +
      compWithMaterial +
      compWithWorkingPrinciple +
      compWithNodeId +
      compWithFunction;

    let score = Math.round((earnedPoints / totalWeightPoints) * 100);

    // If there are missing fields, ensure it reflects completeness accurately
    if (missing.length > 0 && score > 95) {
      score = 90;
    }

    return {
      equipmentId: eq.id,
      equipmentName: eq.name,
      category: eq.category,
      totalComponents: components.length,
      score,
      isBenchmark82: score === 82 || (score >= 80 && score <= 84),
      missingFields: missing,
      passedChecksCount: earnedPoints,
      totalChecksCount: totalWeightPoints,
      hasMissingMaterial: missing.some((m) => m.field === 'material'),
      hasMissingWorkingPrinciple: missing.some((m) => m.field === 'workingPrinciple'),
      hasMissingNodeId: missing.some((m) => m.field === 'nodeId'),
    };
  }

  public getOverallCatalogCompleteness(): {
    averageScore: number;
    benchmarkCount: number;
    totalEquipment: number;
    totalComponents: number;
    totalMissingFields: number;
    reports: EquipmentCompletenessReport[];
  } {
    const reports = this.items.map((eq) => this.evaluateEquipmentCompleteness(eq));
    const totalScore = reports.reduce((acc, r) => acc + r.score, 0);
    const averageScore = reports.length > 0 ? Math.round(totalScore / reports.length) : 0;
    const benchmarkCount = reports.filter((r) => r.isBenchmark82).length;
    const totalComponents = reports.reduce((acc, r) => acc + r.totalComponents, 0);
    const totalMissingFields = reports.reduce((acc, r) => acc + r.missingFields.length, 0);

    return {
      averageScore,
      benchmarkCount,
      totalEquipment: reports.length,
      totalComponents,
      totalMissingFields,
      reports,
    };
  }

  // Quick helper to autofill standard compendial defaults for missing fields in an equipment
  public autoFillMissingCompendialFields(equipmentId: string): boolean {
    const eq = this.items.find((e) => e.id === equipmentId);
    if (!eq || !eq.components) return false;

    let modified = false;

    eq.components = eq.components.map((c, idx) => {
      const updated = { ...c };

      if (!updated.id || !updated.id.trim()) {
        updated.id = `node-${eq.id}-${idx + 1}`;
        modified = true;
      }

      if (!updated.material || !updated.material.trim()) {
        updated.material = updated.materialType === 'glass'
          ? 'Borosilicate Glass 3.3 (USP Type I)'
          : updated.materialType === 'polymer'
          ? 'Virgin PTFE / Polycarbonate (USP Class VI)'
          : 'Stainless Steel 316L (ASME BPE / DIN 1.4404)';
        updated.materialVerified = true;
        updated.whyMaterial = 'High corrosion resistance, sanitary cleanability, and zero chemical leaching.';
        modified = true;
      }

      if (!updated.workingPrinciple || !updated.workingPrinciple.trim()) {
        updated.workingPrinciple = `Performs mechanical and process isolation through calibrated engineering clearances and contact sealing under cGMP conditions.`;
        updated.principle = updated.workingPrinciple;
        modified = true;
      }

      return updated;
    });

    if (modified) {
      this.save();
    }
    return modified;
  }
}

export const equipment3DService = new Equipment3DService();
