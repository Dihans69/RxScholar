import * as THREE from 'three';
import { EquipmentItem3D } from '../../types/equipment3d';

export interface ModelBuildResult {
  rootGroup: THREE.Group;
  componentMeshes: Map<string, THREE.Object3D>;
}

export function buildProcedural3DModel(equipment: EquipmentItem3D): ModelBuildResult {
  const rootGroup = new THREE.Group();
  rootGroup.name = equipment.id;
  const componentMeshes = new Map<string, THREE.Object3D>();

  switch (equipment.modelType) {
    case 'rotary_tablet_press':
      buildRotaryTabletPress(rootGroup, componentMeshes);
      break;
    case 'single_punch_press':
      buildSinglePunchPress(rootGroup, componentMeshes);
      break;
    case 'tablet_coating_pan':
      buildTabletCoatingPan(rootGroup, componentMeshes);
      break;
    case 'tablet_hardness_tester':
      buildTabletHardnessTester(rootGroup, componentMeshes);
      break;
    case 'friability_apparatus':
      buildFriabilityApparatus(rootGroup, componentMeshes);
      break;
    case 'fluid_bed_dryer':
      buildFluidBedDryer(rootGroup, componentMeshes);
      break;
    case 'dissolution_apparatus':
      buildDissolutionApparatus(rootGroup, componentMeshes);
      break;
    case 'hplc_system':
      buildHPLCSystem(rootGroup, componentMeshes);
      break;
    case 'uv_vis_spectrophotometer':
      buildUVVisSpectrophotometer(rootGroup, componentMeshes);
      break;
    case 'autoclave':
      buildAutoclave(rootGroup, componentMeshes);
      break;
    case 'isolated_organ_bath':
      buildIsolatedOrganBath(rootGroup, componentMeshes);
      break;
    case 'soxhlet_extractor':
      buildSoxhletExtractor(rootGroup, componentMeshes);
      break;
    case 'industrial_mixing_tank':
      buildIndustrialMixingTank(rootGroup, componentMeshes);
      break;
    case 'blister_packaging':
      buildBlisterPackagingMachine(rootGroup, componentMeshes);
      break;
    case 'biosafety_cabinet':
      buildBiosafetyCabinet(rootGroup, componentMeshes);
      break;
    case 'franz_diffusion_cell':
      buildFranzDiffusionCell(rootGroup, componentMeshes);
      break;
    case 'rapid_mixer_granulator':
      buildRapidMixerGranulator(rootGroup, componentMeshes);
      break;
    case 'spray_dryer':
      buildSprayDryer(rootGroup, componentMeshes);
      break;
    case 'disintegration_apparatus':
      buildDisintegrationApparatus(rootGroup, componentMeshes);
      break;
    case 'homogenizer':
      buildHighPressureHomogenizer(rootGroup, componentMeshes);
      break;
    case 'bioreactor_fermenter':
      buildBioreactorFermenter(rootGroup, componentMeshes);
      break;
    case 'heat_exchanger':
      buildShellTubeHeatExchanger(rootGroup, componentMeshes);
      break;
    case 'rotary_evaporator':
      buildRotaryEvaporator(rootGroup, componentMeshes);
      break;
    case 'capsule_filling_machine':
      buildCapsuleFillingMachine(rootGroup, componentMeshes);
      break;
    default:
      buildGenericPharmaceuticalApparatus(rootGroup, componentMeshes, equipment);
      break;
  }

  return { rootGroup, componentMeshes };
}

// 1. ROTARY TABLET PRESS
function buildRotaryTabletPress(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Base Cabinet
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3, metalness: 0.8 });
  const baseGeom = new THREE.CylinderGeometry(1.2, 1.3, 1.2, 32);
  const baseMesh = new THREE.Mesh(baseGeom, baseMat);
  baseMesh.position.y = -1.0;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  baseMesh.userData = { componentId: 'turret' };
  root.add(baseMesh);

  // Turret (Center)
  const turretGroup = new THREE.Group();
  turretGroup.userData = { componentId: 'turret' };
  const turretMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.15, metalness: 0.9 });
  const turretCore = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.6, 36), turretMat);
  turretCore.position.y = 0.1;
  turretGroup.add(turretCore);

  // Dies ring around turret
  const diesGroup = new THREE.Group();
  diesGroup.userData = { componentId: 'dies' };
  const dieMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.95 });
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const die = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 16), dieMat);
    die.position.set(Math.cos(angle) * 0.75, 0.1, Math.sin(angle) * 0.75);
    diesGroup.add(die);
  }
  turretGroup.add(diesGroup);
  map.set('dies', diesGroup);

  // Upper punches
  const upperGroup = new THREE.Group();
  upperGroup.userData = { componentId: 'upper-punches' };
  const punchMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.1, metalness: 0.95 });
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const punch = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 16), punchMat);
    punch.position.set(Math.cos(angle) * 0.75, 0.6, Math.sin(angle) * 0.75);
    upperGroup.add(punch);
  }
  root.add(upperGroup);
  map.set('upper-punches', upperGroup);

  // Lower punches
  const lowerGroup = new THREE.Group();
  lowerGroup.userData = { componentId: 'lower-punches' };
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const punch = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 16), punchMat);
    punch.position.set(Math.cos(angle) * 0.75, -0.4, Math.sin(angle) * 0.75);
    lowerGroup.add(punch);
  }
  root.add(lowerGroup);
  map.set('lower-punches', lowerGroup);

  root.add(turretGroup);
  map.set('turret', turretGroup);

  // Force Feeder
  const feederGroup = new THREE.Group();
  feederGroup.userData = { componentId: 'force-feeder' };
  const feederMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.8 });
  const feederBox = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.18, 0.6), feederMat);
  feederBox.position.set(0, 0.35, 0.4);
  feederGroup.add(feederBox);
  root.add(feederGroup);
  map.set('force-feeder', feederGroup);

  // Hopper
  const hopperGroup = new THREE.Group();
  hopperGroup.userData = { componentId: 'hopper' };
  const hopperMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.85 });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.8, 24, 1, true), hopperMat);
  cone.position.set(0, 1.4, 0.4);
  cone.rotation.x = Math.PI;
  hopperGroup.add(cone);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.4, 20), hopperMat);
  neck.position.set(0, 0.9, 0.4);
  hopperGroup.add(neck);
  root.add(hopperGroup);
  map.set('hopper', hopperGroup);

  // Compression Rollers
  const rollerGroup = new THREE.Group();
  rollerGroup.userData = { componentId: 'compression-rollers' };
  const rollerMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.15, metalness: 0.9 });
  const upperRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.3, 24), rollerMat);
  upperRoller.rotation.z = Math.PI / 2;
  upperRoller.position.set(-0.75, 0.85, 0);
  rollerGroup.add(upperRoller);
  const lowerRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.3, 24), rollerMat);
  lowerRoller.rotation.z = Math.PI / 2;
  lowerRoller.position.set(-0.75, -0.65, 0);
  rollerGroup.add(lowerRoller);
  root.add(rollerGroup);
  map.set('compression-rollers', rollerGroup);

  // Ejection Chute
  const chuteGroup = new THREE.Group();
  chuteGroup.userData = { componentId: 'ejection-cam' };
  const chuteMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4, metalness: 0.6 });
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.8), chuteMat);
  chute.position.set(0.75, 0.2, 0.6);
  chute.rotation.x = 0.3;
  chuteGroup.add(chute);
  root.add(chuteGroup);
  map.set('ejection-cam', chuteGroup);

  // Transparent Housing / Safety Guards
  const housingGroup = new THREE.Group();
  housingGroup.userData = { componentId: 'housing-guard' };
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.1,
    transmission: 0.7,
    thickness: 0.5,
    transparent: true,
    opacity: 0.35,
  });
  const guard = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.4, 32, 1, true), glassMat);
  guard.position.y = 0.4;
  housingGroup.add(guard);
  root.add(housingGroup);
  map.set('housing-guard', housingGroup);
}

