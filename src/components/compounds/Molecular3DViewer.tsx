import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  Rotate3d,
  Play,
  Pause,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Camera,
  RefreshCw,
  Eye,
  Info,
  Sparkles,
  Layers,
  Check,
  Download,
  Box,
} from 'lucide-react';
import * as THREE from 'three';
import { EMBEDDED_3D_CONFORMERS, generateApproximate3DMolFromSmiles } from '../../data/embedded3DConformers';

export type Molecular3DStyle = 'ballAndStick' | 'spacefill' | 'stick' | 'wireframe';

interface Molecular3DViewerProps {
  compoundId: string;
  preferredName: string;
  pubChemCID?: number;
  smiles?: string;
  formula?: string;
  molecularWeight?: number;
  initialStyle?: Molecular3DStyle;
  height?: number | string;
  showControls?: boolean;
}

interface Atom3D {
  index: number;
  element: string;
  x: number;
  y: number;
  z: number;
  color: number;
  radius: number;
  mesh?: THREE.Mesh;
}

interface Bond3D {
  atom1: number;
  atom2: number;
  order: number;
}

// Standard CPK Color Mapping
const CPK_COLORS: Record<string, { hex: number; colorClass: string; name: string; radius: number }> = {
  C: { hex: 0x333333, colorClass: 'bg-neutral-800 text-white', name: 'Carbon', radius: 0.35 },
  H: { hex: 0xf5f5f5, colorClass: 'bg-neutral-100 text-neutral-800 border border-neutral-300', name: 'Hydrogen', radius: 0.2 },
  O: { hex: 0xe53e3e, colorClass: 'bg-red-500 text-white', name: 'Oxygen', radius: 0.3 },
  N: { hex: 0x3182ce, colorClass: 'bg-blue-600 text-white', name: 'Nitrogen', radius: 0.32 },
  S: { hex: 0xd69e2e, colorClass: 'bg-amber-400 text-neutral-900', name: 'Sulfur', radius: 0.38 },
  F: { hex: 0x38b2ac, colorClass: 'bg-teal-400 text-neutral-900', name: 'Fluorine', radius: 0.28 },
  Cl: { hex: 0x38a169, colorClass: 'bg-green-600 text-white', name: 'Chlorine', radius: 0.38 },
  Br: { hex: 0x9c4221, colorClass: 'bg-amber-800 text-white', name: 'Bromine', radius: 0.42 },
  I: { hex: 0x805ad5, colorClass: 'bg-purple-600 text-white', name: 'Iodine', radius: 0.45 },
  P: { hex: 0xdd6b20, colorClass: 'bg-orange-500 text-white', name: 'Phosphorus', radius: 0.36 },
};

function parseMolCoordinates(molString: string): { atoms: Atom3D[]; bonds: Bond3D[] } {
  const lines = molString.split('\n');
  const atoms: Atom3D[] = [];
  const bonds: Bond3D[] = [];

  let headerPassed = false;
  let countsFound = false;
  let atomCount = 0;
  let bondCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes('V2000')) {
      countsFound = true;
      const parts = line.trim().split(/\s+/);
      atomCount = parseInt(parts[0], 10) || 0;
      bondCount = parseInt(parts[1], 10) || 0;

      // Parse atoms
      for (let a = 1; a <= atomCount && i + a < lines.length; a++) {
        const atomLine = lines[i + a];
        const trimmed = atomLine.trim();
        if (!trimmed || trimmed.startsWith('M  END')) break;

        const tokens = trimmed.split(/\s+/);
        if (tokens.length >= 4) {
          const x = parseFloat(tokens[0]) || 0;
          const y = parseFloat(tokens[1]) || 0;
          const z = parseFloat(tokens[2]) || 0;
          const el = tokens[3].replace(/[^a-zA-Z]/g, '');

          const cpk = CPK_COLORS[el] || { hex: 0xec4899, radius: 0.3 };
          atoms.push({
            index: atoms.length,
            element: el,
            x,
            y,
            z,
            color: cpk.hex,
            radius: cpk.radius,
          });
        }
      }

      // Parse bonds
      const bondStart = i + atomCount + 1;
      for (let b = 0; b < bondCount && bondStart + b < lines.length; b++) {
        const bondLine = lines[bondStart + b];
        const tokens = bondLine.trim().split(/\s+/);
        if (tokens.length >= 2) {
          const a1 = parseInt(tokens[0], 10) - 1;
          const a2 = parseInt(tokens[1], 10) - 1;
          const order = parseInt(tokens[2], 10) || 1;
          if (a1 >= 0 && a2 >= 0 && a1 < atoms.length && a2 < atoms.length) {
            bonds.push({ atom1: a1, atom2: a2, order });
          }
        }
      }
      break;
    }
  }

  // Fallback center of mass normalization
  if (atoms.length > 0) {
    let cx = 0,
      cy = 0,
      cz = 0;
    for (const a of atoms) {
      cx += a.x;
      cy += a.y;
      cz += a.z;
    }
    cx /= atoms.length;
    cy /= atoms.length;
    cz /= atoms.length;

    for (const a of atoms) {
      a.x -= cx;
      a.y -= cy;
      a.z -= cz;
    }
  }

  return { atoms, bonds };
}

