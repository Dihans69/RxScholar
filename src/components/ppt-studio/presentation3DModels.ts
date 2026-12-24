import * as THREE from 'three';
import { ALL_3D_EQUIPMENT } from '../../data/equipment3dData';
import { CURATED_3D_MODELS_CATALOG } from '../../data/presentationPresets';
import type { Presentation3DModelComponent, Presentation3DModelItem } from '../../types/presentationTypes';
import { buildProcedural3DModel } from '../lab-3d/proceduralModels';

export interface Presentation3DSceneResult {
  rootGroup: THREE.Group;
  componentMeshes: Map<string, THREE.Object3D>;
  components: Presentation3DModelComponent[];
}

function registerComponentGroup(
  root: THREE.Group,
  map: Map<string, THREE.Object3D>,
  componentId: string,
  obj: THREE.Object3D,
  explodeVec: THREE.Vector3
) {
  obj.userData.componentId = componentId;
  obj.userData.basePos = obj.position.clone();
  obj.userData.explodeDir = explodeVec.clone();
  obj.traverse((child) => {
    if (!child.userData.componentId) {
      child.userData.componentId = componentId;
    }
  });
  root.add(obj);
  map.set(componentId, obj);
}

function buildLnpNanoparticle(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Core (ionizable lipids)
  const coreGroup = new THREE.Group();
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    roughness: 0.35,
    metalness: 0.15,
  });
  const coreSphere = new THREE.Mesh(new THREE.SphereGeometry(0.68, 28, 28), coreMat);
  coreGroup.add(coreSphere);
  registerComponentGroup(root, map, 'ionizable-core', coreGroup, new THREE.Vector3(0, -0.5, 0));

  // Encapsulated mRNA helical strands
  const mrnaGroup = new THREE.Group();
  const mrnaMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.3,
    emissive: 0x78350f,
    emissiveIntensity: 0.25,
  });
  for (let s = 0; s < 3; s++) {
    const torus = new THREE.Mesh(new THREE.TorusGeometry(0.42 - s * 0.08, 0.045, 12, 36), mrnaMat);
    torus.rotation.x = Math.PI * (0.25 + s * 0.3);
    torus.rotation.y = s * 0.9;
    mrnaGroup.add(torus);
  }
  registerComponentGroup(root, map, 'mrna-strand', mrnaGroup, new THREE.Vector3(0, 0.95, 0));

  // Cutaway Phospholipid/Cholesterol Shell (half dome)
  const shellGroup = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.3,
    metalness: 0.2,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const shellHemisphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 32, 24, 0, Math.PI * 1.45, 0, Math.PI),
    shellMat
  );
  shellGroup.add(shellHemisphere);
  registerComponentGroup(root, map, 'lipid-shell', shellGroup, new THREE.Vector3(-0.75, 0.25, 0));

  // Outer PEG-2000 Corona brush
  const pegGroup = new THREE.Group();
  const pegMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    roughness: 0.25,
    metalness: 0.4,
  });
  const pegHeadGeom = new THREE.SphereGeometry(0.055, 10, 10);
  const pegStemGeom = new THREE.CylinderGeometry(0.015, 0.015, 0.22, 8);
  const count = 24;
  for (let i = 0; i < count; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    if (theta % (Math.PI * 2) > Math.PI * 1.45) continue;
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta)
    );
    const stem = new THREE.Mesh(pegStemGeom, pegMat);
    stem.position.copy(dir.clone().multiplyScalar(1.16));
    stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const head = new THREE.Mesh(pegHeadGeom, pegMat);
    head.position.copy(dir.clone().multiplyScalar(1.28));
    pegGroup.add(stem, head);
  }
  registerComponentGroup(root, map, 'peg-corona', pegGroup, new THREE.Vector3(0.85, 0.45, 0));
}

function buildLiposomeBilayer(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Aqueous Lumen
  const lumenGroup = new THREE.Group();
  const lumenMat = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    roughness: 0.2,
    transparent: true,
    opacity: 0.78,
  });
  lumenGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 28), lumenMat));
  registerComponentGroup(root, map, 'aqueous-lumen', lumenGroup, new THREE.Vector3(0, 0.85, 0));

  // Inner hydrophobic tail ring
  const tailGroup = new THREE.Group();
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.1 });
  const tailDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 28, 20, 0, Math.PI * 1.35, 0, Math.PI),
    new THREE.MeshStandardMaterial({ ...tailMat, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
  );
  tailGroup.add(tailDome);
  registerComponentGroup(root, map, 'hydrophobic-core', tailGroup, new THREE.Vector3(-0.7, -0.2, 0));

  // Outer hydrophilic headgroups
  const outerGroup = new THREE.Group();
  const headMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.25 });
  const beadGeom = new THREE.SphereGeometry(0.08, 12, 12);
  for (let i = 0; i < 36; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / 36);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    if (theta % (Math.PI * 2) > Math.PI * 1.35) continue;
    const bead = new THREE.Mesh(beadGeom, headMat);
    bead.position.set(
      1.12 * Math.sin(phi) * Math.cos(theta),
      1.12 * Math.cos(phi),
      1.12 * Math.sin(phi) * Math.sin(theta)
    );
    outerGroup.add(bead);
  }
  registerComponentGroup(root, map, 'outer-leaflet', outerGroup, new THREE.Vector3(0.85, 0.2, 0));
}