// 2. FLUID BED DRYER
function buildFluidBedDryer(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Inlet Air Plenum (Bottom)
  const inletGroup = new THREE.Group();
  inletGroup.userData = { componentId: 'inlet-plenum' };
  const inletMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.6 });
  const inletBox = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 1.3), inletMat);
  inletBox.position.y = -1.3;
  inletGroup.add(inletBox);
  root.add(inletGroup);
  map.set('inlet-plenum', inletGroup);

  // Distribution Plate (Screen)
  const distGroup = new THREE.Group();
  distGroup.userData = { componentId: 'distribution-plate' };
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9 });
  const screen = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 32), screenMat);
  screen.position.y = -0.85;
  distGroup.add(screen);
  root.add(distGroup);
  map.set('distribution-plate', distGroup);

  // Product Container Bowl (Conical)
  const bowlGroup = new THREE.Group();
  bowlGroup.userData = { componentId: 'product-bowl' };
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.85 });
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.6, 0.9, 32), bowlMat);
  bowl.position.y = -0.35;
  bowlGroup.add(bowl);
  // Sight glass window
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transmission: 0.85, transparent: true, opacity: 0.45 });
  const windowDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 20), glassMat);
  windowDisc.rotation.x = Math.PI / 2;
  windowDisc.position.set(0, -0.35, 0.7);
  bowlGroup.add(windowDisc);
  root.add(bowlGroup);
  map.set('product-bowl', bowlGroup);

  // Expansion Chamber
  const expGroup = new THREE.Group();
  expGroup.userData = { componentId: 'expansion-chamber' };
  const expMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.8 });
  const expansion = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.75, 1.2, 32), expMat);
  expansion.position.y = 0.7;
  expGroup.add(expansion);
  root.add(expGroup);
  map.set('expansion-chamber', expGroup);

  // Multi-Finger Filter Bags (Top)
  const filterGroup = new THREE.Group();
  filterGroup.userData = { componentId: 'filter-bags' };
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8, metalness: 0.1 });
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 16), bagMat);
    bag.position.set(Math.cos(angle) * 0.45, 1.5, Math.sin(angle) * 0.45);
    filterGroup.add(bag);
  }
  const topCover = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.2, 32), expMat);
  topCover.position.y = 1.9;
  filterGroup.add(topCover);
  root.add(filterGroup);
  map.set('filter-bags', filterGroup);

  // Exhaust Duct / Blower
  const exhaustGroup = new THREE.Group();
  exhaustGroup.userData = { componentId: 'exhaust-blower' };
  const ductMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3, metalness: 0.7 });
  const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 24), ductMat);
  duct.rotation.z = Math.PI / 2;
  duct.position.set(1.1, 1.9, 0);
  exhaustGroup.add(duct);
  root.add(exhaustGroup);
  map.set('exhaust-blower', exhaustGroup);
}

// 3. USP DISSOLUTION TESTER
function buildDissolutionApparatus(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Clear Water Bath Box
  const bathGroup = new THREE.Group();
  bathGroup.userData = { componentId: 'water-bath' };
  const bathGlass = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    transmission: 0.85,
    roughness: 0.1,
    transparent: true,
    opacity: 0.35,
  });
  const bathBox = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 1.1), bathGlass);
  bathBox.position.y = -0.4;
  bathGroup.add(bathBox);

  // Base Plate
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.8 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.15, 1.3), baseMat);
  base.position.y = -0.8;
  bathGroup.add(base);
  root.add(bathGroup);
  map.set('water-bath', bathGroup);

  // 6 Hemispherical Vessels
  const vesselsGroup = new THREE.Group();
  vesselsGroup.userData = { componentId: 'vessels' };
  const vesselMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    transmission: 0.9,
    roughness: 0.05,
    transparent: true,
    opacity: 0.5,
  });

  const positions = [
    [-0.6, 0.25],
    [0, 0.25],
    [0.6, 0.25],
    [-0.6, -0.25],
    [0, -0.25],
    [0.6, -0.25],
  ];

  positions.forEach(([vx, vz]) => {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 24, 1, true), vesselMat);
    cyl.position.set(vx, -0.3, vz);
    vesselsGroup.add(cyl);
    const hemi = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), vesselMat);
    hemi.position.set(vx, -0.6, vz);
    vesselsGroup.add(hemi);
  });
  root.add(vesselsGroup);
  map.set('vessels', vesselsGroup);

  // Motorized Drive Head & Shafts
  const shaftsGroup = new THREE.Group();
  shaftsGroup.userData = { componentId: 'stirring-shafts' };
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.1, metalness: 0.95 });
  const paddleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9 });

  positions.forEach(([vx, vz]) => {
    // Shaft
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 16), shaftMat);
    shaft.position.set(vx, 0.15, vz);
    shaftsGroup.add(shaft);
    // Paddle blade
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.01), paddleMat);
    paddle.position.set(vx, -0.52, vz);
    shaftsGroup.add(paddle);
  });
  root.add(shaftsGroup);
  map.set('stirring-shafts', shaftsGroup);

  // Upper Drive Head Box
  const headGroup = new THREE.Group();
  headGroup.userData = { componentId: 'drive-head' };
  const headMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3, metalness: 0.7 });
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 1.1), headMat);
  headBox.position.y = 0.65;
  headGroup.add(headBox);

  // Upright support pillars
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.15, metalness: 0.9 });
  const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 20), pillarMat);
  p1.position.set(-0.9, 0, -0.45);
  headGroup.add(p1);
  const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 20), pillarMat);
  p2.position.set(0.9, 0, -0.45);
  headGroup.add(p2);
  root.add(headGroup);
  map.set('drive-head', headGroup);

  // Digital HMI Screen
  const hmiGroup = new THREE.Group();
  hmiGroup.userData = { componentId: 'touchscreen-hmi' };
  const hmiMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.4 });
  const screenCase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.05), hmiMat);
  screenCase.position.set(0.6, 0.95, 0.4);
  screenCase.rotation.x = -0.3;
  hmiGroup.add(screenCase);
  const screenFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.44, 0.3),
    new THREE.MeshBasicMaterial({ color: 0x0284c7 })
  );
  screenFace.position.set(0.6, 0.95, 0.43);
  screenFace.rotation.x = -0.3;
  hmiGroup.add(screenFace);
  root.add(hmiGroup);
  map.set('touchscreen-hmi', hmiGroup);
}

// 4. HPLC SYSTEM
function buildHPLCSystem(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  const moduleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.7 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.8 });

  // 1. Solvent Tray (Top)
  const trayGroup = new THREE.Group();
  trayGroup.userData = { componentId: 'solvent-tray' };
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.15, 0.8), moduleMat);
  tray.position.y = 1.4;
  trayGroup.add(tray);
  // 4 Solvent bottles (Amber/Clear glass)
  const bottleMat = new THREE.MeshPhysicalMaterial({ color: 0xd97706, transmission: 0.8, transparent: true, opacity: 0.6 });
  [[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2]].forEach(([bx, bz]) => {
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.35, 20), bottleMat);
    bottle.position.set(bx, 1.65, bz);
    trayGroup.add(bottle);
  });
  root.add(trayGroup);
  map.set('solvent-tray', trayGroup);

  // 2. Quaternary Pump Module
  const pumpGroup = new THREE.Group();
  pumpGroup.userData = { componentId: 'quaternary-pump' };
  const pumpBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.8), moduleMat);
  pumpBox.position.y = 0.9;
  pumpGroup.add(pumpBox);
  const pumpFace = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.38, 0.04), trimMat);
  pumpFace.position.set(0, 0.9, 0.4);
  pumpGroup.add(pumpFace);
  root.add(pumpGroup);
  map.set('quaternary-pump', pumpGroup);

  // 3. Autosampler Module
  const autoGroup = new THREE.Group();
  autoGroup.userData = { componentId: 'autosampler' };
  const autoBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.8), moduleMat);
  autoBox.position.y = 0.35;
  autoGroup.add(autoBox);
  const autoDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.35, 0.05),
    new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transmission: 0.6, transparent: true, opacity: 0.4 })
  );
  autoDoor.position.set(0.18, 0.35, 0.41);
  autoGroup.add(autoDoor);
  root.add(autoGroup);
  map.set('autosampler', autoGroup);

  // 4. Column Compartment (Oven)
  const colGroup = new THREE.Group();
  colGroup.userData = { componentId: 'column-compartment' };
  const colBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.8), moduleMat);
  colBox.position.y = -0.2;
  colGroup.add(colBox);
  // Analytical Column Inside
  const colMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.95 });
  const colCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 20), colMat);
  colCyl.position.set(0.15, -0.2, 0.35);
  colGroup.add(colCyl);
  root.add(colGroup);
  map.set('column-compartment', colGroup);

  // 5. UV/DAD Detector Module
  const detGroup = new THREE.Group();
  detGroup.userData = { componentId: 'uv-detector' };
  const detBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.8), moduleMat);
  detBox.position.y = -0.75;
  detGroup.add(detBox);
  const flowCell = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.1), new THREE.MeshStandardMaterial({ color: 0x10b981 }));
  flowCell.position.set(-0.2, -0.75, 0.41);
  detGroup.add(flowCell);
  root.add(detGroup);
  map.set('uv-detector', detGroup);
}

