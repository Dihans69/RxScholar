import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import {
  EquipmentItem3D,
  VisualizationMode,
  EquipmentComponent3D,
  ProcessFlowStep,
  MaterialCategory,
} from '../../types/equipment3d';
import { buildProcedural3DModel } from './proceduralModels';
import {
  RotateCcw,
  Maximize2,
  Minimize2,
  Camera,
  Layers,
  Flame,
  Wind,
  Wrench,
  Eye,
  EyeOff,
  Info,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  CheckCircle,
  AlertTriangle,
  Play,
  Pause,
  Square,
  RotateCw,
  Crosshair,
  ShieldAlert,
  Sparkles,
  ShieldCheck,
  Link,
  Activity,
  ArrowRight,
  X,
  Box,
  RefreshCw,
  Sliders,
} from 'lucide-react';

export const resolveMaterialCategory = (comp?: EquipmentComponent3D | null): MaterialCategory => {
  if (!comp) return 'metal';
  if (comp.materialType) return comp.materialType;
  const mat = (comp.material || '').toLowerCase();
  if (mat.includes('glass') || mat.includes('borosilicate') || mat.includes('quartz') || mat.includes('silica')) {
    return 'glass';
  }
  if (
    mat.includes('ptfe') ||
    mat.includes('teflon') ||
    mat.includes('peek') ||
    mat.includes('polymer') ||
    mat.includes('polycarbonate') ||
    mat.includes('plastic') ||
    mat.includes('delrin') ||
    mat.includes('pom') ||
    mat.includes('polypropylene') ||
    mat.includes('pvdf') ||
    mat.includes('acrylic')
  ) {
    return 'polymer';
  }
  if (
    mat.includes('silicone') ||
    mat.includes('rubber') ||
    mat.includes('epdm') ||
    mat.includes('viton') ||
    mat.includes('fkm') ||
    mat.includes('elastomer') ||
    mat.includes('gasket') ||
    mat.includes('seal') ||
    mat.includes('o-ring')
  ) {
    return 'elastomer';
  }
  if (
    mat.includes('ceramic') ||
    mat.includes('alumina') ||
    mat.includes('zirconia') ||
    mat.includes('porcelain') ||
    mat.includes('silicon carbide')
  ) {
    return 'ceramic';
  }
  if (
    mat.includes('electronic') ||
    mat.includes('sensor') ||
    mat.includes('laser') ||
    mat.includes('pcb') ||
    mat.includes('optic') ||
    mat.includes('detector') ||
    mat.includes('hmi') ||
    mat.includes('motor') ||
    mat.includes('encoder') ||
    mat.includes('display') ||
    mat.includes('screen') ||
    mat.includes('controller')
  ) {
    return 'electronic';
  }
  if (mat.includes('composite') || mat.includes('carbon fiber') || mat.includes('fiberglass')) {
    return 'composite';
  }
  return 'metal';
};

export interface Equipment3DViewerProps {
  equipment: EquipmentItem3D;
  activeMode: VisualizationMode;
  onModeChange: (mode: VisualizationMode) => void;
  selectedComponentId: string | null;
  onSelectComponent: (component: EquipmentComponent3D | null) => void;
  onOpenQuizModal?: () => void;
  onOpenMaterialDatabase?: (matId?: string) => void;
  themeMode?: 'dark' | 'light';
  hiddenComponentIds?: string[];
  onToggleHideComponent?: (componentId: string) => void;
  onRestoreHiddenComponents?: () => void;
  multiSelectedIds?: string[];
  onMultiSelectToggle?: (componentId: string) => void;
  hideLabelsForIdentification?: boolean;
  onAssemblyComplete?: (equipmentId: string) => void;
  onModelLoadError?: (detail: string) => void;
  compact?: boolean;
}

type CameraPresetKind = 'isometric' | 'front' | 'rear' | 'top' | 'bottom' | 'side';

function detectExternalFormat(url: string, explicit?: string): string {
  if (explicit && explicit !== 'procedural') return explicit.toLowerCase();
  const clean = url.split('?')[0].toLowerCase();
  const ext = clean.split('.').pop() || '';
  return ext;
}

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        for (const val of Object.values(m)) {
          if (val instanceof THREE.Texture) val.dispose();
        }
        m.dispose();
      });
    }
  });
}