function buildIggAntibody(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Fc stem
  const fcGroup = new THREE.Group();
  const fcMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.3, metalness: 0.2 });
  const stemL = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.85, 10, 16), fcMat);
  stemL.position.set(-0.22, -0.55, 0);
  const stemR = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.85, 10, 16), fcMat);
  stemR.position.set(0.22, -0.55, 0);
  fcGroup.add(stemL, stemR);
  registerComponentGroup(root, map, 'fc-domain', fcGroup, new THREE.Vector3(0, -0.8, 0));

  // Hinge
  const hingeGroup = new THREE.Group();
  const hingeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.5 });
  const bridge1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 12), hingeMat);
  bridge1.rotation.z = Math.PI / 2;
  bridge1.position.set(0, 0.05, 0);
  const bridge2 = bridge1.clone();
  bridge2.position.set(0, -0.1, 0);
  hingeGroup.add(bridge1, bridge2);
  registerComponentGroup(root, map, 'hinge-region', hingeGroup, new THREE.Vector3(0, 0, 0.7));

  // Fab antigen-binding arms
  const fabGroup = new THREE.Group();
  const heavyArmMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.28, metalness: 0.2 });
  const lightArmMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.28, metalness: 0.2 });
  for (const sign of [-1, 1]) {
    const heavyArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.9, 10, 16), heavyArmMat);
    heavyArm.position.set(sign * 0.65, 0.65, 0);
    heavyArm.rotation.z = -sign * 0.62;
    const lightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.68, 10, 16), lightArmMat);
    lightArm.position.set(sign * 0.94, 0.54, 0.16);
    lightArm.rotation.z = -sign * 0.62;
    fabGroup.add(heavyArm, lightArm);
  }
  registerComponentGroup(root, map, 'fab-arms', fabGroup, new THREE.Vector3(0, 0.9, 0));
}

function buildReceptorLigand(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Lipid bilayer slab
  const slabGroup = new THREE.Group();
  const slabMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.5,
    transparent: true,
    opacity: 0.55,
  });
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.75, 36), slabMat);
  slab.position.y = -0.15;
  slabGroup.add(slab);
  registerComponentGroup(root, map, 'membrane-slab', slabGroup, new THREE.Vector3(0, -0.75, 0));

  // 7-Transmembrane alpha helices
  const tmGroup = new THREE.Group();
  const helixMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.3 });
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const helix = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.55, 16), helixMat);
    helix.position.set(Math.cos(angle) * 0.55, 0, Math.sin(angle) * 0.55);
    helix.rotation.z = Math.cos(angle) * 0.12;
    tmGroup.add(helix);
  }
  registerComponentGroup(root, map, 'tm-helices', tmGroup, new THREE.Vector3(-0.7, 0.3, 0));

  // Orthosteric drug ligand
  const ligandGroup = new THREE.Group();
  const ligMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    roughness: 0.2,
    metalness: 0.3,
    emissive: 0x881337,
    emissiveIntensity: 0.35,
  });
  const ligCore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), ligMat);
  ligCore.position.set(0, 0.65, 0);
  const ligTail = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), ligMat);
  ligTail.position.set(0.24, 0.78, 0.1);
  ligandGroup.add(ligCore, ligTail);
  registerComponentGroup(root, map, 'ligand-core', ligandGroup, new THREE.Vector3(0, 1.1, 0));
}

function buildTabletMatrixCutaway(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Enteric outer film coat
  const coatGroup = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35, metalness: 0.1 });
  const coatShell = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.18, 0.56, 36, 1, false, 0, Math.PI * 1.4),
    coatMat
  );
  coatGroup.add(coatShell);
  registerComponentGroup(root, map, 'film-coat', coatGroup, new THREE.Vector3(-0.75, 0.35, 0));

  // Hydrated HPMC Gel Layer
  const gelGroup = new THREE.Group();
  const gelMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    roughness: 0.25,
    transparent: true,
    opacity: 0.78,
  });
  const gelRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.98, 0.98, 0.44, 36, 1, false, 0, Math.PI * 1.65),
    gelMat
  );
  gelGroup.add(gelRing);
  registerComponentGroup(root, map, 'gel-layer', gelGroup, new THREE.Vector3(0.65, 0.45, 0));

  // Inner compressed API core
  const coreGroup = new THREE.Group();
  const coreMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.32, 32), coreMat);
  coreGroup.add(core);
  registerComponentGroup(root, map, 'api-core', coreGroup, new THREE.Vector3(0, -0.5, 0));
}