// 5. UV-VIS SPECTROPHOTOMETER
function buildUVVisSpectrophotometer(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.4 });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 1.2), chassisMat);
  chassis.position.y = -0.2;
  root.add(chassis);

  // Light Source Module
  const lampGroup = new THREE.Group();
  lampGroup.userData = { componentId: 'light-sources' };
  const lampBox = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 0.45), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.7 }));
  lampBox.position.set(-0.55, 0.1, -0.25);
  lampGroup.add(lampBox);
  root.add(lampGroup);
  map.set('light-sources', lampGroup);

  // Monochromator
  const monoGroup = new THREE.Group();
  monoGroup.userData = { componentId: 'monochromator' };
  const monoBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.4), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.8 }));
  monoBox.position.set(0, 0.1, -0.25);
  monoGroup.add(monoBox);
  root.add(monoGroup);
  map.set('monochromator', monoGroup);

  // Sample Compartment
  const sampleGroup = new THREE.Group();
  sampleGroup.userData = { componentId: 'sample-compartment' };
  const sampleBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, 0.55), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 }));
  sampleBox.position.set(0.45, 0.12, 0.15);
  sampleGroup.add(sampleBox);
  // Dual quartz cuvettes
  const qMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transmission: 0.9, transparent: true, opacity: 0.6 });
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.08), qMat);
  c1.position.set(0.38, 0.2, 0.15);
  sampleGroup.add(c1);
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.08), qMat);
  c2.position.set(0.52, 0.2, 0.15);
  sampleGroup.add(c2);
  root.add(sampleGroup);
  map.set('sample-compartment', sampleGroup);
}

// 6. AUTOCLAVE
function buildAutoclave(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Pressure Vessel Cylinder
  const vesselGroup = new THREE.Group();
  vesselGroup.userData = { componentId: 'pressure-vessel' };
  const vMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.15, metalness: 0.9 });
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.8, 32), vMat);
  cylinder.rotation.x = Math.PI / 2;
  cylinder.position.set(0, 0.3, -0.2);
  vesselGroup.add(cylinder);
  root.add(vesselGroup);
  map.set('pressure-vessel', vesselGroup);

  // Heavy Front Door & Interlock Wheel
  const doorGroup = new THREE.Group();
  doorGroup.userData = { componentId: 'door-interlock' };
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.2, metalness: 0.85 });
  const doorDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.12, 32), doorMat);
  doorDisc.rotation.x = Math.PI / 2;
  doorDisc.position.set(0, 0.3, 0.72);
  doorGroup.add(doorDisc);

  // Radial Spokes Wheel
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.1, metalness: 0.95 });
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 16, 32), wheelMat);
  wheel.position.set(0, 0.3, 0.82);
  doorGroup.add(wheel);
  root.add(doorGroup);
  map.set('door-interlock', doorGroup);

  // Vacuum System / Pump
  const pumpGroup = new THREE.Group();
  pumpGroup.userData = { componentId: 'vacuum-system' };
  const pumpBox = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.8), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 }));
  pumpBox.position.set(-0.8, -0.6, 0);
  pumpGroup.add(pumpBox);
  root.add(pumpGroup);
  map.set('vacuum-system', pumpGroup);
}

// 7. ISOLATED ORGAN BATH
function buildIsolatedOrganBath(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Water Bath Tank
  const bathGroup = new THREE.Group();
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transmission: 0.8, transparent: true, opacity: 0.35 });
  const bath = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.7), glassMat);
  bath.position.y = -0.3;
  bathGroup.add(bath);
  root.add(bathGroup);

  // Double Jacketed Organ Tube
  const tubeGroup = new THREE.Group();
  tubeGroup.userData = { componentId: 'glass-organ-tube' };
  const innerMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transmission: 0.9, transparent: true, opacity: 0.45 });
  [-0.35, 0.35].forEach((tx) => {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 24), innerMat);
    tube.position.set(tx, -0.2, 0);
    tubeGroup.add(tube);
  });
  root.add(tubeGroup);
  map.set('glass-organ-tube', tubeGroup);

  // Aerator Cannula
  const aeratorGroup = new THREE.Group();
  aeratorGroup.userData = { componentId: 'aerator-frit' };
  const fritMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.8 });
  [-0.35, 0.35].forEach((tx) => {
    const frit = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.8, 16), fritMat);
    frit.position.set(tx, 0.2, 0);
    aeratorGroup.add(frit);
  });
  root.add(aeratorGroup);
  map.set('aerator-frit', aeratorGroup);

  // Force Transducers (Top)
  const transGroup = new THREE.Group();
  transGroup.userData = { componentId: 'force-transducer' };
  const tMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.2, metalness: 0.8 });
  [-0.35, 0.35].forEach((tx) => {
    const tBox = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.25), tMat);
    tBox.position.set(tx, 0.9, 0);
    transGroup.add(tBox);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.25, 0.02), tMat);
    lever.position.set(tx, 0.75, 0);
    transGroup.add(lever);
  });
  root.add(transGroup);
  map.set('force-transducer', transGroup);
}

// 8. SOXHLET EXTRACTOR
function buildSoxhletExtractor(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Retort Stand
  const standMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.8 });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.8, 20), standMat);
  rod.position.set(-0.4, 0.2, -0.2);
  root.add(rod);

  // Boiling Flask & Heating Mantle (Bottom)
  const flaskGroup = new THREE.Group();
  flaskGroup.userData = { componentId: 'boiling-flask' };
  const mantleMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6, metalness: 0.2 });
  const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.45, 24), mantleMat);
  mantle.position.y = -0.9;
  flaskGroup.add(mantle);
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transmission: 0.9, transparent: true, opacity: 0.5 });
  const flask = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 24), glassMat);
  flask.position.y = -0.75;
  flaskGroup.add(flask);
  root.add(flaskGroup);
  map.set('boiling-flask', flaskGroup);

  // Extractor Body & Siphon Tube (Center)
  const bodyGroup = new THREE.Group();
  bodyGroup.userData = { componentId: 'extractor-body' };
  const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.8, 24), glassMat);
  chamber.position.y = 0.0;
  bodyGroup.add(chamber);
  // Siphon capillary loop
  const siphon = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 12, 24, Math.PI), glassMat);
  siphon.rotation.z = Math.PI / 2;
  siphon.position.set(0.22, -0.05, 0);
  bodyGroup.add(siphon);
  root.add(bodyGroup);
  map.set('extractor-body', bodyGroup);

  // Reflux Condenser (Allihn Bulb Condenser, Top)
  const condGroup = new THREE.Group();
  condGroup.userData = { componentId: 'reflux-condenser' };
  const condOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.0, 24), glassMat);
  condOuter.position.y = 0.95;
  condGroup.add(condOuter);
  // Internal bulb series
  for (let b = 0; b < 4; b++) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), glassMat);
    bulb.position.set(0, 0.65 + b * 0.2, 0);
    condGroup.add(bulb);
  }
  root.add(condGroup);
  map.set('reflux-condenser', condGroup);
}