export const Equipment3DViewer: React.FC<Equipment3DViewerProps> = ({
  equipment,
  activeMode,
  onModeChange,
  selectedComponentId,
  onSelectComponent,
  onOpenMaterialDatabase,
  themeMode = 'dark',
  hiddenComponentIds: externalHiddenIds,
  onToggleHideComponent,
  onRestoreHiddenComponents,
  multiSelectedIds = [],
  onMultiSelectToggle,
  hideLabelsForIdentification = false,
  onAssemblyComplete,
  onModelLoadError,
  compact = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const perspCameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orthoCameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const activeCameraRef = useRef<THREE.PerspectiveCamera | THREE.OrthographicCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const componentMeshesRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const particleSystemRef = useRef<THREE.Points | null>(null);
  const clipPlaneRef = useRef<THREE.Plane>(new THREE.Plane(new THREE.Vector3(-1, 0, 0), 2.5));
  const animationFrameIdRef = useRef<number | null>(null);

  const pointerDownPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Local states
  const [hoveredComponent, setHoveredComponent] = useState<EquipmentComponent3D | null>(null);
  const [hoverScreenPos, setHoverScreenPos] = useState<{ x: number; y: number } | null>(null);
  const [isMobileDevice, setIsMobileDevice] = useState(false);

  const [internalHiddenIds, setInternalHiddenIds] = useState<string[]>([]);
  const hiddenComponentIds = externalHiddenIds ?? internalHiddenIds;

  const [isIsolated, setIsIsolated] = useState<boolean>(false);
  const [cameraProjection, setCameraProjection] = useState<'perspective' | 'orthographic'>('perspective');
  const [materialFilter, setMaterialFilter] = useState<MaterialCategory | 'all' | 'pharma-contact'>('all');

  const [explodedRatio, setExplodedRatio] = useState<number>(activeMode === 'exploded' ? 0.65 : 0);
  const [xrayOpacity, setXrayOpacity] = useState<number>(0.26);
  const [cutawayAxis, setCutawayAxis] = useState<'x' | 'y' | 'z'>('x');
  const [cutawayOffset, setCutawayOffset] = useState<number>(0.15);

  const [isPlayingPrinciple, setIsPlayingPrinciple] = useState<boolean>(true);
  const [simSpeed, setSimSpeed] = useState<number>(1);
  const [currentPrincipleStage, setCurrentPrincipleStage] = useState<number>(0);
  const [isAutoRotating, setIsAutoRotating] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [wireframeEnabled, setWireframeEnabled] = useState<boolean>(false);
  const [showFloatingLabels, setShowFloatingLabels] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(compact);

  // External model loading state
  const [modelLoading, setModelLoading] = useState<boolean>(false);
  const [modelLoadError, setModelLoadError] = useState<string | null>(null);
  const [activeModelSource, setActiveModelSource] = useState<'procedural' | 'external'>('procedural');
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  // Projected 3D label coordinates
  const [projectedLabels, setProjectedLabels] = useState<
    { id: string; name: string; x: number; y: number; visible: boolean }[]
  >([]);

  // Process flow & training steps
  const [processStepIndex, setProcessStepIndex] = useState<number>(0);
  const [isPlayingProcess, setIsPlayingProcess] = useState<boolean>(true);
  const [trainingStepIndex, setTrainingStepIndex] = useState<number>(0);
  const [disassembledPartIds, setDisassembledPartIds] = useState<string[]>([]);
  const [assemblyCompletedPartIds, setAssemblyCompletedPartIds] = useState<string[]>([]);

  // Reset transient mode states when equipment changes
  useEffect(() => {
    setTrainingStepIndex(0);
    setDisassembledPartIds([]);
    setAssemblyCompletedPartIds([]);
    setProcessStepIndex(0);
    setCurrentPrincipleStage(0);
    setIsIsolated(false);
    setInternalHiddenIds([]);
    setModelLoadError(null);
  }, [equipment.id]);

  // Keep explodedRatio sensible when entering exploded mode
  useEffect(() => {
    if (activeMode === 'exploded' && explodedRatio === 0) {
      setExplodedRatio(0.65);
    } else if (activeMode !== 'exploded' && activeMode !== 'disassembly' && activeMode !== 'assembly') {
      setExplodedRatio(0);
    }
  }, [activeMode]);

  // Live state ref consumed by animation loop without recreating WebGLRenderer
  const liveStateRef = useRef({
    activeMode,
    isAutoRotating,
    isPlayingPrinciple,
    simSpeed,
    explodedRatio,
    disassembledPartIds,
    assemblyCompletedPartIds,
    hiddenComponentIds,
    showFloatingLabels,
    hideLabelsForIdentification,
    equipment,
    themeMode,
  });

  useEffect(() => {
    liveStateRef.current = {
      activeMode,
      isAutoRotating,
      isPlayingPrinciple,
      simSpeed,
      explodedRatio,
      disassembledPartIds,
      assemblyCompletedPartIds,
      hiddenComponentIds,
      showFloatingLabels,
      hideLabelsForIdentification,
      equipment,
      themeMode,
    };
  }, [
    activeMode,
    isAutoRotating,
    isPlayingPrinciple,
    simSpeed,
    explodedRatio,
    disassembledPartIds,
    assemblyCompletedPartIds,
    hiddenComponentIds,
    showFloatingLabels,
    hideLabelsForIdentification,
    equipment,
    themeMode,
  ]);

  useEffect(() => {
    const checkMobile = () => setIsMobileDevice(window.innerWidth < 768 || 'ontouchstart' in window);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const processFlowSteps: ProcessFlowStep[] = useMemo(() => {
    if (equipment.processFlow?.steps?.length) return equipment.processFlow.steps;
    return (equipment.workingPrincipleStages || []).map((stage, idx) => ({
      stepIndex: idx + 1,
      title: stage.title,
      description: stage.mechanism,
      componentId: equipment.components[idx % Math.max(1, equipment.components.length)]?.id || 'chamber',
      materialStateTransformation: stage.scientificPrinciple || 'Mechanical / physicochemical processing stage',
      criticalParameters: 'Verified pharmaceutical operating boundary',
    }));
  }, [equipment]);

  const setCameraPreset = useCallback(
    (preset: CameraPresetKind) => {
      const cam = activeCameraRef.current;
      const controls = controlsRef.current;
      if (!cam || !controls) return;
      const defPos = equipment.defaultCameraPosition;
      const dist = defPos ? Math.hypot(defPos[0], defPos[1], defPos[2]) : 5.4;

      let pos = new THREE.Vector3(3.4, 2.5, 3.6);
      if (preset === 'isometric') {
        pos = defPos ? new THREE.Vector3(defPos[0], defPos[1], defPos[2]) : new THREE.Vector3(3.4, 2.5, 3.6);
      } else if (preset === 'front') {
        pos = new THREE.Vector3(0, 0.3, dist);
      } else if (preset === 'rear') {
        pos = new THREE.Vector3(0, 0.3, -dist);
      } else if (preset === 'top') {
        pos = new THREE.Vector3(0, dist, 0.05);
      } else if (preset === 'bottom') {
        pos = new THREE.Vector3(0, -dist, 0.05);
      } else if (preset === 'side') {
        pos = new THREE.Vector3(dist, 0.4, 0);
      }
      cam.position.copy(pos);
      controls.target.set(0, 0, 0);
      controls.update();
    },
    [equipment.defaultCameraPosition]
  );

  // Switch Perspective <-> Orthographic smoothly
  const handleToggleProjection = useCallback(() => {
    const persp = perspCameraRef.current;
    const ortho = orthoCameraRef.current;
    const controls = controlsRef.current;
    if (!persp || !ortho || !controls) return;

    setCameraProjection((prev) => {
      const next = prev === 'perspective' ? 'orthographic' : 'perspective';
      const oldCam = activeCameraRef.current;
      const newCam = next === 'orthographic' ? ortho : persp;
      if (oldCam) {
        newCam.position.copy(oldCam.position);
      }
      activeCameraRef.current = newCam;
      controls.object = newCam;
      controls.update();
      return next;
    });
  }, []);

  // Single-mount Three.js scene + external/procedural model load
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let isDisposed = false;
    const width = Math.max(container.clientWidth || 800, 280);
    const height = Math.max(container.clientHeight || 560, 280);

    // Check hardware/software GL capabilities safely
    const testCtx = canvas.getContext('webgl2') || canvas.getContext('webgl');
    let isSoftwareGl = false;
    if (testCtx) {
      const dbg = testCtx.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const rendererStr = String(testCtx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);
      }
    }

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isSoftwareGl,
      preserveDrawingBuffer: true,
      powerPreference: isSoftwareGl ? 'default' : 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(themeMode === 'light' ? 0xeef2f7 : 0x09111f);
    sceneRef.current = scene;

    // PMREM metallic environment reflections (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    // Perspective + Orthographic Cameras
    const perspCam = new THREE.PerspectiveCamera(44, width / height, 0.1, 120);
    const aspect = width / height;
    const frustum = 3.6;
    const orthoCam = new THREE.OrthographicCamera(
      (-frustum * aspect) / 2,
      (frustum * aspect) / 2,
      frustum / 2,
      -frustum / 2,
      0.1,
      120
    );

    const defCam = equipment.defaultCameraPosition || [3.4, 2.4, 3.6];
    perspCam.position.set(defCam[0], defCam[1], defCam[2]);
    orthoCam.position.set(defCam[0], defCam[1], defCam[2]);

    perspCameraRef.current = perspCam;
    orthoCameraRef.current = orthoCam;
    activeCameraRef.current = cameraProjection === 'orthographic' ? orthoCam : perspCam;

    const controls = new OrbitControls(activeCameraRef.current, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.8;
    controls.maxDistance = 16;
    controls.target.set(0, 0, 0);
    controls.update();
    controlsRef.current = controls;

    // Studio Scientific Lighting Rig
    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
    keyLight.position.set(5, 8, 5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    // Pedestal & grid
    const grid = new THREE.GridHelper(
      12,
      24,
      themeMode === 'light' ? 0x94a3b8 : 0x1e293b,
      themeMode === 'light' ? 0xcbd5e1 : 0x0f172a
    );
    grid.position.y = -1.65;
    scene.add(grid);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(3.0, 3.2, 0.08, 48),
      new THREE.MeshStandardMaterial({
        color: themeMode === 'light' ? 0xdbe2ea : 0x0f172a,
        roughness: 0.75,
        metalness: 0.2,
      })
    );
    pedestal.position.y = -1.7;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    // Flow particles
    const particleCount = 180;
    const particleGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 1.4;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 2.0;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
      velocities[i * 3] = (Math.random() - 0.5) * 0.015;
      velocities[i * 3 + 1] = 0.018 + Math.random() * 0.032;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.015;
    }
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleSystem = new THREE.Points(
      particleGeometry,
      new THREE.PointsMaterial({
        color: 0x38bdf8,
        size: 0.055,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
      })
    );
    particleSystem.visible = false;
    scene.add(particleSystem);
    particleSystemRef.current = particleSystem;

    // Helper: attach procedural or external model cleanly
    const attachModelGroup = (rootGroup: THREE.Group, meshesMap: Map<string, THREE.Object3D>, sourceKind: 'procedural' | 'external') => {
      if (isDisposed) {
        disposeObject3D(rootGroup);
        return;
      }
      if (modelGroupRef.current) {
        scene.remove(modelGroupRef.current);
        disposeObject3D(modelGroupRef.current);
      }
      rootGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = !isSoftwareGl;
          obj.receiveShadow = !isSoftwareGl;
        }
      });
      modelGroupRef.current = rootGroup;
      componentMeshesRef.current = meshesMap;
      setActiveModelSource(sourceKind);
      scene.add(rootGroup);
    };

    // Load External Asset OR Build Procedural Model
    const customUrl = equipment.customModelUrl?.trim();
    if (customUrl) {
      setModelLoading(true);
      setModelLoadError(null);
      const fmt = detectExternalFormat(customUrl, equipment.modelFormat);

      const bindExternalNodes = (obj: THREE.Object3D): { root: THREE.Group; map: Map<string, THREE.Object3D> } => {
        const wrapper = new THREE.Group();
        const box = new THREE.Box3().setFromObject(obj);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scaleFactor = (2.3 / maxDim) * (equipment.modelScale || 1);
        obj.position.sub(center);
        obj.scale.multiplyScalar(scaleFactor);
        if (equipment.modelRotation) {
          obj.rotation.set(
            THREE.MathUtils.degToRad(equipment.modelRotation[0] || 0),
            THREE.MathUtils.degToRad(equipment.modelRotation[1] || 0),
            THREE.MathUtils.degToRad(equipment.modelRotation[2] || 0)
          );
        }
        wrapper.add(obj);

        const map = new Map<string, THREE.Object3D>();
        const namedChildren: THREE.Object3D[] = [];
        obj.traverse((child) => {
          if (child.name || child instanceof THREE.Mesh) {
            namedChildren.push(child);
          }
        });

        equipment.components.forEach((comp, idx) => {
          const targetName = (comp.nodeName || comp.id).toLowerCase();
          let matched = namedChildren.find(
            (n) =>
              n.name.toLowerCase() === targetName ||
              n.name.toLowerCase().includes(targetName) ||
              n.name.toLowerCase() === comp.name.toLowerCase()
          );
          if (!matched && namedChildren.length > 0) {
            matched = namedChildren[idx % namedChildren.length];
          }
          if (matched) {
            matched.userData.componentId = comp.id;
            matched.userData.isInternal = Boolean(comp.isInternal);
            map.set(comp.id, matched);
          }
        });
        return { root: wrapper, map };
      };

      const onFail = (err: unknown) => {
        if (isDisposed) return;
        const msg = err instanceof Error ? err.message : 'Unable to load external 3D asset';
        setModelLoadError(msg);
        setModelLoading(false);
        onModelLoadError?.(msg);
        const { rootGroup, componentMeshes } = buildProcedural3DModel(equipment);
        attachModelGroup(rootGroup, componentMeshes, 'procedural');
      };

      try {
        if (fmt === 'glb' || fmt === 'gltf') {
          const loader = new GLTFLoader();
          loader.load(
            customUrl,
            (gltf) => {
              const { root, map } = bindExternalNodes(gltf.scene);
              attachModelGroup(root, map, 'external');
              setModelLoading(false);
            },
            undefined,
            onFail
          );
        } else if (fmt === 'obj') {
          const loader = new OBJLoader();
          loader.load(
            customUrl,
            (obj) => {
              const { root, map } = bindExternalNodes(obj);
              attachModelGroup(root, map, 'external');
              setModelLoading(false);
            },
            undefined,
            onFail
          );
        } else if (fmt === 'stl') {
          const loader = new STLLoader();
          loader.load(
            customUrl,
            (geom) => {
              const mesh = new THREE.Mesh(
                geom,
                new THREE.MeshStandardMaterial({ color: 0xdbe4ee, metalness: 0.88, roughness: 0.2 })
              );
              const { root, map } = bindExternalNodes(mesh);
              attachModelGroup(root, map, 'external');
              setModelLoading(false);
            },
            undefined,
            onFail
          );
        } else if (fmt === 'fbx') {
          const loader = new FBXLoader();
          loader.load(
            customUrl,
            (fbx) => {
              const { root, map } = bindExternalNodes(fbx);
              attachModelGroup(root, map, 'external');
              setModelLoading(false);
            },
            undefined,
            onFail
          );
        } else {
          const { rootGroup, componentMeshes } = buildProcedural3DModel(equipment);
          attachModelGroup(rootGroup, componentMeshes, 'procedural');
          setModelLoading(false);
        }
      } catch (err) {
        onFail(err);
      }
    } else {
      const { rootGroup, componentMeshes } = buildProcedural3DModel(equipment);
      attachModelGroup(rootGroup, componentMeshes, 'procedural');
    }

    // Animation loop reading refs cleanly
    const clock = new THREE.Clock();
    const tmpVec = new THREE.Vector3();
    let labelTick = 0;

    const animate = () => {
      if (isDisposed) return;
      animationFrameIdRef.current = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();
      const st = liveStateRef.current;

      controls.autoRotate = st.isAutoRotating;
      controls.autoRotateSpeed = 1.6 * st.simSpeed;
      controls.update();

      // Particle system
      if (particleSystemRef.current && particleSystemRef.current.visible) {
        const posAttr = particleSystemRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
        const posArr = posAttr.array as Float32Array;
        const stepSpeed = Math.max(0.4, st.simSpeed);
        for (let i = 0; i < particleCount; i++) {
          posArr[i * 3 + 1] += velocities[i * 3 + 1] * stepSpeed;
          if (posArr[i * 3 + 1] > 1.45) {
            posArr[i * 3 + 1] = -1.2;
            posArr[i * 3] = (Math.random() - 0.5) * 1.15;
            posArr[i * 3 + 2] = (Math.random() - 0.5) * 1.15;
          }
        }
        posAttr.needsUpdate = true;
      }

      // Smooth damped explosion / disassembly / assembly transforms
      st.equipment.components.forEach((comp) => {
        const obj = componentMeshesRef.current.get(comp.id);
        if (!obj) return;
        const isHidden = st.hiddenComponentIds.includes(comp.id);

        if (st.activeMode === 'disassembly') {
          const isDisassembled = st.disassembledPartIds.includes(comp.id);
          obj.visible = !isHidden && !isDisassembled;
          const off = comp.explodedOffset || [0, 0.35, 0];
          const mul = isDisassembled ? 2.4 : 0;
          obj.position.x = THREE.MathUtils.damp(obj.position.x, off[0] * mul, 8, delta);
          obj.position.y = THREE.MathUtils.damp(obj.position.y, off[1] * mul, 8, delta);
          obj.position.z = THREE.MathUtils.damp(obj.position.z, off[2] * mul, 8, delta);
        } else if (st.activeMode === 'assembly') {
          const isPlaced = st.assemblyCompletedPartIds.includes(comp.id);
          obj.visible = !isHidden && isPlaced;
          obj.position.set(0, 0, 0);
        } else {
          obj.visible = !isHidden;
          const off = comp.explodedOffset || [0, 0, 0];
          const ratio = st.activeMode === 'exploded' ? st.explodedRatio : 0;
          obj.position.x = THREE.MathUtils.damp(obj.position.x, off[0] * ratio, 9, delta);
          obj.position.y = THREE.MathUtils.damp(obj.position.y, off[1] * ratio, 9, delta);
          obj.position.z = THREE.MathUtils.damp(obj.position.z, off[2] * ratio, 9, delta);
        }
      });

      // Working Principle kinematic animation
      if ((st.activeMode === 'working_principle' || st.activeMode === 'working-principle') && st.isPlayingPrinciple && modelGroupRef.current) {
        const s = st.simSpeed;
        modelGroupRef.current.traverse((child) => {
          const cid = child.userData?.componentId;
          if (!cid) return;
          if (
            cid === 'turret' ||
            cid === 'dies' ||
            cid === 'perforated-drum' ||
            cid === 'stirring-shafts' ||
            cid === 'rmg-impeller' ||
            cid === 'rmg-chopper' ||
            cid === 'bio-impeller' ||
            cid === 'drive-shaft-motor'
          ) {
            child.rotation.y += 0.024 * s;
          }
          if (cid === 'upper-punches' || cid === 'disint-basket') {
            child.position.y = Math.sin(elapsed * 4 * s) * 0.12;
          }
          if (cid === 'upper-punch-spindle') {
            child.position.y = Math.sin(elapsed * 3 * s) * 0.1;
          }
        });
      }

      // Project optional 3D callouts at throttled ~15 Hz
      labelTick++;
      if (st.showFloatingLabels && !st.hideLabelsForIdentification && labelTick % 4 === 0 && activeCameraRef.current) {
        const w = container.clientWidth || 800;
        const h = container.clientHeight || 560;
        const projected = st.equipment.components
          .slice(0, 8)
          .map((comp) => {
            const mesh = componentMeshesRef.current.get(comp.id);
            if (!mesh || !mesh.visible) {
              return { id: comp.id, name: comp.name, x: 0, y: 0, visible: false };
            }
            mesh.getWorldPosition(tmpVec);
            tmpVec.project(activeCameraRef.current!);
            const x = (tmpVec.x * 0.5 + 0.5) * w;
            const y = (-tmpVec.y * 0.5 + 0.5) * h;
            const inBounds = tmpVec.z < 1 && x > 40 && x < w - 40 && y > 40 && y < h - 60;
            return { id: comp.id, name: comp.name, x, y, visible: inBounds };
          });
        setProjectedLabels(projected);
      }

      if (activeCameraRef.current) {
        renderer.render(scene, activeCameraRef.current);
      }
    };
    animate();

    // ResizeObserver handles sidebar collapse & responsive panels seamlessly
    const resizeObserver = new ResizeObserver(() => {
      if (!container || !rendererRef.current) return;
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      const asp = w / h;
      perspCam.aspect = asp;
      perspCam.updateProjectionMatrix();
      orthoCam.left = (-frustum * asp) / 2;
      orthoCam.right = (frustum * asp) / 2;
      orthoCam.top = frustum / 2;
      orthoCam.bottom = -frustum / 2;
      orthoCam.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      isDisposed = true;
      resizeObserver.disconnect();
      if (animationFrameIdRef.current) cancelAnimationFrame(animationFrameIdRef.current);
      controls.dispose();
      envTarget.dispose();
      pmrem.dispose();
      if (modelGroupRef.current) disposeObject3D(modelGroupRef.current);
      disposeObject3D(scene);
      renderer.dispose();
    };
  }, [equipment.id, equipment.customModelUrl, reloadNonce]);

  // Live theme background sync without recreating renderer
  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(themeMode === 'light' ? 0xeef2f7 : 0x09111f);
    }
  }, [themeMode]);

  // Apply Material Shaders, Cutaway Clipping Planes, X-Ray Opacity, Thermal & Flow Modes
  useEffect(() => {
    if (!modelGroupRef.current) return;

    if (particleSystemRef.current) {
      particleSystemRef.current.visible = activeMode === 'flow';
    }

    // Configure dynamic clipping plane for Cutaway mode
    const normalVec =
      cutawayAxis === 'x'
        ? new THREE.Vector3(-1, 0, 0)
        : cutawayAxis === 'y'
        ? new THREE.Vector3(0, -1, 0)
        : new THREE.Vector3(0, 0, -1);
    clipPlaneRef.current.set(normalVec, cutawayOffset);
    const activeClipPlanes = activeMode === 'cutaway' ? [clipPlaneRef.current] : [];

    modelGroupRef.current.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material) {
        const mat = child.material as THREE.MeshStandardMaterial;
        if (!child.userData.origSaved) {
          child.userData.origSaved = true;
          child.userData.origColor = mat.color ? mat.color.getHex() : 0xcbd5e1;
          child.userData.origRoughness = mat.roughness ?? 0.35;
          child.userData.origMetalness = mat.metalness ?? 0.7;
          child.userData.origOpacity = mat.opacity ?? 1;
          child.userData.origTransparent = Boolean(mat.transparent);
        }

        mat.wireframe = wireframeEnabled;
        mat.clippingPlanes = activeClipPlanes;
        mat.clipShadows = activeClipPlanes.length > 0;

        if (activeMode === 'xray') {
          mat.transparent = true;
          mat.opacity = xrayOpacity;
          mat.color.setHex(0x38bdf8);
          mat.roughness = 0.12;
          mat.metalness = 0.75;
          mat.depthWrite = xrayOpacity > 0.75;
        } else if (activeMode === 'cutaway') {
          mat.transparent = !child.userData.isInternal;
          mat.opacity = child.userData.isInternal ? 1.0 : 0.65;
          mat.color.setHex(child.userData.origColor);
          mat.roughness = child.userData.origRoughness;
          mat.metalness = child.userData.origMetalness;
          mat.depthWrite = true;
        } else if (activeMode === 'thermal') {
          mat.transparent = false;
          mat.opacity = 1.0;
          mat.depthWrite = true;
          const worldY = child.position.y;
          if (worldY > 0.65) mat.color.setHex(0xef4444);
          else if (worldY > 0.05) mat.color.setHex(0xf59e0b);
          else if (worldY > -0.5) mat.color.setHex(0x10b981);
          else mat.color.setHex(0x0284c7);
        } else if (activeMode === 'material') {
          const comp = equipment.components.find((c) => c.id === child.userData.componentId);
          const matType = resolveMaterialCategory(comp);
          const isMatch =
            materialFilter === 'all'
              ? true
              : materialFilter === 'pharma-contact'
              ? Boolean(comp?.isPharmaContact)
              : matType === materialFilter;

          if (!isMatch) {
            mat.transparent = true;
            mat.opacity = 0.14;
            mat.color.setHex(0x334155);
            mat.depthWrite = false;
          } else {
            mat.depthWrite = matType !== 'glass';
            mat.transparent = matType === 'glass';
            mat.opacity = matType === 'glass' ? 0.45 : 1.0;
            const palette: Record<MaterialCategory, number> = {
              metal: 0xcbd5e1,
              glass: 0x38bdf8,
              polymer: 0xf8fafc,
              elastomer: 0xf59e0b,
              ceramic: 0xffffff,
              electronic: 0x10b981,
              composite: 0x8b5cf6,
            };
            mat.color.setHex(palette[matType] ?? 0x94a3b8);
          }
        } else {
          mat.color.setHex(child.userData.origColor);
          mat.roughness = child.userData.origRoughness;
          mat.metalness = child.userData.origMetalness;
          mat.opacity = child.userData.origOpacity;
          mat.transparent = child.userData.origTransparent;
          mat.depthWrite = !child.userData.origTransparent;
        }
        mat.needsUpdate = true;
      }
    });
  }, [activeMode, wireframeEnabled, xrayOpacity, cutawayAxis, cutawayOffset, materialFilter, equipment.components]);

  // Selection, Multi-select, Hover & Isolation Emissive Highlights
  useEffect(() => {
    if (!modelGroupRef.current) return;
    equipment.components.forEach((comp) => {
      const obj = componentMeshesRef.current.get(comp.id);
      if (!obj) return;
      obj.traverse((sub) => {
        if (sub instanceof THREE.Mesh && sub.material) {
          const mat = sub.material as THREE.MeshStandardMaterial;
          const isSelected = selectedComponentId === comp.id;
          const isMultiSelected = multiSelectedIds.includes(comp.id);
          const isHovered = hoveredComponent?.id === comp.id;
          const isProcessActive =
            activeMode === 'follow-process' && processFlowSteps[processStepIndex]?.componentId === comp.id;

          if (isIsolated && selectedComponentId) {
            if (isSelected) {
              mat.opacity = 1.0;
              mat.transparent = false;
              mat.emissive?.setHex(0x0284c7);
              mat.emissiveIntensity = 0.65;
            } else {
              mat.opacity = 0.1;
              mat.transparent = true;
              mat.emissive?.setHex(0x000000);
              mat.emissiveIntensity = 0;
            }
          } else if (isSelected) {
            mat.emissive?.setHex(0x0284c7);
            mat.emissiveIntensity = 0.6;
          } else if (isMultiSelected) {
            mat.emissive?.setHex(0x8b5cf6);
            mat.emissiveIntensity = 0.55;
          } else if (isProcessActive) {
            mat.emissive?.setHex(0x10b981);
            mat.emissiveIntensity = 0.55;
          } else if (isHovered) {
            mat.emissive?.setHex(0x38bdf8);
            mat.emissiveIntensity = 0.42;
          } else {
            mat.emissive?.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
        }
      });
    });
  }, [
    selectedComponentId,
    multiSelectedIds,
    hoveredComponent,
    activeMode,
    processStepIndex,
    equipment.components,
    processFlowSteps,
    isIsolated,
  ]);

  // Follow Process Auto-play
  useEffect(() => {
    if (activeMode !== 'follow-process' || !isPlayingProcess || processFlowSteps.length <= 1) return;
    const interval = setInterval(() => {
      setProcessStepIndex((prev) => {
        const next = (prev + 1) % processFlowSteps.length;
        const targetId = processFlowSteps[next]?.componentId;
        const mesh = targetId ? componentMeshesRef.current.get(targetId) : undefined;
        if (mesh && controlsRef.current) {
          const wp = new THREE.Vector3();
          mesh.getWorldPosition(wp);
          controlsRef.current.target.copy(wp);
          controlsRef.current.update();
        }
        return next;
      });
    }, Math.round(3800 / simSpeed));
    return () => clearInterval(interval);
  }, [activeMode, isPlayingProcess, processFlowSteps, simSpeed]);

  // Working Principle Stage Auto-Advance
  useEffect(() => {
    const stages = equipment.workingPrincipleStages || [];
    if ((activeMode !== 'working_principle' && activeMode !== 'working-principle') || !isPlayingPrinciple || stages.length <= 1) {
      return;
    }
    const interval = setInterval(() => {
      setCurrentPrincipleStage((prev) => (prev + 1) % stages.length);
    }, Math.round(4500 / simSpeed));
    return () => clearInterval(interval);
  }, [activeMode, isPlayingPrinciple, equipment.workingPrincipleStages, simSpeed]);

  // Raycast helper using active camera
  const raycastComponentAt = useCallback(
    (clientX: number, clientY: number): EquipmentComponent3D | null => {
      if (!canvasRef.current || !activeCameraRef.current || !modelGroupRef.current) return null;
      const rect = canvasRef.current.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, activeCameraRef.current);
      const intersects = raycaster.intersectObjects(modelGroupRef.current.children, true);
      for (const hit of intersects) {
        if (!hit.object.visible) continue;
        let curr: THREE.Object3D | null = hit.object;
        while (curr && curr !== modelGroupRef.current) {
          const cid = curr.userData?.componentId;
          if (cid) {
            const comp = equipment.components.find((c) => c.id === cid);
            if (comp && !hiddenComponentIds.includes(comp.id)) return comp;
          }
          curr = curr.parent;
        }
      }
      return null;
    },
    [equipment.components, hiddenComponentIds]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.buttons > 0 || !canvasRef.current) {
      setHoveredComponent(null);
      return;
    }
    const rect = canvasRef.current.getBoundingClientRect();
    const found = raycastComponentAt(e.clientX, e.clientY);
    if (found) {
      setHoveredComponent(found);
      setHoverScreenPos({
        x: Math.max(12, Math.min(e.clientX - rect.left + 14, rect.width - 300)),
        y: Math.max(12, Math.min(e.clientY - rect.top + 14, rect.height - 230)),
      });
    } else {
      setHoveredComponent(null);
      setHoverScreenPos(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const dist = Math.hypot(
      e.clientX - pointerDownPosRef.current.x,
      e.clientY - pointerDownPosRef.current.y
    );
    if (dist > 6) return; // Was orbiting/panning

    const found = raycastComponentAt(e.clientX, e.clientY);
    if (found) {
      if ((e.ctrlKey || e.metaKey || e.shiftKey) && onMultiSelectToggle) {
        onMultiSelectToggle(found.id);
      } else {
        onSelectComponent(found);
        const mesh = componentMeshesRef.current.get(found.id);
        if (mesh && controlsRef.current) {
          const wp = new THREE.Vector3();
          mesh.getWorldPosition(wp);
          controlsRef.current.target.copy(wp);
          controlsRef.current.update();
        }
      }
    } else {
      onSelectComponent(null);
      setIsIsolated(false);
    }
  };

  const handleHideComponent = (compId: string) => {
    if (onToggleHideComponent) {
      onToggleHideComponent(compId);
    } else {
      setInternalHiddenIds((prev) => (prev.includes(compId) ? prev.filter((x) => x !== compId) : [...prev, compId]));
    }
    if (selectedComponentId === compId) onSelectComponent(null);
  };

  const handleRestoreAllHidden = () => {
    if (onRestoreHiddenComponents) onRestoreHiddenComponents();
    else setInternalHiddenIds([]);
  };

  const handleResetView = () => {
    setCameraPreset('isometric');
    setExplodedRatio(0);
    setIsIsolated(false);
    handleRestoreAllHidden();
    onSelectComponent(null);
    setHoveredComponent(null);
    if (activeMode !== 'normal') onModeChange('normal');
  };

  const handleReassembleEquipment = () => {
    setExplodedRatio(0);
    setDisassembledPartIds([]);
    setAssemblyCompletedPartIds([]);
    setTrainingStepIndex(0);
    if (activeMode === 'exploded' || activeMode === 'disassembly') {
      onModeChange('normal');
    }
  };

  const handleTakeScreenshot = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `${equipment.id}-3d-view.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleExecuteDisassemblyStep = () => {
    const steps = equipment.disassemblySteps || [];
    const current = steps[trainingStepIndex];
    if (!current) return;
    setDisassembledPartIds((prev) => (prev.includes(current.componentId) ? prev : [...prev, current.componentId]));
    if (trainingStepIndex < steps.length - 1) setTrainingStepIndex((i) => i + 1);
  };

  const handleExecuteAssemblyStep = () => {
    const steps = equipment.assemblySteps || [];
    const current = steps[trainingStepIndex];
    if (!current) return;
    setAssemblyCompletedPartIds((prev) => {
      const next = prev.includes(current.componentId) ? prev : [...prev, current.componentId];
      if (next.length >= steps.length) {
        onAssemblyComplete?.(equipment.id);
      }
      return next;
    });
    if (trainingStepIndex < steps.length - 1) setTrainingStepIndex((i) => i + 1);
  };

  const selectedComponent = equipment.components.find((c) => c.id === selectedComponentId) || null;
  const surfaceBg = themeMode === 'light' ? 'bg-white/95 border-slate-300 text-slate-900' : 'bg-slate-900/95 border-slate-700/80 text-slate-100';
  const mutedBtn = themeMode === 'light' ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-900/95 hover:bg-slate-800 text-slate-300 border-slate-700/80';

  return (
    <div
      ref={containerRef}
      id="equipment-3d-workbench-container"
      className={`relative w-full ${compact ? 'h-[380px]' : 'h-[610px]'} ${
        themeMode === 'light' ? 'bg-slate-100 border-slate-300' : 'bg-[#09111f] border-slate-800'
      } rounded-3xl overflow-hidden border shadow-2xl flex flex-col select-none`}
    >
      {/* TOP BAR HUD (Solid / Crisp Surface — Zero backdrop-blur over WebGL) */}
      <div className="absolute top-3 left-3 right-16 z-20 flex items-center gap-1.5 pointer-events-none flex-wrap">
        <div className={`pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-2xl border shadow-lg ${surfaceBg}`}>
          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          <span className="text-xs font-bold truncate max-w-[190px]">{equipment.name}</span>
          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-400 border border-sky-500/30">
            {activeModelSource === 'external' ? 'CAD / GLB Model' : 'Illustrative 3D Model'}
          </span>
        </div>

        <button
          id="btn-reset-view-model"
          onClick={handleResetView}
          className={`pointer-events-auto min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border text-xs font-medium shadow-md transition-colors ${mutedBtn}`}
        >
          <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
          <span>Reset</span>
        </button>

        {!compact && (
          <>
            <button
              id="btn-toggle-material-view"
              onClick={() => {
                if (activeMode === 'material') {
                  onModeChange('normal');
                  setMaterialFilter('all');
                } else {
                  onModeChange('material');
                }
              }}
              className={`pointer-events-auto min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border text-xs font-semibold shadow-md transition-colors ${
                activeMode === 'material'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : mutedBtn
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Materials</span>
            </button>

            <button
              onClick={() => setShowFloatingLabels((v) => !v)}
              disabled={hideLabelsForIdentification}
              title={hideLabelsForIdentification ? 'Labels hidden in Identification Mode' : 'Toggle 3D Pin Labels'}
              className={`pointer-events-auto min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border text-xs font-medium shadow-md transition-colors ${
                showFloatingLabels && !hideLabelsForIdentification
                  ? 'bg-sky-600 text-white border-sky-400'
                  : mutedBtn
              } disabled:opacity-40`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>Labels</span>
            </button>

            {selectedComponent && (
              <>
                <button
                  onClick={() => setIsIsolated((v) => !v)}
                  className={`pointer-events-auto min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border text-xs font-semibold shadow-md ${
                    isIsolated ? 'bg-sky-600 border-sky-400 text-white' : mutedBtn
                  }`}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{isIsolated ? 'Restore All' : 'Isolate'}</span>
                </button>
                <button
                  onClick={() => handleHideComponent(selectedComponent.id)}
                  className={`pointer-events-auto min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border text-xs font-semibold shadow-md ${mutedBtn}`}
                >
                  <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                  <span>Hide Part</span>
                </button>
              </>
            )}

            {hiddenComponentIds.length > 0 && (
              <button
                onClick={handleRestoreAllHidden}
                className="pointer-events-auto min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border border-emerald-500/50 bg-emerald-600/90 text-white text-xs font-semibold shadow-md"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Show Hidden ({hiddenComponentIds.length})</span>
              </button>
            )}

            {onOpenMaterialDatabase && (
              <button
                onClick={() => onOpenMaterialDatabase()}
                className="pointer-events-auto min-h-[36px] hidden md:flex items-center gap-1 px-3 py-1.5 rounded-2xl border border-amber-500/40 bg-slate-900/95 text-amber-300 hover:bg-slate-800 text-xs font-medium shadow-md"
              >
                <span>MOC Compendium</span>
              </button>
            )}
          </>
        )}
      </div>

      {/* MODEL LOADING / ERROR OVERLAY */}
      {modelLoading && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75">
          <div className="bg-slate-900 border border-sky-500/40 rounded-2xl px-5 py-4 flex items-center gap-3 shadow-2xl">
            <RefreshCw className="w-5 h-5 text-sky-400 animate-spin" />
            <div>
              <p className="text-xs font-bold text-white">Loading High-Resolution 3D Asset...</p>
              <p className="text-[11px] text-slate-400">Parsing geometry & binding component nodes</p>
            </div>
          </div>
        </div>
      )}

      {modelLoadError && (
        <div className="absolute top-16 left-4 z-30 bg-rose-950/95 border border-rose-500/60 text-rose-100 rounded-2xl px-4 py-3 max-w-md shadow-xl flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1 flex-1">
            <p className="font-bold">External 3D File Failed — Procedural Fallback Active</p>
            <p className="text-[11px] text-rose-200">{modelLoadError}</p>
          </div>
          <button
            onClick={() => setReloadNonce((n) => n + 1)}
            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* THERMAL / FLOW ILLUSTRATIVE DISCLAIMER */}
      {(activeMode === 'thermal' || activeMode === 'flow') && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 bg-slate-900/95 border border-amber-500/50 text-amber-200 px-3.5 py-1.5 rounded-full text-[11px] flex items-center gap-2 shadow-lg max-w-[92%]">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate">
            Illustrative {activeMode === 'thermal' ? 'Thermal Gradient' : 'Process Flow'} Visualization — Educational only, NOT CFD/FEA validation.
          </span>
        </div>
      )}

      {/* MAIN THREE.JS CANVAS */}
      <canvas
        ref={canvasRef}
        id="pharma-equipment-3d-canvas"
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none flex-1"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setHoveredComponent(null);
          setHoverScreenPos(null);
        }}
      />

      {/* FLOATING 3D COMPONENT PIN LABELS (Masked in Identification Mode) */}
      {showFloatingLabels && !hideLabelsForIdentification && projectedLabels.map((lbl) =>
        lbl.visible ? (
          <button
            key={lbl.id}
            onClick={() => {
              const comp = equipment.components.find((c) => c.id === lbl.id);
              if (comp) onSelectComponent(comp);
            }}
            style={{ left: `${lbl.x}px`, top: `${lbl.y}px` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 px-2 py-0.5 rounded-md text-[10px] font-semibold border shadow-md transition-colors ${
              selectedComponentId === lbl.id
                ? 'bg-sky-600 text-white border-sky-300'
                : 'bg-slate-900/90 text-sky-200 border-sky-500/40 hover:bg-sky-700'
            }`}
          >
            {lbl.name}
          </button>
        ) : null
      )}

      {/* HOVER SMART TOOLTIP (DESKTOP — Respects Identification Mode masking) */}
      {hoveredComponent && hoverScreenPos && !isMobileDevice && (
        <div
          id="smart-component-hover-card"
          className="absolute z-30 pointer-events-none bg-slate-900/95 border border-sky-500/50 rounded-2xl p-3.5 shadow-2xl w-72 space-y-2 text-xs text-slate-200"
          style={{ left: `${hoverScreenPos.x}px`, top: `${hoverScreenPos.y}px` }}
        >
          <div className="flex items-start justify-between border-b border-slate-800 pb-1.5">
            <div>
              <span className="text-[9px] font-bold text-sky-400 uppercase tracking-wider">
                {hideLabelsForIdentification ? 'Identify This Part' : 'Component Inspector'}
              </span>
              <h4 className="text-sm font-bold text-white">
                {hideLabelsForIdentification ? 'Click to submit identification' : hoveredComponent.name}
              </h4>
            </div>
            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 uppercase">
              {hoveredComponent.status || 'Active'}
            </span>
          </div>
          {!hideLabelsForIdentification && (
            <>
              <p className="text-[11px] text-slate-300 leading-snug">
                {hoveredComponent.whatIsIt || hoveredComponent.function}
              </p>
              <div className="bg-slate-950/80 px-2.5 py-1.5 rounded-xl border border-slate-800 text-[10px]">
                <span className="text-amber-400 font-semibold block">
                  {hoveredComponent.materialVerified !== false
                    ? hoveredComponent.material
                    : 'Typical material — verify with OEM'}
                </span>
              </div>
              <div className="text-[10px] text-sky-400 flex items-center justify-between pt-0.5">
                <span>Click to inspect • Ctrl+Click multi-select</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </>
          )}
        </div>
      )}

      {/* TOP-RIGHT CAMERA & CAD CONTROLS RAIL */}
      <div className={`absolute top-3 right-3 z-20 flex flex-col gap-1 p-1.5 rounded-2xl border shadow-xl ${surfaceBg}`}>
        <button title="Isometric View" onClick={() => setCameraPreset('isometric')} className="p-2 min-h-[36px] rounded-xl hover:bg-sky-500/20 text-sky-400 flex items-center justify-center">
          <Crosshair className="w-4 h-4" />
        </button>
        <button title="Front View" onClick={() => setCameraPreset('front')} className="px-1.5 py-1 text-[10px] font-bold rounded-lg hover:bg-sky-500/20">FRONT</button>
        <button title="Rear View" onClick={() => setCameraPreset('rear')} className="px-1.5 py-1 text-[10px] font-bold rounded-lg hover:bg-sky-500/20">REAR</button>
        <button title="Side View" onClick={() => setCameraPreset('side')} className="px-1.5 py-1 text-[10px] font-bold rounded-lg hover:bg-sky-500/20">SIDE</button>
        <button title="Top View" onClick={() => setCameraPreset('top')} className="px-1.5 py-1 text-[10px] font-bold rounded-lg hover:bg-sky-500/20">TOP</button>
        <button title="Bottom View" onClick={() => setCameraPreset('bottom')} className="px-1.5 py-1 text-[10px] font-bold rounded-lg hover:bg-sky-500/20">BTM</button>
        <div className="h-px bg-slate-700/60 my-0.5" />
        <button
          title={`Projection: ${cameraProjection === 'perspective' ? 'Perspective' : 'Orthographic'}`}
          onClick={handleToggleProjection}
          className="px-1.5 py-1 text-[10px] font-mono font-bold rounded-lg bg-slate-800/80 text-sky-300 hover:bg-sky-600 hover:text-white"
        >
          {cameraProjection === 'perspective' ? 'PERSP' : 'ORTHO'}
        </button>
        <button
          title={isAutoRotating ? 'Pause Orbit' : 'Auto Rotate'}
          onClick={() => setIsAutoRotating((v) => !v)}
          className={`p-2 rounded-xl transition-colors flex items-center justify-center ${
            isAutoRotating ? 'bg-sky-600 text-white' : 'hover:bg-sky-500/20 text-slate-400'
          }`}
        >
          <RotateCw className="w-4 h-4" />
        </button>
        <button
          title="Wireframe Overlay"
          onClick={() => setWireframeEnabled((v) => !v)}
          className={`p-2 rounded-xl transition-colors flex items-center justify-center ${
            wireframeEnabled ? 'bg-emerald-600 text-white' : 'hover:bg-sky-500/20 text-slate-400'
          }`}
        >
          <Layers className="w-4 h-4" />
        </button>
        <button title="Save PNG Snapshot" onClick={handleTakeScreenshot} className="p-2 rounded-xl hover:bg-sky-500/20 text-slate-400 flex items-center justify-center">
          <Camera className="w-4 h-4" />
        </button>
        <button title="Fullscreen" onClick={toggleFullscreen} className="p-2 rounded-xl hover:bg-sky-500/20 text-slate-400 flex items-center justify-center">
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* COMPONENT RELATIONSHIP CARD WHEN SELECTED (NON-IDENTIFICATION) */}
      {selectedComponent && !compact && !hideLabelsForIdentification && (
        <div className={`hidden lg:block absolute top-20 right-16 z-20 p-3 rounded-2xl border shadow-xl max-w-[230px] space-y-2 ${surfaceBg}`}>
          <div className="flex items-center justify-between border-b border-slate-700/60 pb-1">
            <span className="text-[11px] font-bold text-sky-400 flex items-center gap-1">
              <Link className="w-3.5 h-3.5" />
              Connections
            </span>
            <button onClick={() => onSelectComponent(null)} className="text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs font-bold truncate">{selectedComponent.name}</p>
          <div className="flex flex-wrap gap-1">
            {(selectedComponent.relatedComponents || []).map((relId) => {
              const target = equipment.components.find((c) => c.id === relId);
              return (
                <button
                  key={relId}
                  onClick={() => target && onSelectComponent(target)}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-sky-700 text-[10px] text-sky-200 flex items-center gap-1"
                >
                  <span>{target?.name || relId}</span>
                  <ArrowRight className="w-2.5 h-2.5" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MATERIAL LEGEND FLOATING PANEL */}
      {activeMode === 'material' && !compact && (
        <div className="absolute top-16 left-3 z-20 bg-slate-900/95 border border-amber-500/40 rounded-2xl p-3.5 shadow-2xl max-w-xs space-y-2.5 text-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-300">Material Classification Overlay</span>
            <button onClick={() => onModeChange('normal')} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[10px] text-amber-200 bg-amber-950/60 border border-amber-800/50 rounded-xl p-2">
            Typical pharmaceutical material class — verify exact alloy/polymer grade with equipment manufacturer dossier.
          </p>
          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            {[
              { id: 'all', label: 'All Parts' },
              { id: 'metal', label: 'Metals (SS 316L/304)' },
              { id: 'glass', label: 'Borosilicate Glass' },
              { id: 'polymer', label: 'PTFE / PEEK' },
              { id: 'elastomer', label: 'Silicone / EPDM' },
              { id: 'pharma-contact', label: 'Product Contact' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setMaterialFilter(f.id as any)}
                className={`px-2 py-1.5 rounded-lg border text-left font-semibold ${
                  materialFilter === f.id
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'bg-slate-950/70 border-slate-800 text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* BOTTOM MODE SPECIFIC CONTROLS & COLLAPSIBLE DOCK */}
      <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-col gap-2 pointer-events-none">
        {/* EXPLODED SLIDER + REASSEMBLE BUTTON */}
        {activeMode === 'exploded' && (
          <div className="self-center flex flex-wrap sm:flex-nowrap items-center gap-3 bg-slate-900/95 border border-sky-500/40 px-4 py-2.5 rounded-2xl shadow-2xl pointer-events-auto w-full max-w-lg text-slate-100">
            <Layers className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-xs font-semibold whitespace-nowrap">Explode:</span>
            <input
              id="slider-explode"
              type="range"
              min="0"
              max="1.2"
              step="0.02"
              value={explodedRatio}
              onChange={(e) => setExplodedRatio(parseFloat(e.target.value))}
              className="w-full accent-sky-500 cursor-pointer h-1.5 bg-slate-700 rounded-lg"
            />
            <span className="text-xs font-mono text-sky-300 w-10 text-right">
              {Math.round(explodedRatio * 100)}%
            </span>
            <button
              onClick={handleReassembleEquipment}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold whitespace-nowrap shadow"
            >
              REASSEMBLE EQUIPMENT
            </button>
          </div>
        )}

        {/* X-RAY OPACITY CONTROL */}
        {activeMode === 'xray' && (
          <div className="self-center flex items-center gap-3 bg-slate-900/95 border border-sky-500/40 px-4 py-2 rounded-2xl shadow-xl pointer-events-auto w-full max-w-md text-slate-100">
            <Sliders className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-xs font-semibold whitespace-nowrap">X-Ray Density:</span>
            <input
              type="range"
              min="0.08"
              max="0.8"
              step="0.02"
              value={xrayOpacity}
              onChange={(e) => setXrayOpacity(parseFloat(e.target.value))}
              className="w-full accent-sky-500 h-1.5 bg-slate-700 rounded-lg"
            />
            <span className="text-xs font-mono text-sky-300 w-10 text-right">{Math.round(xrayOpacity * 100)}%</span>
          </div>
        )}

        {/* CUTAWAY CLIPPING PLANE SLIDER */}
        {activeMode === 'cutaway' && (
          <div className="self-center flex flex-wrap sm:flex-nowrap items-center gap-2.5 bg-slate-900/95 border border-cyan-500/40 px-4 py-2 rounded-2xl shadow-xl pointer-events-auto w-full max-w-lg text-slate-100">
            <span className="text-xs font-bold text-cyan-300 whitespace-nowrap">Section Slice:</span>
            <div className="flex gap-1">
              {(['x', 'y', 'z'] as const).map((ax) => (
                <button
                  key={ax}
                  onClick={() => setCutawayAxis(ax)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono uppercase ${
                    cutawayAxis === ax ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {ax}
                </button>
              ))}
            </div>
            <input
              type="range"
              min="-1.2"
              max="1.5"
              step="0.03"
              value={cutawayOffset}
              onChange={(e) => setCutawayOffset(parseFloat(e.target.value))}
              className="w-full accent-cyan-400 h-1.5 bg-slate-700 rounded-lg"
            />
          </div>
        )}

        {/* WORKING PRINCIPLE PLAYBACK CONTROLLER */}
        {(activeMode === 'working_principle' || activeMode === 'working-principle') &&
          equipment.workingPrincipleStages?.length > 0 && (
            <div className="self-center flex flex-col gap-2 bg-slate-900/95 border border-emerald-500/40 p-3 rounded-2xl shadow-2xl pointer-events-auto w-full max-w-xl text-slate-100">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    id="btn-play-principle"
                    title={isPlayingPrinciple ? 'Pause' : 'Play'}
                    onClick={() => setIsPlayingPrinciple((v) => !v)}
                    className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                  >
                    {isPlayingPrinciple ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                  <button
                    title="Stop & Reset Stage"
                    onClick={() => {
                      setIsPlayingPrinciple(false);
                      setCurrentPrincipleStage(0);
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                  >
                    <Square className="w-3.5 h-3.5" />
                  </button>
                  <button
                    title="Replay"
                    onClick={() => {
                      setCurrentPrincipleStage(0);
                      setIsPlayingPrinciple(true);
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs font-bold text-slate-200 ml-1">
                    Stage {currentPrincipleStage + 1}/{equipment.workingPrincipleStages.length}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {[0.5, 1, 1.5, 2].map((sp) => (
                    <button
                      key={sp}
                      onClick={() => setSimSpeed(sp)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                        simSpeed === sp ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                  <button
                    disabled={currentPrincipleStage === 0}
                    onClick={() => setCurrentPrincipleStage((p) => Math.max(0, p - 1))}
                    className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-30"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    disabled={currentPrincipleStage >= equipment.workingPrincipleStages.length - 1}
                    onClick={() =>
                      setCurrentPrincipleStage((p) => Math.min(equipment.workingPrincipleStages.length - 1, p + 1))
                    }
                    className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-30"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {equipment.workingPrincipleStages[currentPrincipleStage] && (
                <div className="text-xs space-y-0.5 bg-slate-950/70 p-2 rounded-xl border border-slate-800">
                  <p className="font-semibold text-emerald-400">
                    {equipment.workingPrincipleStages[currentPrincipleStage].title}
                  </p>
                  <p className="text-slate-300 text-[11px]">
                    {equipment.workingPrincipleStages[currentPrincipleStage].mechanism}
                  </p>
                </div>
              )}
            </div>
          )}

        {/* FOLLOW PROCESS STEPPER */}
        {activeMode === 'follow-process' && processFlowSteps.length > 0 && (
          <div className="self-center flex flex-col gap-2 bg-slate-900/95 border border-emerald-500/50 p-3 rounded-2xl shadow-2xl pointer-events-auto w-full max-w-xl text-slate-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsPlayingProcess((v) => !v)}
                  className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400"
                >
                  {isPlayingProcess ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <span className="text-xs font-bold">
                  Process Step {processStepIndex + 1} / {processFlowSteps.length}: {processFlowSteps[processStepIndex].title}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  disabled={processStepIndex === 0}
                  onClick={() => setProcessStepIndex((i) => Math.max(0, i - 1))}
                  className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-30"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={processStepIndex >= processFlowSteps.length - 1}
                  onClick={() => setProcessStepIndex((i) => Math.min(processFlowSteps.length - 1, i + 1))}
                  className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-30"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-300">{processFlowSteps[processStepIndex].description}</p>
          </div>
        )}

        {/* DISASSEMBLY / ASSEMBLY TRAINER */}
        {(activeMode === 'disassembly' || activeMode === 'assembly') && (
          <div className="self-center flex flex-col gap-2 bg-slate-900/95 border border-sky-500/40 p-3 rounded-2xl shadow-2xl pointer-events-auto w-full max-w-lg text-slate-100">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-sky-400 flex items-center gap-1.5">
                <Wrench className="w-4 h-4" />
                {activeMode === 'disassembly' ? 'SOP Disassembly Sequence' : 'Guided Equipment Assembly'}
              </span>
              <span className="text-slate-400 font-mono">Step {trainingStepIndex + 1}</span>
            </div>
            {activeMode === 'disassembly' && equipment.disassemblySteps?.[trainingStepIndex] && (
              <div className="space-y-1.5 text-xs">
                <p className="font-semibold text-sky-300">
                  Remove: {equipment.disassemblySteps[trainingStepIndex].componentName}
                </p>
                <p className="text-[11px] text-slate-300">{equipment.disassemblySteps[trainingStepIndex].removalDirection}</p>
                <button
                  onClick={handleExecuteDisassemblyStep}
                  className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs"
                >
                  Unfasten & Remove Component
                </button>
              </div>
            )}
            {activeMode === 'assembly' && equipment.assemblySteps?.[trainingStepIndex] && (
              <div className="space-y-1.5 text-xs">
                <p className="font-semibold text-emerald-300">
                  Install: {equipment.assemblySteps[trainingStepIndex].componentName}
                </p>
                <p className="text-[11px] text-slate-300">{equipment.assemblySteps[trainingStepIndex].prompt}</p>
                <button
                  onClick={handleExecuteAssemblyStep}
                  className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                >
                  Confirm Precision Placement
                </button>
              </div>
            )}
          </div>
        )}

        {/* COLLAPSIBLE MODE BAR */}
        <div className="flex items-center justify-center gap-1.5 pointer-events-auto">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            title={dockCollapsed ? 'Expand 3D Modes Dock' : 'Collapse Dock'}
            className="p-2 rounded-xl bg-slate-900/95 border border-slate-700 text-slate-300 hover:text-white shadow-lg"
          >
            {dockCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {!dockCollapsed && (
            <div className="flex items-center gap-1 bg-slate-900/95 p-1.5 rounded-2xl border border-slate-800 shadow-2xl overflow-x-auto max-w-[90%]">
              {[
                { id: 'normal', label: 'Solid', icon: Eye },
                { id: 'exploded', label: 'Exploded', icon: Layers },
                { id: 'xray', label: 'X-Ray', icon: Info },
                { id: 'cutaway', label: 'Cutaway', icon: Crosshair },
                { id: 'material', label: 'Material', icon: Sparkles },
                { id: 'thermal', label: 'Thermal', icon: Flame },
                { id: 'flow', label: 'Flow', icon: Wind },
                { id: 'working_principle', label: 'Principle', icon: Play },
                { id: 'follow-process', label: 'Process', icon: Activity },
                { id: 'disassembly', label: 'Disassemble', icon: Wrench },
                { id: 'assembly', label: 'Assemble', icon: CheckCircle },
              ].map((item) => {
                const Icon = item.icon;
                const isActive = activeMode === item.id;
                return (
                  <button
                    key={item.id}
                    id={`mode-btn-${item.id}`}
                    onClick={() => onModeChange(item.id as VisualizationMode)}
                    className={`min-h-[36px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
                      isActive ? 'bg-sky-600 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
