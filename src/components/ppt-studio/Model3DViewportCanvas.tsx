import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import type { Model3DKeyframe, Model3DSpec } from '../../types/presentationTypes';
import { buildPresentation3DSceneModel } from './presentation3DModels';

interface Model3DViewportCanvasProps {
  spec: Model3DSpec;
  heightClass?: string;
  interactive?: boolean;
  playingKeyframes?: boolean;
  onSelectComponent?: (componentId: string) => void;
  onSnapshotCaptured?: (dataUrl: string) => void;
  captureSignal?: number;
  resetCameraSignal?: number;
}

export const Model3DViewportCanvas: React.FC<Model3DViewportCanvasProps> = ({
  spec,
  heightClass = 'h-full w-full',
  interactive = true,
  playingKeyframes = false,
  onSelectComponent,
  onSnapshotCaptured,
  captureSignal = 0,
  resetCameraSignal = 0,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | THREE.OrthographicCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelRootRef = useRef<THREE.Group | null>(null);
  const componentMapRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const requestRenderRef = useRef<() => void>(() => {});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  // Build / rebuild WebGL scene when spec model or cameraMode changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    setLoadError(null);

    const width = Math.max(240, container.clientWidth || 480);
    const height = Math.max(180, container.clientHeight || 300);

    // Probe Software GL safely
    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (gl) {
        const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
        const rendererStr = debugExt ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL)) : '';
        isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(rendererStr);
      }
    } catch {
      isSoftwareGl = true;
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      preserveDrawingBuffer: true, // Needed for clean PowerPoint/PDF PNG snapshots
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = spec.lightingPreset === 'clinical-bright' ? 1.25 : 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(spec.backgroundHex || '#0F172A');
    sceneRef.current = scene;

    // Realistic studio reflections via RoomEnvironment + PMREMGenerator
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const hemiLight = new THREE.HemisphereLight(
      0xffffff,
      0x1e293b,
      spec.lightingPreset === 'clinical-bright' ? 1.15 : 0.85
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
    rimLight.position.set(-4, -2, -4);
    scene.add(rimLight);

    // Camera
    const aspect = width / height;
    const camera =
      spec.cameraMode === 'orthographic'
        ? new THREE.OrthographicCamera(-2.8 * aspect, 2.8 * aspect, 2.8, -2.8, 0.1, 100)
        : new THREE.PerspectiveCamera(42, aspect, 0.1, 100);
    camera.position.set(3.4, 2.1, 3.8);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enabled = interactive;
    controls.target.set(0, 0, 0);
    controls.update();
    controlsRef.current = controls;

    let rafId = 0;
    let needsRender = true;
    let disposed = false;

    const requestRender = () => {
      needsRender = true;
    };
    requestRenderRef.current = requestRender;

    const onControlChange = () => requestRender();
    controls.addEventListener('change', onControlChange);

    // Load or construct 3D Geometry
    const attachNormalizedModel = (group: THREE.Group, compMap?: Map<string, THREE.Object3D>) => {
      if (disposed) return;
      const box = new THREE.Box3().setFromObject(group);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const normScale = 2.4 / maxDim;
      group.scale.setScalar(normScale);
      group.position.sub(center.multiplyScalar(normScale));

      scene.add(group);
      modelRootRef.current = group;
      componentMapRef.current = compMap || new Map();
      requestRender();
    };

    if (spec.format === 'procedural' || !spec.fileUrl) {
      const built = buildPresentation3DSceneModel(spec.modelId);
      attachNormalizedModel(built.rootGroup, built.componentMeshes);
    } else if (spec.format === 'glb' || spec.format === 'gltf') {
      const loader = new GLTFLoader();
      loader.load(
        spec.fileUrl,
        (gltf) => attachNormalizedModel(gltf.scene),
        undefined,
        (err) => setLoadError(`Failed to load ${spec.format.toUpperCase()} asset: ${(err as any)?.message || 'parse error'}`)
      );
    } else if (spec.format === 'obj') {
      const loader = new OBJLoader();
      loader.load(
        spec.fileUrl,
        (objGroup) => attachNormalizedModel(objGroup),
        undefined,
        () => setLoadError('Failed to parse uploaded OBJ geometry.')
      );
    } else if (spec.format === 'stl') {
      const loader = new STLLoader();
      loader.load(
        spec.fileUrl,
        (geom) => {
          geom.computeVertexNormals();
          const mesh = new THREE.Mesh(
            geom,
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.4 })
          );
          const grp = new THREE.Group();
          grp.add(mesh);
          attachNormalizedModel(grp);
        },
        undefined,
        () => setLoadError('Failed to parse uploaded STL mesh.')
      );
    }

    // Raycast click & hover component highlight
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const handlePointer = (ev: MouseEvent, isClick: boolean) => {
      if (!modelRootRef.current || !cameraRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, cameraRef.current);
      const hits = raycaster.intersectObjects(modelRootRef.current.children, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData?.componentId) {
          obj = obj.parent;
        }
        const compId = obj?.userData?.componentId;
        if (compId) {
          if (isClick && onSelectComponent) {
            onSelectComponent(String(compId));
          } else if (!isClick) {
            setHoveredName(String(compId));
          }
          return;
        }
      }
      if (!isClick) setHoveredName(null);
    };

    const onClick = (e: MouseEvent) => handlePointer(e, true);
    const onMove = (e: MouseEvent) => handlePointer(e, false);
    if (interactive) {
      renderer.domElement.addEventListener('click', onClick);
      renderer.domElement.addEventListener('mousemove', onMove);
    }

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(200, entry.contentRect.width);
        const h = Math.max(150, entry.contentRect.height);
        renderer.setSize(w, h);
        if (camera instanceof THREE.PerspectiveCamera) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        } else if (camera instanceof THREE.OrthographicCamera) {
          const asp = w / h;
          camera.left = -2.8 * asp;
          camera.right = 2.8 * asp;
          camera.updateProjectionMatrix();
        }
        requestRender();
      }
    });
    ro.observe(container);

    let lastClock = performance.now();
    let kfElapsed = 0;

    const animate = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.1, (now - lastClock) / 1000);
      lastClock = now;

      if (spec.autoRotate && modelRootRef.current && !playingKeyframes) {
        modelRootRef.current.rotation.y += dt * 0.45;
        needsRender = true;
      }

      // Keyframe timeline playback
      if (playingKeyframes && spec.keyframes && spec.keyframes.length > 0 && modelRootRef.current) {
        const sorted = [...spec.keyframes].sort((a, b) => a.timeMs - b.timeMs);
        const totalMs = Math.max(1500, sorted[sorted.length - 1].timeMs + 500);
        kfElapsed = (kfElapsed + dt * 1000) % totalMs;
        let activeKf: Model3DKeyframe = sorted[0];
        for (const k of sorted) {
          if (k.timeMs <= kfElapsed) activeKf = k;
        }
        const targetRad = (activeKf.rotationYDeg * Math.PI) / 180;
        modelRootRef.current.rotation.y = THREE.MathUtils.damp(
          modelRootRef.current.rotation.y,
          targetRad,
          4,
          dt
        );
        camera.position.x = THREE.MathUtils.damp(camera.position.x, activeKf.cameraPos[0], 4, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, activeKf.cameraPos[1], 4, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, activeKf.cameraPos[2], 4, dt);
        needsRender = true;
      }

      if (controls.update()) {
        needsRender = true;
      }
      if (needsRender) {
        renderer.render(scene, camera);
        needsRender = false;
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('change', onControlChange);
      if (interactive) {
        renderer.domElement.removeEventListener('click', onClick);
        renderer.domElement.removeEventListener('mousemove', onMove);
      }
      controls.dispose();
      envTarget.dispose();
      pmrem.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
      renderer.dispose();
    };
  }, [spec.modelId, spec.format, spec.fileUrl, spec.cameraMode, spec.lightingPreset, interactive, playingKeyframes]);

  // Apply dynamic props without full scene rebuild: background, wireframe, exploded factor, hidden components, selection highlight
  useEffect(() => {
    const scene = sceneRef.current;
    const root = modelRootRef.current;
    if (scene && spec.backgroundHex) {
      scene.background = new THREE.Color(spec.backgroundHex);
    }
    if (root) {
      const hidden = new Set(spec.hiddenComponentIds || []);
      const factor = Math.max(0, Math.min(1, spec.explodeFactor || 0));
      root.traverse((obj) => {
        if (obj.userData?.basePos && obj.userData?.explodeDir) {
          const base = obj.userData.basePos as THREE.Vector3;
          const dir = obj.userData.explodeDir as THREE.Vector3;
          obj.position.copy(base).addScaledVector(dir, factor);
        }
        const cid = obj.userData?.componentId;
        if (cid && hidden.has(cid)) {
          obj.visible = false;
        } else if (cid) {
          obj.visible = true;
        }
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((mat: any) => {
            if (mat && 'wireframe' in mat) mat.wireframe = Boolean(spec.wireframe);
            if (mat && 'emissive' in mat) {
              const isSelected = Boolean(spec.selectedComponentId && cid === spec.selectedComponentId);
              mat.emissive.setHex(isSelected ? 0x0d9488 : 0x000000);
              mat.emissiveIntensity = isSelected ? 0.45 : 0;
            }
          });
        }
      });
    }
    requestRenderRef.current();
  }, [spec.backgroundHex, spec.wireframe, spec.explodeFactor, spec.selectedComponentId, spec.hiddenComponentIds]);

  // Snapshot trigger
  useEffect(() => {
    if (captureSignal <= 0) return;
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (renderer && scene && camera && onSnapshotCaptured) {
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL('image/png');
      onSnapshotCaptured(dataUrl);
    }
  }, [captureSignal]);

  // Camera reset trigger
  useEffect(() => {
    if (resetCameraSignal <= 0) return;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const root = modelRootRef.current;
    if (camera && controls) {
      camera.position.set(3.4, 2.1, 3.8);
      controls.target.set(0, 0, 0);
      controls.update();
    }
    if (root) {
      root.rotation.set(0, 0, 0);
    }
    requestRenderRef.current();
  }, [resetCameraSignal]);

  return (
    <div className={`relative overflow-hidden rounded-lg bg-slate-950 ${heightClass}`}>
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 p-4 text-center">
          <p className="text-xs text-rose-400">{loadError}</p>
        </div>
      )}
      <div className="pointer-events-none absolute top-2 left-2 flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-200 bg-slate-950/75 px-2 py-0.5 rounded border border-slate-700/70">
        <span>{spec.authenticityLabel === 'compendial-reference' ? 'Compendial Reference' : 'Conceptual 3D'}</span>
        <span>·</span>
        <span>{spec.format.toUpperCase()}</span>
        {hoveredName && (
          <>
            <span>·</span>
            <span className="text-teal-300">{hoveredName}</span>
          </>
        )}
      </div>
    </div>
  );
};