// 9. INDUSTRIAL MIXING TANK
function buildIndustrialMixingTank(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Stainless Shell Vessel
  const shellGroup = new THREE.Group();
  shellGroup.userData = { componentId: 'inner-vessel-shell' };
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.1, metalness: 0.95 });
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.6, 32), ssMat);
  cylinder.position.y = 0.1;
  shellGroup.add(cylinder);
  // Dished bottom head
  const bottomDished = new THREE.Mesh(new THREE.SphereGeometry(1.0, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), ssMat);
  bottomDished.position.y = -0.7;
  shellGroup.add(bottomDished);
  // 4 Tubular legs
  const legMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.8 });
  for (let l = 0; l < 4; l++) {
    const angle = (l / 4) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 16), legMat);
    leg.position.set(Math.cos(angle) * 0.95, -1.2, Math.sin(angle) * 0.95);
    shellGroup.add(leg);
  }
  root.add(shellGroup);
  map.set('inner-vessel-shell', shellGroup);

  // Dimple Jacket
  const jacketGroup = new THREE.Group();
  jacketGroup.userData = { componentId: 'dimple-jacket' };
  const jMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });
  const jacketCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.2, 32, 1, true), jMat);
  jacketCyl.position.y = 0.0;
  jacketGroup.add(jacketCyl);
  root.add(jacketGroup);
  map.set('dimple-jacket', jacketGroup);

  // Top Gear Motor & Agitator
  const motorGroup = new THREE.Group();
  motorGroup.userData = { componentId: 'agitator-motor' };
  const motorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.7 });
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 24), motorMat);
  motor.position.y = 1.35;
  motorGroup.add(motor);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 16), ssMat);
  shaft.position.y = 0.2;
  motorGroup.add(shaft);
  root.add(motorGroup);
  map.set('agitator-motor', motorGroup);

  // CIP Spray Ball
  const cipGroup = new THREE.Group();
  cipGroup.userData = { componentId: 'cip-spray-balls' };
  const ballMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.9 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 16), ballMat);
  ball.position.set(0.4, 0.75, 0.3);
  cipGroup.add(ball);
  root.add(cipGroup);
  map.set('cip-spray-balls', cipGroup);
}

// 10. BLISTER PACKAGING MACHINE
function buildBlisterPackagingMachine(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Machine Base Table
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.8 });
  const baseTable = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.7, 1.2), baseMat);
  baseTable.position.y = -0.9;
  root.add(baseTable);

  // 1. Film Unwind Station (Left)
  const unwindGroup = new THREE.Group();
  unwindGroup.userData = { componentId: 'film-unwind-station' };
  const reelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });
  const reelSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 32), reelMat);
  reelSpindle.rotation.z = Math.PI / 2;
  reelSpindle.position.set(-1.6, -0.1, 0);
  unwindGroup.add(reelSpindle);
  const dancerArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), reelMat);
  dancerArm.position.set(-1.3, 0.1, 0.15);
  unwindGroup.add(dancerArm);
  root.add(unwindGroup);
  map.set('film-unwind-station', unwindGroup);

  // 2. Pre-heating Plates
  const heatGroup = new THREE.Group();
  heatGroup.userData = { componentId: 'preheating-plates' };
  const heatMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.6 });
  const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.35), heatMat);
  topPlate.position.set(-0.9, -0.1, 0);
  heatGroup.add(topPlate);
  const bottomPlate = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.35), heatMat);
  bottomPlate.position.set(-0.9, -0.35, 0);
  heatGroup.add(bottomPlate);
  root.add(heatGroup);
  map.set('preheating-plates', heatGroup);

  // 3. Forming Die Station
  const formGroup = new THREE.Group();
  formGroup.userData = { componentId: 'forming-die-station' };
  const formMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.2, metalness: 0.9 });
  const formBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.4), formMat);
  formBox.position.set(-0.3, -0.1, 0);
  formGroup.add(formBox);
  root.add(formGroup);
  map.set('forming-die-station', formGroup);

  // 4. Vibratory Tablet Feeder
  const feedGroup = new THREE.Group();
  feedGroup.userData = { componentId: 'vibratory-tablet-feeder' };
  const feedMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.2, metalness: 0.9 });
  const hopperCone = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.15, 0.45, 24), feedMat);
  hopperCone.position.set(0.3, 0.5, 0);
  feedGroup.add(hopperCone);
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.3), feedMat);
  chute.position.set(0.3, 0.1, 0);
  feedGroup.add(chute);
  root.add(feedGroup);
  map.set('vibratory-tablet-feeder', feedGroup);

  // 5. Sealing Roller Station
  const sealGroup = new THREE.Group();
  sealGroup.userData = { componentId: 'sealing-roller-station' };
  const sealMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.75 });
  const topRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.35, 24), sealMat);
  topRoller.rotation.z = Math.PI / 2;
  topRoller.position.set(0.9, 0.05, 0);
  sealGroup.add(topRoller);
  const bottomRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.35, 24), sealMat);
  bottomRoller.rotation.z = Math.PI / 2;
  bottomRoller.position.set(0.9, -0.35, 0);
  sealGroup.add(bottomRoller);
  root.add(sealGroup);
  map.set('sealing-roller-station', sealGroup);

  // 6. Vision Inspection Camera
  const camGroup = new THREE.Group();
  camGroup.userData = { componentId: 'vision-inspection-camera' };
  const camMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.25, metalness: 0.6 });
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, 0.25), camMat);
  camBody.position.set(1.4, 0.35, 0);
  camGroup.add(camBody);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.15, 16), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.9 }));
  lens.position.set(1.4, 0.15, 0);
  camGroup.add(lens);
  root.add(camGroup);
  map.set('vision-inspection-camera', camGroup);

  // 7. Punching Die Cutter
  const punchGroup = new THREE.Group();
  punchGroup.userData = { componentId: 'punching-die-cutter' };
  const punchMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.2, metalness: 0.9 });
  const punchHead = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.35), punchMat);
  punchHead.position.set(1.85, -0.1, 0);
  punchGroup.add(punchHead);
  root.add(punchGroup);
  map.set('punching-die-cutter', punchGroup);
}

// 11. BIOSAFETY CABINET (CLASS II TYPE A2)
function buildBiosafetyCabinet(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Main Outer Enclosure
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.8 });
  const standMesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 1.0), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 }));
  standMesh.position.y = -1.1;
  root.add(standMesh);

  // Cabinet Shell
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.5 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 0.05), chassisMat);
  backWall.position.set(0, 0.2, -0.5);
  root.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.6, 1.0), chassisMat);
  leftWall.position.set(-0.9, 0.2, 0);
  root.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.6, 1.0), chassisMat);
  rightWall.position.set(0.9, 0.2, 0);
  root.add(rightWall);

  // 1. Work Surface Tray (316L Stainless Steel)
  const workGroup = new THREE.Group();
  workGroup.userData = { componentId: 'work-surface-tray' };
  const workMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.15, metalness: 0.95 });
  const workTray = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.8), workMat);
  workTray.position.set(0, -0.45, 0.05);
  workGroup.add(workTray);
  root.add(workGroup);
  map.set('work-surface-tray', workGroup);

  // 2. Front Air Intake Grille
  const grilleGroup = new THREE.Group();
  grilleGroup.userData = { componentId: 'front-intake-grille' };
  const grilleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.25, metalness: 0.85 });
  const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.15), grilleMat);
  grilleBar.position.set(0, -0.44, 0.45);
  grilleGroup.add(grilleBar);
  root.add(grilleGroup);
  map.set('front-intake-grille', grilleGroup);

  // 3. Sliding Sash Glass Window
  const sashGroup = new THREE.Group();
  sashGroup.userData = { componentId: 'sash-glass-window' };
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.05,
    metalness: 0.1,
    transparent: true,
    opacity: 0.35,
  });
  const glassPane = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.8, 0.03), glassMat);
  glassPane.position.set(0, 0.25, 0.48);
  sashGroup.add(glassPane);
  root.add(sashGroup);
  map.set('sash-glass-window', sashGroup);

  // 4. Supply HEPA Filter
  const supplyHepaGroup = new THREE.Group();
  supplyHepaGroup.userData = { componentId: 'supply-hepa-filter' };
  const hepaMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8, metalness: 0.1 });
  const supplyHepa = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.15, 0.85), hepaMat);
  supplyHepa.position.set(0, 0.68, 0);
  supplyHepaGroup.add(supplyHepa);
  root.add(supplyHepaGroup);
  map.set('supply-hepa-filter', supplyHepaGroup);

  // 5. ECM Motor Blower
  const ecmGroup = new THREE.Group();
  ecmGroup.userData = { componentId: 'ecm-plenum-blower' };
  const blowerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.7 });
  const blower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 24), blowerMat);
  blower.rotation.z = Math.PI / 2;
  blower.position.set(0, 1.0, -0.1);
  ecmGroup.add(blower);
  root.add(ecmGroup);
  map.set('ecm-plenum-blower', ecmGroup);

  // 6. Exhaust HEPA Filter (Top)
  const exhHepaGroup = new THREE.Group();
  exhHepaGroup.userData = { componentId: 'exhaust-hepa-filter' };
  const exhHepa = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.15, 0.6), hepaMat);
  exhHepa.position.set(0, 1.25, 0);
  exhHepaGroup.add(exhHepa);
  root.add(exhHepaGroup);
  map.set('exhaust-hepa-filter', exhHepaGroup);
}