function buildAspirinMolecule(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  const bondMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.5 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.3 });
  const oxygenMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25, metalness: 0.2 });

  // Phenyl ring (6 carbons)
  const arylGroup = new THREE.Group();
  const ringR = 0.7;
  const ringPts: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Vector3(Math.cos(a) * ringR, Math.sin(a) * ringR, 0);
    ringPts.push(p);
    const atom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 18), carbonMat);
    atom.position.copy(p);
    arylGroup.add(atom);
  }
  for (let i = 0; i < 6; i++) {
    const p1 = ringPts[i];
    const p2 = ringPts[(i + 1) % 6];
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    const len = p1.distanceTo(p2);
    const bond = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 10), bondMat);
    bond.position.copy(mid);
    bond.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
    arylGroup.add(bond);
  }
  registerComponentGroup(root, map, 'aryl-ring', arylGroup, new THREE.Vector3(-0.6, 0, 0));

  // Carboxylic acid anchor
  const carbGroup = new THREE.Group();
  const cPos = new THREE.Vector3(1.25, 0.3, 0.15);
  const o1Pos = new THREE.Vector3(1.55, 0.72, 0.3);
  const o2Pos = new THREE.Vector3(1.62, -0.15, -0.05);
  const cAtom = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 16), carbonMat);
  cAtom.position.copy(cPos);
  const o1Atom = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 16), oxygenMat);
  o1Atom.position.copy(o1Pos);
  const o2Atom = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 16), oxygenMat);
  o2Atom.position.copy(o2Pos);
  carbGroup.add(cAtom, o1Atom, o2Atom);
  registerComponentGroup(root, map, 'carboxyl-group', carbGroup, new THREE.Vector3(0.8, 0.4, 0));

  // Acetyl ester
  const esterGroup = new THREE.Group();
  const oEst = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 16), oxygenMat);
  oEst.position.set(0.35, 1.15, -0.15);
  const cAc = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 16), carbonMat);
  cAc.position.set(-0.15, 1.55, -0.25);
  const oAc = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 16), oxygenMat);
  oAc.position.set(-0.68, 1.48, -0.3);
  const cMe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), carbonMat);
  cMe.position.set(-0.08, 2.08, -0.2);
  esterGroup.add(oEst, cAc, oAc, cMe);
  registerComponentGroup(root, map, 'acetyl-ester', esterGroup, new THREE.Vector3(0, 0.85, 0));
}

export function buildPresentation3DSceneModel(
  modelId: string,
  catalogItem?: Presentation3DModelItem
): Presentation3DSceneResult {
  const rootGroup = new THREE.Group();
  const componentMeshes = new Map<string, THREE.Object3D>();
  const resolved = catalogItem || CURATED_3D_MODELS_CATALOG.find((m) => m.id === modelId);

  const pType = resolved?.proceduralType || modelId;

  switch (pType) {
    case 'lnp_nanoparticle':
      buildLnpNanoparticle(rootGroup, componentMeshes);
      return { rootGroup, componentMeshes, components: resolved?.components || [] };
    case 'liposome_bilayer':
      buildLiposomeBilayer(rootGroup, componentMeshes);
      return { rootGroup, componentMeshes, components: resolved?.components || [] };
    case 'igg_antibody':
      buildIggAntibody(rootGroup, componentMeshes);
      return { rootGroup, componentMeshes, components: resolved?.components || [] };
    case 'receptor_ligand':
      buildReceptorLigand(rootGroup, componentMeshes);
      return { rootGroup, componentMeshes, components: resolved?.components || [] };
    case 'tablet_matrix_cutaway':
      buildTabletMatrixCutaway(rootGroup, componentMeshes);
      return { rootGroup, componentMeshes, components: resolved?.components || [] };
    case 'aspirin_molecule':
      buildAspirinMolecule(rootGroup, componentMeshes);
      return { rootGroup, componentMeshes, components: resolved?.components || [] };
    default: {
      // Delegate to RxScholar's existing 3D Pharmaceutical Equipment Builder
      const eq =
        ALL_3D_EQUIPMENT.find(
          (e) => e.modelType === pType || `model-eq-${e.id}` === modelId || e.id === modelId
        ) || ALL_3D_EQUIPMENT[0];
      const built = buildProcedural3DModel(eq);
      built.componentMeshes.forEach((obj, compId) => {
        obj.userData.basePos = obj.position.clone();
        const dir = obj.position.clone();
        if (dir.lengthSq() < 0.01) dir.set(0, 0.7, 0);
        obj.userData.explodeDir = dir.normalize().multiplyScalar(0.8);
      });
      return {
        rootGroup: built.rootGroup,
        componentMeshes: built.componentMeshes,
        components:
          resolved?.components ||
          eq.components.map((c) => ({
            id: c.id,
            name: c.name,
            material: c.material || '316L Stainless / Borosilicate',
            description: c.function || c.whatIsIt || c.name,
            roleInMechanism: c.workingPrinciple || c.importance || c.function || '',
          })),
      };
    }
  }
}