export const Molecular3DViewer: React.FC<Molecular3DViewerProps> = ({
  compoundId,
  preferredName,
  pubChemCID,
  smiles,
  formula,
  molecularWeight,
  initialStyle = 'ballAndStick',
  height = 420,
  showControls = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [style, setStyle] = useState<Molecular3DStyle>(initialStyle);
  const [isSpinning, setIsSpinning] = useState(true);
  const [spinSpeed, setSpinSpeed] = useState(1.0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dataSource, setDataSource] = useState<'embedded' | 'pubchem' | 'generated'>('embedded');
  const [showSurface, setShowSurface] = useState(false);
  const [darkBackground, setDarkBackground] = useState(false);
  const [selectedAtom, setSelectedAtom] = useState<Atom3D | null>(null);
  const [hoveredAtom, setHoveredAtom] = useState<Atom3D | null>(null);

  // Scene Refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const moleculeGroupRef = useRef<THREE.Group | null>(null);
  const surfaceGroupRef = useRef<THREE.Mesh | null>(null);
  const animFrameRef = useRef<number | null>(null);

  // Molecular Model Data
  const [modelData, setModelData] = useState<{ atoms: Atom3D[]; bonds: Bond3D[] }>({
    atoms: [],
    bonds: [],
  });

  // Calculate Element Statistics
  const elementStats = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of modelData.atoms) {
      counts[a.element] = (counts[a.element] || 0) + 1;
    }
    return Object.entries(counts).map(([el, count]) => ({
      element: el,
      count,
      ...(CPK_COLORS[el] || { hex: 0x999999, colorClass: 'bg-neutral-600 text-white', name: el }),
    }));
  }, [modelData.atoms]);

  // Load Conformer
  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);

    async function load3DStructure() {
      // 1. Check embedded conformers
      if (EMBEDDED_3D_CONFORMERS[compoundId]) {
        if (isMounted) {
          const parsed = parseMolCoordinates(EMBEDDED_3D_CONFORMERS[compoundId]);
          setModelData(parsed);
          setDataSource('embedded');
          setLoading(false);
        }
        return;
      }

      // 2. Fetch from PubChem PUG REST
      if (pubChemCID || preferredName) {
        try {
          const url = pubChemCID
            ? `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${pubChemCID}/SDF?record_type=3d`
            : `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(preferredName)}/SDF?record_type=3d`;

          const res = await fetch(url);
          if (res.ok) {
            const sdfText = await res.text();
            if (sdfText && sdfText.includes('V2000')) {
              if (isMounted) {
                const parsed = parseMolCoordinates(sdfText);
                setModelData(parsed);
                setDataSource('pubchem');
                setLoading(false);
                return;
              }
            }
          }
        } catch (fetchErr) {
          console.warn('PubChem 3D fetch notice:', fetchErr);
        }
      }

      // 3. Fallback: Generate Approximate 3D Geometry from SMILES
      if (smiles) {
        const mol = generateApproximate3DMolFromSmiles(preferredName, smiles);
        const parsed = parseMolCoordinates(mol);
        if (isMounted) {
          setModelData(parsed);
          setDataSource('generated');
          setLoading(false);
        }
        return;
      }

      if (isMounted) {
        setError('3D Conformer not available for this compound.');
        setLoading(false);
      }
    }

    load3DStructure();

    return () => {
      isMounted = false;
    };
  }, [compoundId, pubChemCID, preferredName, smiles]);

  // Setup Three.js WebGL Scene
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current || modelData.atoms.length === 0) return;

    const canvas = canvasRef.current;
    const container = containerRef.current;
    const width = container.clientWidth || 600;
    const heightVal = typeof height === 'number' ? height : container.clientHeight || 420;

    // Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(darkBackground ? 0x0f172a : 0xf8fafc);

    // Camera
    const camera = new THREE.PerspectiveCamera(45, width / heightVal, 0.1, 1000);
    cameraRef.current = camera;
    camera.position.z = 18;

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(width, heightVal);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    rendererRef.current = renderer;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight1.position.set(10, 15, 20);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xffffff, 0.4);
    dirLight2.position.set(-10, -10, -10);
    scene.add(dirLight2);

    // Molecule Group
    const molGroup = new THREE.Group();
    moleculeGroupRef.current = molGroup;
    scene.add(molGroup);

    // Build Meshes based on style
    rebuildMolecularMeshes(molGroup, modelData, style, showSurface);

    // Interaction Variables (Mouse Drag / Touch)
    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const handleMouseDown = (e: MouseEvent) => {
      isDragging = true;
      previousMousePosition = { x: e.clientX, y: e.clientY };
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) {
        // Raycasting for hover tooltip
        const rect = canvas.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObjects(molGroup.children);
        if (intersects.length > 0) {
          const hit = intersects[0].object.userData.atom as Atom3D | undefined;
          if (hit) setHoveredAtom(hit);
          else setHoveredAtom(null);
        } else {
          setHoveredAtom(null);
        }
        return;
      }

      const deltaX = e.clientX - previousMousePosition.x;
      const deltaY = e.clientY - previousMousePosition.y;

      molGroup.rotation.y += deltaX * 0.008;
      molGroup.rotation.x += deltaY * 0.008;

      previousMousePosition = { x: e.clientX, y: e.clientY };
    };

    const handleMouseUp = () => {
      isDragging = false;
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      camera.position.z = THREE.MathUtils.clamp(camera.position.z + e.deltaY * 0.02, 6, 45);
    };

    const handleClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(molGroup.children);
      if (intersects.length > 0) {
        const hit = intersects[0].object.userData.atom as Atom3D | undefined;
        if (hit) setSelectedAtom(hit);
      }
    };

    // Touch Support
    let touchStartDist = 0;
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        isDragging = true;
        previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else if (e.touches.length === 2) {
        touchStartDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1 && isDragging) {
        const deltaX = e.touches[0].clientX - previousMousePosition.x;
        const deltaY = e.touches[0].clientY - previousMousePosition.y;
        molGroup.rotation.y += deltaX * 0.01;
        molGroup.rotation.x += deltaY * 0.01;
        previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else if (e.touches.length === 2) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const factor = (touchStartDist - dist) * 0.05;
        camera.position.z = THREE.MathUtils.clamp(camera.position.z + factor, 6, 45);
        touchStartDist = dist;
      }
    };

    const handleTouchEnd = () => {
      isDragging = false;
    };

    canvas.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    canvas.addEventListener('click', handleClick);
    canvas.addEventListener('touchstart', handleTouchStart);
    canvas.addEventListener('touchmove', handleTouchMove);
    canvas.addEventListener('touchend', handleTouchEnd);

    // Animation Loop
    const animate = () => {
      if (isSpinning && !isDragging) {
        molGroup.rotation.y += 0.005 * spinSpeed;
        molGroup.rotation.x += 0.002 * spinSpeed;
      }
      renderer.render(scene, camera);
      animFrameRef.current = requestAnimationFrame(animate);
    };
    animFrameRef.current = requestAnimationFrame(animate);

    // Resize Handler
    const handleResize = () => {
      if (!containerRef.current) return;
      const newWidth = containerRef.current.clientWidth;
      const newHeight = typeof height === 'number' ? height : containerRef.current.clientHeight || 420;
      camera.aspect = newWidth / newHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(newWidth, newHeight);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      canvas.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('wheel', handleWheel);
      canvas.removeEventListener('click', handleClick);
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, [modelData, style, isSpinning, spinSpeed, darkBackground, height, showSurface]);

  // Helper: Rebuild Molecular 3D Meshes
  function rebuildMolecularMeshes(
    group: THREE.Group,
    data: { atoms: Atom3D[]; bonds: Bond3D[] },
    renderingStyle: Molecular3DStyle,
    surface: boolean
  ) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }

    const sphereGeom = new THREE.SphereGeometry(1, 32, 32);

    // Scale factors per style
    let atomScale = 1.0;
    let bondRadius = 0.08;
    let showBonds = true;

    if (renderingStyle === 'spacefill') {
      atomScale = 2.4;
      showBonds = false;
    } else if (renderingStyle === 'stick') {
      atomScale = 0.45;
      bondRadius = 0.16;
      showBonds = true;
    } else if (renderingStyle === 'wireframe') {
      atomScale = 0.2;
      bondRadius = 0.03;
      showBonds = true;
    } else {
      // ballAndStick
      atomScale = 1.1;
      bondRadius = 0.09;
      showBonds = true;
    }

    // 1. Render Atoms
    for (const atom of data.atoms) {
      const mat = new THREE.MeshStandardMaterial({
        color: atom.color,
        roughness: 0.25,
        metalness: 0.1,
      });

      const mesh = new THREE.Mesh(sphereGeom, mat);
      const rad = atom.radius * atomScale;
      mesh.scale.set(rad, rad, rad);
      mesh.position.set(atom.x, atom.y, atom.z);
      mesh.userData = { atom };
      group.add(mesh);
    }

    // 2. Render Bonds
    if (showBonds && data.bonds.length > 0) {
      for (const bond of data.bonds) {
        const a1 = data.atoms[bond.atom1];
        const a2 = data.atoms[bond.atom2];
        if (!a1 || !a2) continue;

        const p1 = new THREE.Vector3(a1.x, a1.y, a1.z);
        const p2 = new THREE.Vector3(a2.x, a2.y, a2.z);
        const distance = p1.distanceTo(p2);
        const midPoint = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);

        // Cylinder for bond
        const cylinderGeom = new THREE.CylinderGeometry(bondRadius, bondRadius, distance, 16);
        const bondMat = new THREE.MeshStandardMaterial({
          color: 0xcccccc,
          roughness: 0.4,
          metalness: 0.1,
        });

        const cylinder = new THREE.Mesh(cylinderGeom, bondMat);
        cylinder.position.copy(midPoint);

        // Orient cylinder along p1 -> p2
        const orientation = new THREE.Matrix4();
        const up = new THREE.Vector3(0, 1, 0);
        const direction = new THREE.Vector3().subVectors(p2, p1).normalize();
        orientation.lookAt(p1, p2, up);
        orientation.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
        cylinder.quaternion.setFromRotationMatrix(orientation);

        group.add(cylinder);
      }
    }

    // 3. Optional Surface Overlay
    if (surface && data.atoms.length > 0) {
      const surfaceGroup = new THREE.Group();
      const surfGeom = new THREE.SphereGeometry(1, 16, 16);
      const surfMat = new THREE.MeshPhysicalMaterial({
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.22,
        roughness: 0.1,
        transmission: 0.6,
      });

      for (const atom of data.atoms) {
        const surfMesh = new THREE.Mesh(surfGeom, surfMat);
        const surfRad = atom.radius * 2.8;
        surfMesh.scale.set(surfRad, surfRad, surfRad);
        surfMesh.position.set(atom.x, atom.y, atom.z);
        surfaceGroup.add(surfMesh);
      }
      group.add(surfaceGroup);
    }
  }

  // Camera Controls
  const handleZoom = (delta: number) => {
    if (!cameraRef.current) return;
    cameraRef.current.position.z = THREE.MathUtils.clamp(
      cameraRef.current.position.z + delta,
      6,
      45
    );
  };

  const handleResetCamera = () => {
    if (!cameraRef.current || !moleculeGroupRef.current) return;
    cameraRef.current.position.set(0, 0, 18);
    moleculeGroupRef.current.rotation.set(0, 0, 0);
  };

  const handleDownloadSnapshot = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `${preferredName.replace(/\s+/g, '_')}_3D_Structure.png`;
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

  return (
    <div
      id={`3d-viewer-container-${compoundId}`}
      ref={containerRef}
      className={`relative w-full rounded-2xl overflow-hidden transition-all duration-300 border border-neutral-200 dark:border-neutral-800 ${
        darkBackground ? 'bg-neutral-950 text-white' : 'bg-slate-50/80 text-neutral-900'
      } ${isFullscreen ? 'fixed inset-0 z-50 rounded-none h-screen' : ''}`}
      style={{ height: isFullscreen ? '100vh' : height }}
    >
      {/* 3D WebGL Canvas */}
      <canvas
        ref={canvasRef}
        id={`molecular-3d-canvas-${compoundId}`}
        className="w-full h-full cursor-grab active:cursor-grabbing block"
      />

      {/* Top Header Overlay */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
        <div className="flex items-center space-x-2 pointer-events-auto">
          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-600/90 text-white shadow-sm backdrop-blur-md">
            <Rotate3d className="w-3.5 h-3.5 mr-1" />
            3D Molecular Conformer
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-white/80 dark:bg-neutral-800/80 text-neutral-600 dark:text-neutral-300 backdrop-blur-sm border border-neutral-200 dark:border-neutral-700">
            {dataSource === 'embedded'
              ? '⚡ Verified Conformer'
              : dataSource === 'pubchem'
              ? '🌐 PubChem 3D PUG REST'
              : '🧪 3D Coordinate Engine'}
          </span>
        </div>

        {/* Style Selector Pills */}
        <div className="flex items-center space-x-1 p-1 rounded-lg bg-white/90 dark:bg-neutral-800/90 shadow-sm border border-neutral-200 dark:border-neutral-700 pointer-events-auto backdrop-blur-md">
          <button
            id={`btn-style-ballstick-${compoundId}`}
            onClick={() => setStyle('ballAndStick')}
            title="Ball & Stick Representation"
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
              style === 'ballAndStick'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700'
            }`}
          >
            Ball & Stick
          </button>
          <button
            id={`btn-style-spacefill-${compoundId}`}
            onClick={() => setStyle('spacefill')}
            title="Space-Filling (CPK Van der Waals)"
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
              style === 'spacefill'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700'
            }`}
          >
            Space-Fill (CPK)
          </button>
          <button
            id={`btn-style-stick-${compoundId}`}
            onClick={() => setStyle('stick')}
            title="Licorice / Stick"
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
              style === 'stick'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700'
            }`}
          >
            Stick
          </button>
          <button
            id={`btn-style-wireframe-${compoundId}`}
            onClick={() => setStyle('wireframe')}
            title="Wireframe"
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
              style === 'wireframe'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700'
            }`}
          >
            Wireframe
          </button>
        </div>
      </div>

      {/* Hover / Selected Atom Card */}
      {(hoveredAtom || selectedAtom) && (
        <div className="absolute top-14 left-3 p-2.5 rounded-xl bg-white/95 dark:bg-neutral-900/95 shadow-lg border border-neutral-200 dark:border-neutral-800 text-xs backdrop-blur-md max-w-xs animate-in fade-in">
          <div className="flex items-center space-x-2 mb-1">
            <span
              className={`w-4 h-4 rounded-full flex items-center justify-center font-bold text-[10px] ${
                CPK_COLORS[hoveredAtom?.element || selectedAtom?.element || 'C']?.colorClass
              }`}
            >
              {hoveredAtom?.element || selectedAtom?.element}
            </span>
            <span className="font-semibold text-neutral-800 dark:text-neutral-100">
              {CPK_COLORS[hoveredAtom?.element || selectedAtom?.element || 'C']?.name || 'Atom'} (
              {hoveredAtom?.element || selectedAtom?.element})
            </span>
            <span className="text-[10px] text-neutral-400 font-mono">
              #{hoveredAtom?.index ?? selectedAtom?.index}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1 font-mono text-[10px] text-neutral-600 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 p-1.5 rounded-md">
            <div>X: {(hoveredAtom?.x ?? selectedAtom?.x ?? 0).toFixed(2)} Å</div>
            <div>Y: {(hoveredAtom?.y ?? selectedAtom?.y ?? 0).toFixed(2)} Å</div>
            <div>Z: {(hoveredAtom?.z ?? selectedAtom?.z ?? 0).toFixed(2)} Å</div>
          </div>
        </div>
      )}

      {/* Floating Bottom Left: Element Legend */}
      <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-white/80 dark:bg-neutral-900/80 shadow-sm border border-neutral-200 dark:border-neutral-800 backdrop-blur-md max-w-md">
        <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 px-1">
          Elements:
        </span>
        {elementStats.map((item) => (
          <span
            key={item.element}
            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium font-mono ${item.colorClass}`}
            title={`${item.name} (${item.count} atoms)`}
          >
            {item.element} <span className="ml-1 opacity-75 font-sans">×{item.count}</span>
          </span>
        ))}
      </div>

      {/* Floating Bottom Right: Interactive Controls */}
      {showControls && (
        <div className="absolute bottom-3 right-3 flex items-center space-x-1.5 p-1 rounded-xl bg-white/90 dark:bg-neutral-900/90 shadow-md border border-neutral-200 dark:border-neutral-800 backdrop-blur-md">
          {/* Auto Spin Toggle */}
          <button
            id={`btn-spin-toggle-${compoundId}`}
            onClick={() => setIsSpinning(!isSpinning)}
            title={isSpinning ? 'Pause Auto-Rotation' : 'Start Auto-Rotation'}
            className={`p-1.5 rounded-lg transition-colors ${
              isSpinning
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            {isSpinning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          {/* Surface Overlay */}
          <button
            id={`btn-surface-toggle-${compoundId}`}
            onClick={() => setShowSurface(!showSurface)}
            title={showSurface ? 'Hide Molecular Surface' : 'Show Molecular Surface'}
            className={`p-1.5 rounded-lg transition-colors ${
              showSurface
                ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            <Layers className="w-4 h-4" />
          </button>

          {/* Zoom In */}
          <button
            id={`btn-zoom-in-${compoundId}`}
            onClick={() => handleZoom(-2)}
            title="Zoom In"
            className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          {/* Zoom Out */}
          <button
            id={`btn-zoom-out-${compoundId}`}
            onClick={() => handleZoom(2)}
            title="Zoom Out"
            className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          {/* Reset View */}
          <button
            id={`btn-reset-view-${compoundId}`}
            onClick={handleResetCamera}
            title="Reset Camera & Angle"
            className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* Dark / Light Canvas Background */}
          <button
            id={`btn-theme-bg-${compoundId}`}
            onClick={() => setDarkBackground(!darkBackground)}
            title={darkBackground ? 'Switch to Light Stage' : 'Switch to Dark Stage'}
            className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <Box className="w-4 h-4" />
          </button>

          {/* Snapshot PNG */}
          <button
            id={`btn-snapshot-png-${compoundId}`}
            onClick={handleDownloadSnapshot}
            title="Download High-Res 3D Image"
            className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <Download className="w-4 h-4" />
          </button>

          {/* Fullscreen */}
          <button
            id={`btn-fullscreen-${compoundId}`}
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      )}

      {/* Loading Indicator */}
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/70 dark:bg-neutral-900/70 backdrop-blur-xs">
          <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mb-2" />
          <p className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
            Rendering 3D Conformer...
          </p>
        </div>
      )}
    </div>
  );
};