// 12. FRANZ DIFFUSION CELL APPARATUS
function buildFranzDiffusionCell(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Heating Stirrer Base
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.8 });
  const baseBox = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.4, 1.1), baseMat);
  baseBox.position.y = -1.0;
  root.add(baseBox);

  // 1. Water Jacketed Receptor Chamber (Glass)
  const receptorGroup = new THREE.Group();
  receptorGroup.userData = { componentId: 'water-jacketed-cell' };
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    metalness: 0.15,
    transparent: true,
    opacity: 0.4,
  });
  // Outer Jacket
  const outerJacket = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.4, 0.9, 32), glassMat);
  outerJacket.position.y = -0.3;
  receptorGroup.add(outerJacket);
  // Inner core
  const innerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.8, 24), glassMat);
  innerCore.position.y = -0.3;
  receptorGroup.add(innerCore);
  root.add(receptorGroup);
  map.set('water-jacketed-cell', receptorGroup);

  // 2. Donor Chamber (Upper Glass)
  const donorGroup = new THREE.Group();
  donorGroup.userData = { componentId: 'donor-chamber' };
  const donorGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.5, 24, 1, true), glassMat);
  donorGlass.position.y = 0.45;
  donorGroup.add(donorGlass);
  const donorFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 32), glassMat);
  donorFlange.position.y = 0.18;
  donorGroup.add(donorFlange);
  root.add(donorGroup);
  map.set('donor-chamber', donorGroup);

  // 3. Membrane Clamping Flange / Clamp
  const clampGroup = new THREE.Group();
  clampGroup.userData = { componentId: 'membrane-clamping-flange' };
  const clampMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9 });
  const clampRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 16, 32), clampMat);
  clampRing.rotation.x = Math.PI / 2;
  clampRing.position.y = 0.16;
  clampGroup.add(clampRing);
  const thumbscrew = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.25, 16), clampMat);
  thumbscrew.position.set(0.55, 0.16, 0);
  thumbscrew.rotation.z = Math.PI / 2;
  clampGroup.add(thumbscrew);
  root.add(clampGroup);
  map.set('membrane-clamping-flange', clampGroup);

  // 4. PTFE Micro Magnetic Stirrer Bar
  const stirGroup = new THREE.Group();
  stirGroup.userData = { componentId: 'magnetic-stirrer-bar' };
  const stirMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.1 });
  const stirBar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 16), stirMat);
  stirBar.rotation.z = Math.PI / 2;
  stirBar.position.set(0, -0.65, 0);
  stirGroup.add(stirBar);
  root.add(stirGroup);
  map.set('magnetic-stirrer-bar', stirGroup);

  // 5. Sampling Port Arm
  const armGroup = new THREE.Group();
  armGroup.userData = { componentId: 'sampling-port-arm' };
  const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.65, 16), glassMat);
  armMesh.rotation.z = -Math.PI / 4;
  armMesh.position.set(0.4, -0.15, 0);
  armGroup.add(armMesh);
  root.add(armGroup);
  map.set('sampling-port-arm', armGroup);
}

// 13. SINGLE PUNCH TABLET PRESS
function buildSinglePunchPress(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Heavy cast base frame
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.8 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 0.7), frameMat);
  frame.position.set(0, -0.4, -0.1);
  root.add(frame);

  // 1. Die Table & Die Cavity
  const dieGroup = new THREE.Group();
  dieGroup.userData = { componentId: 'die-table' };
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.9 });
  const tablePlaten = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 32), tableMat);
  tablePlaten.position.set(0, 0.05, 0.1);
  dieGroup.add(tablePlaten);
  // Center die hole
  const holeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8, metalness: 0.2 });
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.13, 24), holeMat);
  hole.position.set(0, 0.05, 0.1);
  dieGroup.add(hole);
  root.add(dieGroup);
  map.set('die-table', dieGroup);

  // 2. Upper Punch & Spindle Ram
  const upperPunchGroup = new THREE.Group();
  upperPunchGroup.userData = { componentId: 'upper-punch-spindle' };
  const punchMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.15, metalness: 0.95 });
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 24), punchMat);
  spindle.position.set(0, 0.55, 0.1);
  upperPunchGroup.add(spindle);
  // Punch tip
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 24), punchMat);
  tip.position.set(0, 0.2, 0.1);
  upperPunchGroup.add(tip);
  root.add(upperPunchGroup);
  map.set('upper-punch-spindle', upperPunchGroup);

  // 3. Eccentric Camshaft & Flywheel
  const camGroup = new THREE.Group();
  camGroup.userData = { componentId: 'eccentric-camshaft' };
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.85 });
  const flywheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 32), wheelMat);
  flywheel.rotation.z = Math.PI / 2;
  flywheel.position.set(-0.45, 0.9, -0.1);
  camGroup.add(flywheel);
  // Cross shaft & eccentric crank
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 20), shaftMat);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(0, 0.9, -0.1);
  camGroup.add(shaft);
  const crank = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.25, 0.1), wheelMat);
  crank.position.set(0, 0.85, 0.0);
  camGroup.add(crank);
  root.add(camGroup);
  map.set('eccentric-camshaft', camGroup);

  // 4. Lower Punch & Ejection Mechanism
  const lowerPunchGroup = new THREE.Group();
  lowerPunchGroup.userData = { componentId: 'lower-punch-ejector' };
  const lowerPunchMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.95 });
  const lowerStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 20), lowerPunchMat);
  lowerStem.position.set(0, -0.25, 0.1);
  lowerPunchGroup.add(lowerStem);
  // Cam lever collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 20), frameMat);
  collar.position.set(0, -0.4, 0.1);
  lowerPunchGroup.add(collar);
  root.add(lowerPunchGroup);
  map.set('lower-punch-ejector', lowerPunchGroup);

  // 5. Oscillating Feed Shoe & Hopper
  const shoeGroup = new THREE.Group();
  shoeGroup.userData = { componentId: 'hopper-feed-shoe' };
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });
  const hopperCone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.35, 24), shoeMat);
  hopperCone.position.set(0.18, 0.35, 0.18);
  shoeGroup.add(hopperCone);
  const shoeArm = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.04, 0.14), shoeMat);
  shoeArm.position.set(0.1, 0.14, 0.14);
  shoeGroup.add(shoeArm);
  root.add(shoeGroup);
  map.set('hopper-feed-shoe', shoeGroup);
}

// 14. AUTOMATED PERFORATED COATING PAN
function buildTabletCoatingPan(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Main Stainless Cabinet Shell
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.85 });
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.4), cabinetMat);
  cabinet.position.set(0, -0.6, 0);
  root.add(cabinet);

  // 1. Perforated Drum (Tilted Rotating Pan)
  const drumGroup = new THREE.Group();
  drumGroup.userData = { componentId: 'perforated-drum' };
  const drumMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.9 });
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.85, 36, 1, false), drumMat);
  drum.rotation.x = Math.PI / 2.3;
  drum.position.set(0, 0.25, -0.05);
  drumGroup.add(drum);
  // Internal Helical Baffles
  const baffleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.8 });
  for (let b = 0; b < 3; b++) {
    const baffle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.6), baffleMat);
    baffle.rotation.z = (b * Math.PI * 2) / 3;
    baffle.rotation.x = Math.PI / 2.3;
    baffle.position.set(Math.cos((b * Math.PI * 2) / 3) * 0.45, 0.25 + Math.sin((b * Math.PI * 2) / 3) * 0.45, -0.05);
    drumGroup.add(baffle);
  }
  // Front Lip Opening
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 16, 32), drumMat);
  rim.rotation.x = Math.PI / 2.3;
  rim.position.set(0, 0.42, 0.36);
  drumGroup.add(rim);
  root.add(drumGroup);
  map.set('perforated-drum', drumGroup);

  // 2. Spray Gun Manifold
  const sprayGroup = new THREE.Group();
  sprayGroup.userData = { componentId: 'spray-gun-manifold' };
  const sprayMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.95 });
  const sprayBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 16), sprayMat);
  sprayBoom.position.set(0, 0.25, 0.35);
  sprayGroup.add(sprayBoom);
  // 3 Atomizing Spray Nozzles
  [-0.2, 0, 0.2].forEach((nx) => {
    const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 16), sprayMat);
    nozzle.rotation.x = -Math.PI / 3;
    nozzle.position.set(nx, 0.22, 0.25);
    sprayGroup.add(nozzle);
  });
  root.add(sprayGroup);
  map.set('spray-gun-manifold', sprayGroup);

  // 3. Conditioned Air Inlet Plenum
  const inletGroup = new THREE.Group();
  inletGroup.userData = { componentId: 'inlet-air-plenum' };
  const ductMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.7 });
  const inletDuct = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.7, 0.35), ductMat);
  inletDuct.position.set(0.65, 0.8, -0.2);
  inletGroup.add(inletDuct);
  root.add(inletGroup);
  map.set('inlet-air-plenum', inletGroup);

  // 4. Exhaust Air Duct Plenum
  const exhaustGroup = new THREE.Group();
  exhaustGroup.userData = { componentId: 'exhaust-duct-plenum' };
  const exMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.8 });
  const exhaustDuct = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.8, 24), exMat);
  exhaustDuct.rotation.z = Math.PI / 2;
  exhaustDuct.position.set(-0.75, 0.1, -0.4);
  exhaustGroup.add(exhaustDuct);
  root.add(exhaustGroup);
  map.set('exhaust-duct-plenum', exhaustGroup);

  // 5. Peristaltic Feed Pump
  const pumpGroup = new THREE.Group();
  pumpGroup.userData = { componentId: 'peristaltic-feed-pump' };
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.2, metalness: 0.8 });
  const pumpBody = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 24), pumpMat);
  pumpBody.rotation.x = Math.PI / 2;
  pumpBody.position.set(0.7, -0.2, 0.65);
  pumpGroup.add(pumpBody);
  const tubeMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.85, transparent: true, opacity: 0.6 });
  const pumpTube = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 12, 24), tubeMat);
  pumpTube.position.set(0.7, -0.2, 0.7);
  pumpGroup.add(pumpTube);
  root.add(pumpGroup);
  map.set('peristaltic-feed-pump', pumpGroup);
}

// 15. AUTOMATIC TABLET HARDNESS TESTER
function buildTabletHardnessTester(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Main Benchtop Console Base
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.8 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 1.0), baseMat);
  base.position.set(0, -0.5, 0);
  root.add(base);

  // Track Deck
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.35), deckMat);
  deck.position.set(0, -0.3, 0.1);
  root.add(deck);

  // 1. Stationary Anvil
  const anvilGroup = new THREE.Group();
  anvilGroup.userData = { componentId: 'stationary-anvil' };
  const anvilMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.1, metalness: 0.95 });
  const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.25), anvilMat);
  anvil.position.set(-0.35, -0.15, 0.1);
  anvilGroup.add(anvil);
  root.add(anvilGroup);
  map.set('stationary-anvil', anvilGroup);

  // 2. Load Cell & Moving Crushing Jaw
  const jawGroup = new THREE.Group();
  jawGroup.userData = { componentId: 'load-cell-crushing-jaw' };
  const jawMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.95 });
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.25), jawMat);
  jaw.position.set(0.15, -0.15, 0.1);
  jawGroup.add(jaw);
  // Sensor load cell housing block
  const sensorBlock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.2), baseMat);
  sensorBlock.position.set(0.28, -0.15, 0.1);
  jawGroup.add(sensorBlock);
  root.add(jawGroup);
  map.set('load-cell-crushing-jaw', jawGroup);

  // 3. Motorized Lead Screw Drive
  const screwGroup = new THREE.Group();
  screwGroup.userData = { componentId: 'motorized-lead-screw' };
  const screwMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.2, metalness: 0.9 });
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 16), screwMat);
  screw.rotation.z = Math.PI / 2;
  screw.position.set(0.45, -0.15, 0.1);
  screwGroup.add(screw);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 20), baseMat);
  motor.rotation.z = Math.PI / 2;
  motor.position.set(0.68, -0.15, 0.1);
  screwGroup.add(motor);
  root.add(screwGroup);
  map.set('motorized-lead-screw', screwGroup);

  // 4. Transparent Safety Shatter Shield
  const shieldGroup = new THREE.Group();
  shieldGroup.userData = { componentId: 'shatter-shield' };
  const shieldMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transmission: 0.9, transparent: true, opacity: 0.45, roughness: 0.05 });
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 0.4), shieldMat);
  shield.position.set(0.05, 0.05, 0.1);
  shieldGroup.add(shield);
  root.add(shieldGroup);
  map.set('shatter-shield', shieldGroup);
}

// 16. ROCHE DUAL-DRUM TABLET FRIABILITY TESTER
function buildFriabilityApparatus(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  // Main Console Base
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.8 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.8), baseMat);
  base.position.set(0, -0.4, 0);
  root.add(base);

  // 1. Roche Transparent Acrylic Drums (Dual Drums)
  const drumGroup = new THREE.Group();
  drumGroup.userData = { componentId: 'roche-acrylic-drum' };
  const acrylicMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transmission: 0.92, transparent: true, opacity: 0.45, roughness: 0.05 });
  const vaneMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transmission: 0.85, transparent: true, opacity: 0.55 });

  [-0.32, 0.32].forEach((dx) => {
    // Drum outer cylindrical shell
    const dMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 36, 1, false), acrylicMat);
    dMesh.rotation.z = Math.PI / 2;
    dMesh.position.set(dx, 0.2, 0.05);
    drumGroup.add(dMesh);

    // Internal curved scoop vane
    const vane = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 12, 24, Math.PI / 1.4), vaneMat);
    vane.rotation.y = Math.PI / 2;
    vane.position.set(dx, 0.2, 0.05);
    drumGroup.add(vane);
  });
  root.add(drumGroup);
  map.set('roche-acrylic-drum', drumGroup);

  // 2. Drive Shaft & Motor
  const shaftGroup = new THREE.Group();
  shaftGroup.userData = { componentId: 'drive-shaft-motor' };
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.15, metalness: 0.95 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 20), shaftMat);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(0, 0.2, 0.05);
  shaftGroup.add(shaft);
  root.add(shaftGroup);
  map.set('drive-shaft-motor', shaftGroup);

  // 3. Digital HMI Console
  const hmiGroup = new THREE.Group();
  hmiGroup.userData = { componentId: 'digital-hmi-console' };
  const hmiMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.5 });
  const hmiPanel = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 0.02), hmiMat);
  hmiPanel.rotation.x = -Math.PI / 6;
  hmiPanel.position.set(0, -0.25, 0.42);
  hmiGroup.add(hmiPanel);
  // LED 7-segment digital display readout
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.03), ledMat);
  led.rotation.x = -Math.PI / 6;
  led.position.set(0, -0.22, 0.43);
  hmiGroup.add(led);
  root.add(hmiGroup);
  map.set('digital-hmi-console', hmiGroup);
}

// 17. RAPID MIXER GRANULATOR (RMG)
function buildRapidMixerGranulator(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.78 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 1.3), frameMat);
  frame.position.y = -0.85;
  root.add(frame);

  // Bowl
  const bowlGroup = new THREE.Group();
  bowlGroup.userData = { componentId: 'rmg-bowl' };
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.16, metalness: 0.92, side: THREE.DoubleSide });
  const bowlCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.65, 0.9, 36, 1, true), bowlMat);
  bowlCyl.position.y = -0.1;
  bowlGroup.add(bowlCyl);
  const bowlBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.06, 36), bowlMat);
  bowlBottom.position.y = -0.55;
  bowlGroup.add(bowlBottom);
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.78, 0.78, 0.08, 36),
    new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45, roughness: 0.08 })
  );
  lid.position.y = 0.38;
  bowlGroup.add(lid);
  root.add(bowlGroup);
  map.set('rmg-bowl', bowlGroup);

  // Bottom Main Impeller
  const impGroup = new THREE.Group();
  impGroup.userData = { componentId: 'rmg-impeller' };
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.12, metalness: 0.95 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 24), ssMat);
  hub.position.y = -0.45;
  impGroup.add(hub);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.12), ssMat);
    blade.position.set(Math.cos(angle) * 0.28, -0.47, Math.sin(angle) * 0.28);
    blade.rotation.y = -angle;
    blade.rotation.x = 0.22;
    impGroup.add(blade);
  }
  root.add(impGroup);
  map.set('rmg-impeller', impGroup);

  // Side High-Shear Chopper
  const chopperGroup = new THREE.Group();
  chopperGroup.userData = { componentId: 'rmg-chopper' };
  const chopperShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 16), ssMat);
  chopperShaft.rotation.z = Math.PI / 2;
  chopperShaft.position.set(0.56, -0.22, 0);
  chopperGroup.add(chopperShaft);
  const chopperMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 20), frameMat);
  chopperMotor.rotation.z = Math.PI / 2;
  chopperMotor.position.set(0.92, -0.22, 0);
  chopperGroup.add(chopperMotor);
  for (let i = 0; i < 4; i++) {
    const cBlade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.04), new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.9, roughness: 0.15 }));
    cBlade.position.set(0.38, -0.22, 0);
    cBlade.rotation.x = (i / 4) * Math.PI;
    chopperGroup.add(cBlade);
  }
  root.add(chopperGroup);
  map.set('rmg-chopper', chopperGroup);

  // Binder Spray Port
  const binderGroup = new THREE.Group();
  binderGroup.userData = { componentId: 'rmg-binder-port' };
  const portPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.35, 18), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.6, roughness: 0.3 }));
  portPipe.position.set(-0.25, 0.56, 0);
  binderGroup.add(portPipe);
  const nozzleTip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 18), ssMat);
  nozzleTip.rotation.x = Math.PI;
  nozzleTip.position.set(-0.25, 0.34, 0);
  binderGroup.add(nozzleTip);
  root.add(binderGroup);
  map.set('rmg-binder-port', binderGroup);

  // Pneumatic Discharge Valve
  const valveGroup = new THREE.Group();
  valveGroup.userData = { componentId: 'rmg-discharge-valve' };
  const chute = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.35, 20), ssMat);
  chute.rotation.z = Math.PI / 2;
  chute.position.set(-0.78, -0.45, 0);
  valveGroup.add(chute);
  const actuator = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.18), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.5 }));
  actuator.position.set(-0.88, -0.25, 0);
  valveGroup.add(actuator);
  root.add(valveGroup);
  map.set('rmg-discharge-valve', valveGroup);
}

// 18. SPRAY DRYER
function buildSprayDryer(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.18, metalness: 0.9 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.42, roughness: 0.06 });

  // Main Drying Chamber
  const chamberGroup = new THREE.Group();
  chamberGroup.userData = { componentId: 'spray-chamber' };
  const upperCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.05, 32), glassMat);
  upperCyl.position.set(-0.35, 0.25, 0);
  chamberGroup.add(upperCyl);
  const lowerCone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.65, 32), glassMat);
  lowerCone.rotation.x = Math.PI;
  lowerCone.position.set(-0.35, -0.6, 0);
  chamberGroup.add(lowerCone);
  root.add(chamberGroup);
  map.set('spray-chamber', chamberGroup);

  // Atomizer Nozzle
  const nozzleGroup = new THREE.Group();
  nozzleGroup.userData = { componentId: 'spray-nozzle' };
  const nozzleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.38, 20), ssMat);
  nozzleBody.position.set(-0.35, 0.88, 0);
  nozzleGroup.add(nozzleBody);
  const sprayCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.36, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35, wireframe: true })
  );
  sprayCone.position.set(-0.35, 0.52, 0);
  nozzleGroup.add(sprayCone);
  root.add(nozzleGroup);
  map.set('spray-nozzle', nozzleGroup);

  // Electric Air Heater
  const heaterGroup = new THREE.Group();
  heaterGroup.userData = { componentId: 'spray-heater' };
  const heaterBox = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.55, 24), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, metalness: 0.65 }));
  heaterBox.rotation.z = Math.PI / 2;
  heaterBox.position.set(-0.95, 0.82, 0);
  heaterGroup.add(heaterBox);
  root.add(heaterGroup);
  map.set('spray-heater', heaterGroup);

  // Cyclone Separator
  const cycloneGroup = new THREE.Group();
  cycloneGroup.userData = { componentId: 'spray-cyclone' };
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 16), ssMat);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0.22, -0.75, 0);
  cycloneGroup.add(bridge);
  const cycCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.55, 28), glassMat);
  cycCyl.position.set(0.7, 0.15, 0);
  cycloneGroup.add(cycCyl);
  const cycCone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.55, 28), glassMat);
  cycCone.rotation.x = Math.PI;
  cycCone.position.set(0.7, -0.4, 0);
  cycloneGroup.add(cycCone);
  const collector = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.28, 24), glassMat);
  collector.position.set(0.7, -0.82, 0);
  cycloneGroup.add(collector);
  root.add(cycloneGroup);
  map.set('spray-cyclone', cycloneGroup);
}

// 19. USP <701> DISINTEGRATION APPARATUS
function buildDisintegrationApparatus(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 });
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.92 });
  const bathMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.38, roughness: 0.08 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 0.9), baseMat);
  base.position.y = -0.7;
  root.add(base);

  // Water Bath & 1000 mL Beaker
  const bathGroup = new THREE.Group();
  bathGroup.userData = { componentId: 'disint-bath' };
  const waterTank = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.65, 0.75), bathMat);
  waterTank.position.set(0, -0.2, 0);
  bathGroup.add(waterTank);
  [-0.28, 0.28].forEach((bx) => {
    const beaker = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.55, 28), bathMat);
    beaker.position.set(bx, -0.15, 0);
    bathGroup.add(beaker);
  });
  root.add(bathGroup);
  map.set('disint-bath', bathGroup);

  // Basket-Rack Assembly (6 Tubes)
  const basketGroup = new THREE.Group();
  basketGroup.userData = { componentId: 'disint-basket' };
  [-0.28, 0.28].forEach((bx) => {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 24), ssMat);
    plate.position.set(bx, 0.1, 0);
    basketGroup.add(plate);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 16), bathMat);
      tube.position.set(bx + Math.cos(a) * 0.1, -0.05, Math.sin(a) * 0.1);
      basketGroup.add(tube);
    }
  });
  root.add(basketGroup);
  map.set('disint-basket', basketGroup);

  // Reciprocating Arm & Motor Drive
  const driveGroup = new THREE.Group();
  driveGroup.userData = { componentId: 'disint-drive' };
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.35, 20), ssMat);
  column.position.set(0, -0.02, -0.25);
  driveGroup.add(column);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.16), ssMat);
  arm.position.set(0, 0.55, -0.08);
  driveGroup.add(arm);
  root.add(driveGroup);
  map.set('disint-drive', driveGroup);
}

// 20. HIGH-PRESSURE HOMOGENIZER
function buildHighPressureHomogenizer(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.78 });
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.12, metalness: 0.95 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.25, metalness: 0.8 });

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 0.9), bodyMat);
  cabinet.position.y = -0.5;
  root.add(cabinet);

  // Triplex Plunger Pump Block
  const pumpGroup = new THREE.Group();
  pumpGroup.userData = { componentId: 'homo-pump' };
  const pumpBlock = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), ssMat);
  pumpBlock.position.set(-0.35, 0.15, 0);
  pumpGroup.add(pumpBlock);
  [-0.14, 0, 0.14].forEach((pz) => {
    const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.35, 18), accentMat);
    plunger.rotation.z = Math.PI / 2;
    plunger.position.set(-0.68, 0.15, pz);
    pumpGroup.add(plunger);
  });
  root.add(pumpGroup);
  map.set('homo-pump', pumpGroup);

  // Homogenizing Valve Assembly
  const valveGroup = new THREE.Group();
  valveGroup.userData = { componentId: 'homo-valve' };
  const valveBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.45, 24), ssMat);
  valveBody.position.set(0.15, 0.25, 0);
  valveGroup.add(valveBody);
  const handwheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 12, 28), accentMat);
  handwheel.rotation.x = Math.PI / 2;
  handwheel.position.set(0.15, 0.55, 0);
  valveGroup.add(handwheel);
  root.add(valveGroup);
  map.set('homo-valve', valveGroup);

  // Outlet Heat Exchanger Cooler
  const coolerGroup = new THREE.Group();
  coolerGroup.userData = { componentId: 'homo-cooler' };
  const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.65, 24), new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.7, roughness: 0.25 }));
  coil.rotation.z = Math.PI / 2;
  coil.position.set(0.55, 0.05, 0);
  coolerGroup.add(coil);
  root.add(coolerGroup);
  map.set('homo-cooler', coolerGroup);
}

// 21. LAB BIOREACTOR / FERMENTER
function buildBioreactorFermenter(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.94 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.42, roughness: 0.05 });

  // Jacketed Vessel
  const vesselGroup = new THREE.Group();
  vesselGroup.userData = { componentId: 'bio-vessel' };
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.25, 36), glassMat);
  vesselGroup.add(cylinder);
  const topPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.09, 36), ssMat);
  topPlate.position.y = 0.65;
  vesselGroup.add(topPlate);
  const bottomPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.09, 36), ssMat);
  bottomPlate.position.y = -0.65;
  vesselGroup.add(bottomPlate);
  root.add(vesselGroup);
  map.set('bio-vessel', vesselGroup);

  // Agitator Shaft & Rushton Turbines
  const impGroup = new THREE.Group();
  impGroup.userData = { componentId: 'bio-impeller' };
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.35, 16), ssMat);
  shaft.position.y = 0.15;
  impGroup.add(shaft);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.32, 24), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 }));
  motor.position.y = 0.88;
  impGroup.add(motor);
  [-0.28, 0.12].forEach((iy) => {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24), ssMat);
    disc.position.y = iy;
    impGroup.add(disc);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.02), ssMat);
      paddle.position.set(Math.cos(a) * 0.21, iy, Math.sin(a) * 0.21);
      paddle.rotation.y = -a;
      impGroup.add(paddle);
    }
  });
  root.add(impGroup);
  map.set('bio-impeller', impGroup);

  // Ring Sparger
  const spargerGroup = new THREE.Group();
  spargerGroup.userData = { componentId: 'bio-sparger' };
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 12, 28), ssMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.48;
  spargerGroup.add(ring);
  root.add(spargerGroup);
  map.set('bio-sparger', spargerGroup);

  // Headplate Sensors (pH / DO / Temp)
  const probeGroup = new THREE.Group();
  probeGroup.userData = { componentId: 'bio-probes' };
  const probeColors = [0x10b981, 0x38bdf8, 0xf59e0b];
  [-0.28, 0.28, 0.18].forEach((px, idx) => {
    const pz = idx === 2 ? 0.25 : -0.1;
    const probe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.95, 14),
      new THREE.MeshStandardMaterial({ color: probeColors[idx], metalness: 0.7, roughness: 0.25 })
    );
    probe.position.set(px, 0.35, pz);
    probeGroup.add(probe);
  });
  root.add(probeGroup);
  map.set('bio-probes', probeGroup);
}

// 22. SHELL & TUBE SANITARY HEAT EXCHANGER (DTS)
function buildShellTubeHeatExchanger(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.94 });
  const shellMat = new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.45, roughness: 0.2, metalness: 0.8 });

  // Shell
  const shellGroup = new THREE.Group();
  shellGroup.userData = { componentId: 'hx-shell' };
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.85, 36, 1, true), shellMat);
  shell.rotation.z = Math.PI / 2;
  shellGroup.add(shell);
  root.add(shellGroup);
  map.set('hx-shell', shellGroup);

  // Seamless Tube Bundle
  const tubesGroup = new THREE.Group();
  tubesGroup.userData = { componentId: 'hx-tubes' };
  const offsets = [
    [0, 0], [0.16, 0], [-0.16, 0], [0, 0.16], [0, -0.16], [0.12, 0.12], [-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12],
  ];
  offsets.forEach(([oy, oz]) => {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.95, 16), ssMat);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(0, oy, oz);
    tubesGroup.add(tube);
  });
  root.add(tubesGroup);
  map.set('hx-tubes', tubesGroup);

  // Double Tube Sheet Heads
  const dtsGroup = new THREE.Group();
  dtsGroup.userData = { componentId: 'hx-dts' };
  [-0.95, -0.82, 0.82, 0.95].forEach((dx) => {
    const sheet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 0.05, 32),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.25, metalness: 0.85 })
    );
    sheet.rotation.z = Math.PI / 2;
    sheet.position.x = dx;
    dtsGroup.add(sheet);
  });
  root.add(dtsGroup);
  map.set('hx-dts', dtsGroup);
}

// 23. ROTARY EVAPORATOR
function buildRotaryEvaporator(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.42, roughness: 0.06 });
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.18, metalness: 0.9 });

  const stand = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.2, 0.8), baseMat);
  stand.position.y = -0.8;
  root.add(stand);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 18), ssMat);
  pole.position.set(0, -0.05, -0.2);
  root.add(pole);

  // Evaporation Flask + Water Bath
  const flaskGroup = new THREE.Group();
  flaskGroup.userData = { componentId: 'rota-flask' };
  const bath = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.32, 28), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.5, roughness: 0.3 }));
  bath.position.set(-0.45, -0.56, 0);
  flaskGroup.add(bath);
  const flask = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 24), glassMat);
  flask.position.set(-0.45, -0.24, 0);
  flaskGroup.add(flask);
  const vaporTube = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.65, 16), glassMat);
  vaporTube.rotation.z = -Math.PI / 4;
  vaporTube.position.set(-0.2, 0.02, 0);
  flaskGroup.add(vaporTube);
  root.add(flaskGroup);
  map.set('rota-flask', flaskGroup);

  // Diagonal Condenser & Receiving Flask
  const condGroup = new THREE.Group();
  condGroup.userData = { componentId: 'rota-condenser' };
  const condenser = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.85, 24), glassMat);
  condenser.rotation.z = -Math.PI / 6;
  condenser.position.set(0.32, 0.42, 0);
  condGroup.add(condenser);
  const receiver = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 24), glassMat);
  receiver.position.set(0.55, -0.25, 0);
  condGroup.add(receiver);
  root.add(condGroup);
  map.set('rota-condenser', condGroup);
}

// 24. CAPSULE FILLING MACHINE (TAMPING PIN)
function buildCapsuleFillingMachine(root: THREE.Group, map: Map<string, THREE.Object3D>) {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.78 });
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.94 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 1.1), frameMat);
  frame.position.y = -0.6;
  root.add(frame);

  // Rectifier & Separation Turret
  const rectGroup = new THREE.Group();
  rectGroup.userData = { componentId: 'cap-rectifier' };
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.1, 0.45, 24), ssMat);
  hopper.position.set(-0.55, 0.45, 0);
  rectGroup.add(hopper);
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.22, 28), ssMat);
  turret.position.set(-0.45, 0.05, 0);
  rectGroup.add(turret);
  root.add(rectGroup);
  map.set('cap-rectifier', rectGroup);

  // Dosing Disc & Tamping Pins
  const doseGroup = new THREE.Group();
  doseGroup.userData = { componentId: 'cap-dosing-disc' };
  const dosingDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 28), new THREE.MeshStandardMaterial({ color: 0x06b6d4, metalness: 0.85, roughness: 0.2 }));
  dosingDisc.position.set(0.15, 0.02, 0);
  doseGroup.add(dosingDisc);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.38, 12), ssMat);
    pin.position.set(0.15 + Math.cos(a) * 0.2, 0.36, Math.sin(a) * 0.2);
    doseGroup.add(pin);
  }
  root.add(doseGroup);
  map.set('cap-dosing-disc', doseGroup);

  // Closing Station
  const closeGroup = new THREE.Group();
  closeGroup.userData = { componentId: 'cap-closing-station' };
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.26), new THREE.MeshStandardMaterial({ color: 0x10b981, metalness: 0.6, roughness: 0.3 }));
  head.position.set(0.65, 0.22, 0);
  closeGroup.add(head);
  root.add(closeGroup);
  map.set('cap-closing-station', closeGroup);
}

// Fallback Generic Laboratory Apparatus
function buildGenericPharmaceuticalApparatus(
  root: THREE.Group,
  map: Map<string, THREE.Object3D>,
  equipment: EquipmentItem3D
) {
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3, metalness: 0.8 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.6, 1.0), baseMat);
  base.position.y = -0.5;
  root.add(base);

  const mainMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.85 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.0, 24), mainMat);
  body.position.y = 0.3;
  root.add(body);

  equipment.components.forEach((comp, idx) => {
    const compGroup = new THREE.Group();
    compGroup.userData = { componentId: comp.id };
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.2, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.7 })
    );
    m.position.set((idx - 1) * 0.4, 0.3, 0.4);
    compGroup.add(m);
    root.add(compGroup);
    map.set(comp.id, compGroup);
  });
}
