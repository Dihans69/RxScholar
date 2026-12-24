import { EquipmentItem3D, EquipmentCategory, VirtualExperimentRun } from '../types/equipment3d';
import { PHARMACEUTICS_EQUIPMENT } from './equipment/pharmaceuticsData';
import { ANALYSIS_EQUIPMENT } from './equipment/analysisData';
import { OTHER_CATEGORIES_EQUIPMENT } from './equipment/otherCategoriesData';
import { EXPANDED_LIBRARY_EQUIPMENT } from './equipment/expandedLibraryData';
import { EXPANDED_LIBRARY_EQUIPMENT_2 } from './equipment/expandedLibraryData2';
import { ENGINEERING_AND_NANOTECH_EQUIPMENT } from './equipment/engineeringAndNanotechData';

export const ALL_3D_EQUIPMENT: EquipmentItem3D[] = [
  ...PHARMACEUTICS_EQUIPMENT,
  ...ANALYSIS_EQUIPMENT,
  ...OTHER_CATEGORIES_EQUIPMENT,
  ...EXPANDED_LIBRARY_EQUIPMENT,
  ...EXPANDED_LIBRARY_EQUIPMENT_2,
  ...ENGINEERING_AND_NANOTECH_EQUIPMENT,
];

function countCategory(cat: EquipmentCategory): number {
  return ALL_3D_EQUIPMENT.filter((e) => e.category === cat).length;
}

export const EQUIPMENT_CATEGORIES_META: {
  id: EquipmentCategory;
  name: string;
  badge: string;
  icon: string;
  count: number;
  description: string;
  featuredExamples: string[];
}[] = [
  {
    id: 'pharmaceutics',
    name: 'Pharmaceutics & Formulation',
    badge: 'Solid & Semi-Solid',
    icon: '💊',
    count: countCategory('pharmaceutics'),
    description:
      'Rotary and single-punch tablet presses, capsule fillers, rapid mixer granulators, fluid bed dryers, spray dryers, and coating pans.',
    featuredExamples: ['Rotary Tablet Press', 'Rapid Mixer Granulator', 'Fluid Bed Dryer', 'Spray Dryer'],
  },
  {
    id: 'analysis',
    name: 'Pharmaceutical Analysis',
    badge: 'QC & Spectroscopy',
    icon: '🔬',
    count: countCategory('analysis'),
    description:
      'HPLC/UHPLC gradient chromatographs, double-beam UV-Vis spectrophotometers, FTIR, gas chromatography, and compendial optical instruments.',
    featuredExamples: ['HPLC / UHPLC System', 'UV-Visible Spectrophotometer'],
  },
  {
    id: 'pharmacology',
    name: 'Pharmacology & Bioassay',
    badge: 'In-Vitro Pharmacodynamics',
    icon: '🫀',
    count: countCategory('pharmacology'),
    description:
      'Isolated organ tissue baths, physiological transducers, bioassay baths, and recording stations.',
    featuredExamples: ['Isolated Organ Bath System'],
  },
  {
    id: 'microbiology',
    name: 'Microbiology & Sterility',
    badge: 'Sterilization',
    icon: '🧫',
    count: countCategory('microbiology'),
    description:
      'Horizontal saturated steam autoclaves, biohazard autoclaves, sterility testing isolators, and incubators.',
    featuredExamples: ['Steam Autoclave Sterilizer'],
  },
  {
    id: 'biotech',
    name: 'Biotechnology & Biopharmaceutics',
    badge: 'Bioreactors & Permeation',
    icon: '🧬',
    count: countCategory('biotech'),
    description:
      'Stirred-tank bioreactors/fermenters, USP <1724> Franz diffusion cells, and upstream bioprocessing vessels.',
    featuredExamples: ['Lab Bioreactor / Fermenter', 'Franz Diffusion Cell'],
  },
  {
    id: 'pharmacognosy',
    name: 'Pharmacognosy & Natural Products',
    badge: 'Phytochemistry',
    icon: '🌿',
    count: countCategory('pharmacognosy'),
    description:
      'Soxhlet continuous extractors, Clevenger hydrodistillation apparatus, and herbal extraction units.',
    featuredExamples: ['Soxhlet Continuous Extractor'],
  },
  {
    id: 'industrial',
    name: 'Industrial Pharmacy & GMP Plant',
    badge: 'GMP Commercial Plant',
    icon: '🏭',
    count: countCategory('industrial'),
    description:
      'Sanitary ASME BPE 316L compounding vessels, jacketed reactors, and large-scale manufacturing plant assets.',
    featuredExamples: ['Industrial Jacketed Mixing Tank'],
  },
  {
    id: 'qc-testing',
    name: 'Quality Control & Physical Testing',
    badge: 'USP Compendial',
    icon: '⚖️',
    count: countCategory('qc-testing'),
    description:
      'Tablet hardness testers, Roche friabilators, USP <701> disintegration testers, and USP <711> dissolution apparatus.',
    featuredExamples: ['Tablet Hardness Tester', 'Roche Friability Tester', 'USP Disintegration Tester'],
  },
  {
    id: 'nanotech',
    name: 'Nanotechnology & Formulation',
    badge: 'Sub-Micron Delivery',
    icon: '⚛️',
    count: countCategory('nanotech'),
    description:
      'High-pressure homogenizers, liposome/LNP sizing reactors, and nanoscale particle engineering systems.',
    featuredExamples: ['High-Pressure Homogenizer'],
  },
  {
    id: 'engineering',
    name: 'Chemical & Process Engineering',
    badge: 'ASME BPE Utilities',
    icon: '⚙️',
    count: countCategory('engineering'),
    description:
      'Double-tube-sheet sanitary heat exchangers, pure steam loops, and pharmaceutical unit operation reactors.',
    featuredExamples: ['Double-Tube-Sheet Heat Exchanger'],
  },
  {
    id: 'general-lab',
    name: 'General Laboratory Apparatus',
    badge: 'Preparatory Lab',
    icon: '🧪',
    count: countCategory('general-lab'),
    description:
      'Vacuum rotary evaporators, hot plates, precision balances, and everyday synthesis/preparatory glassware.',
    featuredExamples: ['Vacuum Rotary Evaporator'],
  },
  {
    id: 'packaging',
    name: 'Pharmaceutical Packaging',
    badge: 'Blister & Bottling',
    icon: '📦',
    count: countCategory('packaging'),
    description:
      'Automated thermoforming blister packing lines, sealing rollers, and high-speed vision inspection stations.',
    featuredExamples: ['Rotary Blister Packing Machine'],
  },
  {
    id: 'cleanroom',
    name: 'Cleanroom & GMP Containment',
    badge: 'Aseptic ISO 5',
    icon: '🛡️',
    count: countCategory('cleanroom'),
    description:
      'Class II Type A2 biosafety cabinets, laminar air flow hoods, and terminal HEPA containment equipment.',
    featuredExamples: ['Biosafety Cabinet Class II Type A2'],
  },
];

export const VIRTUAL_PRACTICAL_EXPERIMENTS: VirtualExperimentRun[] = [
  // 1. TABLET HARDNESS TESTING
  {
    id: 'exp-tablet-hardness',
    title: 'USP <1217> Tablet Breaking Force (Hardness) Calibration Study',
    apparatusId: 'tablet-hardness-tester',
    apparatusName: 'Automatic Tablet Hardness Tester',
    practicalCategory: 'Quality Control & Physical Testing',
    objective:
      'Measure diametral crushing strength (Newtons / kp) across varying main compression forces and punch dwell speeds to avoid capping and ensure adequate dissolution.',
    pharmacopoeiaGuideline:
      'USP <1217> Breaking Force: Typical immediate-release tablets target 40–120 N (4–12 kp) without lamination or prolonged disintegration.',
    steps: [
      'Zero load cell and clean stationary anvil.',
      'Place tablet diametrically between stationary anvil and motorized crushing jaw.',
      'Select constant platen travel rate and record peak breaking force in Newtons (N).',
      'Inspect fractured faces for capping or lamination.',
    ],
    parameters: [
      { id: 'compressionForce', name: 'Main Compression Force', unit: 'kN', defaultValue: 18, min: 5, max: 40, step: 1 },
      { id: 'turretSpeed', name: 'Press Speed (Dwell Factor)', unit: 'RPM', defaultValue: 30, min: 15, max: 70, step: 5 },
      { id: 'lubricantPct', name: 'Magnesium Stearate Concentration', unit: '% w/w', defaultValue: 1.0, min: 0.25, max: 2.5, step: 0.25 },
    ],
    sampleIntervalsMinutes: [1, 2, 3, 4, 5, 6],
    runSimulation: (params) => {
      const force = Number(params.compressionForce) || 18;
      const speed = Number(params.turretSpeed) || 30;
      const lub = Number(params.lubricantPct) || 1.0;

      const dwellBonus = 1 - Math.max(0, (speed - 25) * 0.006);
      const lubPenalty = Math.max(0.55, 1 - (lub - 0.5) * 0.16);
      const meanHardnessN = Math.round(force * 5.2 * dwellBonus * lubPenalty);

      const chartData = [1, 2, 3, 4, 5, 6].map((unit) => {
        const variance = Math.round(((unit % 3) - 1) * 3);
        return { timeMin: unit, value: Math.max(12, meanHardnessN + variance), label: `Tab #${unit}` };
      });

      const pass = meanHardnessN >= 45 && meanHardnessN <= 135;
      return {
        chartData,
        metricResult: `Mean Breaking Force: ${meanHardnessN} N (${(meanHardnessN / 9.80665).toFixed(1)} kp)`,
        passFailStatus: pass ? 'PASS' : 'FAIL',
        scientificAssessment: pass
          ? `Tablet mechanical strength (${meanHardnessN} N) sits comfortably within target handling range (45–135 N). Adequate interparticulate bonding without over-lubrication.`
          : meanHardnessN < 45
          ? `Insufficient breaking force (${meanHardnessN} N < 45 N). Over-lubrication with magnesium stearate or inadequate compression force impairs plastic interparticulate bonding.`
          : `Excessively hard compact (${meanHardnessN} N > 135 N). High density may retard fluid ingress and fail disintegration/dissolution criteria.`,
        notes: 'Illustrative educational model based on Ryshkewitch-Duckworth compaction porosity principles. Not real lab instrument readings.',
      };
    },
  },

  // 2. FRIABILITY TESTING
  {
    id: 'exp-tablet-friability',
    title: 'USP <1216> Tablet Friability & Mechanical Abrasion Testing',
    apparatusId: 'friability-tester',
    apparatusName: 'Roche Friabilator Dual-Drum Tester',
    practicalCategory: 'Quality Control & Physical Testing',
    objective:
      'Determine percentage weight loss of compressed tablets under standardized tumbling abrasion (100 rotations at 25 RPM).',
    pharmacopoeiaGuideline:
      'USP <1216> Specification: Maximum permissible weight loss is NMT 1.0%. Zero cracked, cleaved, or broken tablets permitted.',
    steps: [
      'Dedust and accurately weigh 6.5 g (or 10–20 tablets) initial weight W1.',
      'Load into clean acrylic drum and run 100 revolutions at 25 ± 1 RPM.',
      'Dedust recovered tablets, inspect for capping/cracking, and weigh W2.',
      'Calculate % Friability = [(W1 - W2) / W1] × 100.',
    ],
    parameters: [
      { id: 'compressionForce', name: 'Tablet Press Compression Force', unit: 'kN', defaultValue: 25, min: 10, max: 55, step: 5 },
      { id: 'binderContent', name: 'PVP K-30 Binder Concentration', unit: '% w/w', defaultValue: 3.5, min: 0.5, max: 6.0, step: 0.5 },
      { id: 'moistureLOD', name: 'Granulate Loss on Drying (LOD)', unit: '%', defaultValue: 2.2, min: 0.5, max: 5.0, step: 0.5 },
    ],
    sampleIntervalsMinutes: [25, 50, 75, 100],
    runSimulation: (params) => {
      const force = Number(params.compressionForce) || 25;
      const binder = Number(params.binderContent) || 3.5;
      const lod = Number(params.moistureLOD) || 2.2;

      let rawLoss = 2.4 - force * 0.035 - binder * 0.25;
      if (lod < 1.0) rawLoss += 0.6;
      if (lod > 4.0) rawLoss += 0.4;

      const finalLossPct = Math.max(0.08, Math.min(3.5, Math.round(rawLoss * 100) / 100));
      const pass = finalLossPct <= 1.0;

      const chartData = [
        { timeMin: 0, value: 0.0, label: '0 Revs' },
        { timeMin: 25, value: Math.round(finalLossPct * 0.28 * 100) / 100, label: '25 Revs' },
        { timeMin: 50, value: Math.round(finalLossPct * 0.58 * 100) / 100, label: '50 Revs' },
        { timeMin: 75, value: Math.round(finalLossPct * 0.82 * 100) / 100, label: '75 Revs' },
        { timeMin: 100, value: finalLossPct, label: '100 Revs' },
      ];

      return {
        chartData,
        metricResult: `${finalLossPct}% Total Weight Loss (100 Rotations)`,
        passFailStatus: pass ? 'PASS' : 'FAIL',
        scientificAssessment: pass
          ? `Passes USP <1216> (Weight loss ${finalLossPct}% ≤ 1.0%). Solid compact possesses sufficient plastic bonding without friable edges.`
          : `Fails USP <1216> (Weight loss ${finalLossPct}% > 1.0%). High mechanical attrition; increase main compression force or binder level.`,
        notes: 'Illustrative educational compaction attrition model. Does not replace laboratory balance weighing.',
      };
    },
  },

  // 3. DISINTEGRATION TESTING
  {
    id: 'exp-disintegration-test',
    title: 'USP <701> Uncoated Tablet Disintegration Time Assay',
    apparatusId: 'disintegration-apparatus',
    apparatusName: 'USP <701> Six-Tube Disintegration Tester',
    practicalCategory: 'Quality Control & Physical Testing',
    objective:
      'Assess complete tablet breakup time through #10 stainless mesh under 37°C immersion and vertical basket oscillation.',
    pharmacopoeiaGuideline:
      'USP <701> Compendial Criterion: Uncoated immediate-release tablets must fully disintegrate within 15 minutes (or monograph limit, e.g., 30 min).',
    steps: [
      'Equilibrate purified water immersion beaker to 37.0 ± 2.0°C.',
      'Place 1 tablet in each of the 6 basket tubes.',
      'Oscillate vertically at 29–32 cycles/min and record when zero palpable core remains on #10 mesh.',
    ],
    parameters: [
      { id: 'temperature', name: 'Immersion Medium Temp', unit: '°C', defaultValue: 37.0, min: 25.0, max: 42.0, step: 0.5 },
      { id: 'disintegrantPct', name: 'Croscarmellose Sodium Level', unit: '% w/w', defaultValue: 3.0, min: 0.0, max: 6.0, step: 0.5 },
      { id: 'tabletHardness', name: 'Tablet Hardness', unit: 'N', defaultValue: 75, min: 30, max: 180, step: 10 },
    ],
    sampleIntervalsMinutes: [1, 2, 3, 4, 5, 6],
    runSimulation: (params) => {
      const temp = Number(params.temperature) || 37.0;
      const dis = Number(params.disintegrantPct) || 3.0;
      const hard = Number(params.tabletHardness) || 75;

      const baseMinutes = (hard / 18) * (37 / Math.max(20, temp)) / Math.max(0.35, 0.4 + dis * 0.35);
      const disintMin = Math.round(Math.max(1.2, Math.min(35, baseMinutes)) * 10) / 10;
      const pass = disintMin <= 15.0 && Math.abs(temp - 37) <= 2.0;

      const chartData = [1, 2, 3, 4, 5, 6].map((idx) => ({
        timeMin: idx,
        value: Math.round((disintMin + ((idx % 2 === 0 ? 0.4 : -0.3))) * 10) / 10,
        label: `Tube ${idx}`,
      }));

      return {
        chartData,
        metricResult: `Complete Disintegration Time: ${disintMin} min`,
        passFailStatus: pass ? 'PASS' : 'FAIL',
        scientificAssessment:
          Math.abs(temp - 37) > 2.0
            ? `Invalid test temperature (${temp}°C outside USP 37 ± 2°C window). Disintegration rate shifted abnormally.`
            : pass
            ? `All 6 units disintegrated within ${disintMin} min (≤ 15 min USP uncoated tablet target). Rapid capillary wicking by superdisintegrant.`
            : `Delayed disintegration (${disintMin} min > 15 min). Over-compression porosity reduction or low disintegrant slowed capillary penetration.`,
        notes: 'Educational simulation of wicking/swelling disintegration kinetics. Not measured laboratory output.',
      };
    },
  },

  // 4. DISSOLUTION TESTING
  {
    id: 'exp-dissolution-test',
    title: 'USP <711> In-Vitro Dissolution Profiling (Apparatus 2 Paddle)',
    apparatusId: 'dissolution-apparatus',
    apparatusName: 'USP Dissolution Tester (Apparatus 2 Paddle)',
    practicalCategory: 'Biopharmaceutics & QC Testing',
    objective:
      'Evaluate cumulative % drug dissolved of 500 mg immediate-release tablets in 900 mL 0.1 N HCl at 37.0°C.',
    pharmacopoeiaGuideline:
      'USP <711> Immediate Release Stage 1: Q ≥ 80% dissolved at 30 minutes (each unit ≥ Q + 5%).',
    steps: [
      'Degas 900 mL dissolution medium and equilibrate vessels to 37.0 ± 0.5°C.',
      'Set paddle rotation to 50 RPM and lower blades 25 ± 2 mm from vessel bottom.',
      'Drop tablets, pull filtered samples at 5–60 min intervals, and quantify via UV/HPLC.',
    ],
    parameters: [
      { id: 'rpm', name: 'Paddle Stirring Speed', unit: 'RPM', defaultValue: 50, min: 25, max: 100, step: 25 },
      { id: 'temperature', name: 'Bath Temperature', unit: '°C', defaultValue: 37.0, min: 30.0, max: 45.0, step: 0.5 },
      { id: 'mediumVolume', name: 'Medium Volume (0.1N HCl)', unit: 'mL', defaultValue: 900, min: 500, max: 1000, step: 100 },
      { id: 'disintegrantLevel', name: 'Superdisintegrant (SSG)', unit: '% w/w', defaultValue: 4.0, min: 0.0, max: 8.0, step: 1.0 },
    ],
    mediaOptions: ['0.1 N HCl (pH 1.2)', 'pH 4.5 Acetate Buffer', 'pH 6.8 Phosphate Buffer'],
    sampleIntervalsMinutes: [5, 10, 15, 20, 30, 45, 60],
    runSimulation: (params) => {
      const rpm = Number(params.rpm) || 50;
      const temp = Number(params.temperature) || 37.0;
      const ssg = Number(params.disintegrantLevel) || 4.0;

      const tempFactor = 1 + (temp - 37.0) * 0.03;
      const rpmFactor = Math.pow(rpm / 50, 0.45);
      const ssgFactor = 0.5 + ssg * 0.12;

      const rateConstant = 0.075 * tempFactor * rpmFactor * ssgFactor;
      const times = [0, 5, 10, 15, 20, 30, 45, 60];
      const chartData = times.map((t) => {
        if (t === 0) return { timeMin: 0, value: 0, label: '0 min' };
        const rawDissolved = 100 * (1 - Math.exp(-rateConstant * t));
        return { timeMin: t, value: Math.min(100, Math.max(0, Math.round(rawDissolved * 10) / 10)), label: `${t} min` };
      });

      const valueAt30Min = chartData.find((d) => d.timeMin === 30)?.value || 0;
      const pass = valueAt30Min >= 80;

      return {
        chartData,
        metricResult: `${valueAt30Min}% Dissolved at 30 minutes`,
        passFailStatus: pass ? 'PASS' : 'FAIL',
        scientificAssessment: pass
          ? `Complies with USP <711> Stage 1 criteria (Q ≥ 80% at 30 min). Rapid boundary-layer diffusion and disintegration.`
          : `Fails USP <711> Stage 1 threshold (${valueAt30Min}% < 80%). Low hydrodynamic shear or insufficient disintegrant limited release.`,
        notes: 'Educational Noyes-Whitney simulation [dC/dt = (D·A/h)(Cs - C)]. Not empirical wet-lab assay data.',
      };
    },
  },

  // 5. UV-VISIBLE SPECTROPHOTOMETRY ANALYSIS
  {
    id: 'exp-uv-assay',
    title: 'USP <857> Double-Beam UV-Vis Beer-Lambert Linearity & Assay',
    apparatusId: 'uv-vis-spectrophotometer',
    apparatusName: 'Double-Beam UV-Visible Spectrophotometer',
    practicalCategory: 'Pharmaceutical Analysis',
    objective:
      'Construct a Beer-Lambert calibration curve (A = ε·b·c) at λmax = 243 nm using 1 cm matched quartz cuvettes and verify linear working dynamic range.',
    pharmacopoeiaGuideline:
      'USP <857> & ICH Q2(R1): Linear absorbance range typically 0.2–0.9 AU (minimizing photometric error); correlation R² ≥ 0.999.',
    steps: [
      'Select Deuterium lamp (UV 190–350 nm) and zero instrument baseline using solvent blank in both cells.',
      'Scan standard solution to verify λmax peak wavelength.',
      'Measure serial concentrations across matched 10 mm pathlength quartz cuvettes.',
    ],
    parameters: [
      { id: 'concentration', name: 'Target Sample Concentration', unit: 'µg/mL', defaultValue: 10, min: 2, max: 30, step: 2 },
      { id: 'slitWidth', name: 'Spectral Bandwidth (SBW)', unit: 'nm', defaultValue: 1.5, min: 0.5, max: 4.0, step: 0.5 },
      { id: 'pathLength', name: 'Cuvette Pathlength', unit: 'cm', defaultValue: 1.0, min: 0.5, max: 2.0, step: 0.5 },
    ],
    sampleIntervalsMinutes: [2, 5, 10, 15, 20],
    runSimulation: (params) => {
      const conc = Number(params.concentration) || 10;
      const sbw = Number(params.slitWidth) || 1.5;
      const b = Number(params.pathLength) || 1.0;

      const effectiveAbsorptivity = 0.068 * Math.max(0.85, 1 - Math.max(0, sbw - 2.0) * 0.05);
      // Stray-light deviation above ~1.4 AU
      const calcAbs = (c: number) => {
        const linear = effectiveAbsorptivity * b * c;
        return Math.round((linear > 1.3 ? 1.3 + (linear - 1.3) * 0.45 : linear) * 1000) / 1000;
      };

      const sampleAbs = calcAbs(conc);
      const chartData = [2, 5, 10, 15, 20, 25].map((c) => ({
        timeMin: c,
        value: Math.round(calcAbs(c) * 100) / 100,
        label: `${c} µg/mL`,
      }));

      const pass = sampleAbs >= 0.2 && sampleAbs <= 1.05 && sbw <= 2.0;
      return {
        chartData,
        metricResult: `Sample Absorbance = ${sampleAbs} AU (Optimal: 0.2–1.0 AU)`,
        passFailStatus: pass ? 'PASS' : 'FAIL',
        scientificAssessment: pass
          ? `Absorbance (${sampleAbs} AU) lies strictly within the linear Beer-Lambert photometric zone with high spectral resolution (SBW ${sbw} nm).`
          : sampleAbs > 1.05
          ? `Negative Beer-Lambert deviation risk (${sampleAbs} AU > 1.05 AU): stray light saturates detector. Dilute sample or use shorter pathlength cell.`
          : `Low signal-to-noise ratio (${sampleAbs} AU) or wide slit bandwidth (${sbw} nm) broadening peak maxima.`,
        notes: 'Educational Beer-Lambert photometric model. Actual ε depends on specific chromophore & solvent.',
      };
    },
  },

  // 6. HPLC SYSTEM IDENTIFICATION & ASSAY
  {
    id: 'exp-hplc-assay',
    title: 'USP <621> HPLC System Suitability & Resolution Verification',
    apparatusId: 'hplc-system',
    apparatusName: 'HPLC / UHPLC System with UV-Vis / PDA Detector',
    practicalCategory: 'Pharmaceutical Analysis',
    objective:
      'Optimize flow rate, column oven temperature, and organic modifier % to satisfy USP <621> theoretical plates (N) and resolution (Rs) criteria.',
    pharmacopoeiaGuideline:
      'System Suitability Criteria: Column efficiency N ≥ 2000 plates, tailing factor T ≤ 1.5, resolution Rs ≥ 2.0.',
    steps: [
      'Purge mobile phase channels to eliminate air bubbles in dual-piston pump heads.',
      'Equilibrate C18 reverse-phase column inside thermostatted oven.',
      'Inject system suitability standard via autosampler and verify peak resolution Rs and plates N.',
    ],
    parameters: [
      { id: 'flowRate', name: 'Mobile Phase Flow Rate', unit: 'mL/min', defaultValue: 1.0, min: 0.4, max: 2.0, step: 0.2 },
      { id: 'columnTemp', name: 'Column Oven Temperature', unit: '°C', defaultValue: 35, min: 20, max: 55, step: 5 },
      { id: 'organicRatio', name: 'Acetonitrile Organic Ratio', unit: '% v/v', defaultValue: 65, min: 40, max: 85, step: 5 },
    ],
    sampleIntervalsMinutes: [1, 2, 3, 4, 5, 6, 7, 8],
    runSimulation: (params) => {
      const flow = Number(params.flowRate) || 1.0;
      const temp = Number(params.columnTemp) || 35;
      const acn = Number(params.organicRatio) || 65;

      const rtPeak1 = Math.max(1.8, Math.round((140 / acn) * (1.0 / flow) * (30 / temp) * 10) / 10);
      const rtPeak2 = Math.round(rtPeak1 * 1.65 * 10) / 10;
      const resolution = Math.round(((rtPeak2 - rtPeak1) / (0.25 * flow)) * 10) / 10;
      const plates = Math.round((5500 / Math.pow(flow, 0.6)) * (1 + (temp - 25) * 0.015));

      const chartData = [
        { timeMin: 0, value: 0, label: '0 min' },
        { timeMin: rtPeak1 - 0.3, value: 5, label: `${(rtPeak1 - 0.3).toFixed(1)}m` },
        { timeMin: rtPeak1, value: 920, label: `API (${rtPeak1}m)` },
        { timeMin: rtPeak1 + 0.3, value: 12, label: `${(rtPeak1 + 0.3).toFixed(1)}m` },
        { timeMin: rtPeak2 - 0.4, value: 8, label: `${(rtPeak2 - 0.4).toFixed(1)}m` },
        { timeMin: rtPeak2, value: 580, label: `Imp (${rtPeak2}m)` },
        { timeMin: rtPeak2 + 0.4, value: 4, label: `${(rtPeak2 + 0.4).toFixed(1)}m` },
      ];

      const pass = resolution >= 2.0 && plates >= 2500;
      return {
        chartData,
        metricResult: `Rs = ${resolution} | N = ${plates} plates`,
        passFailStatus: pass ? 'PASS' : 'FAIL',
        scientificAssessment: pass
          ? `Complies with USP <621> System Suitability. Baseline resolution (Rs ${resolution} ≥ 2.0) and sharp plate efficiency (N ${plates}).`
          : `Fails System Suitability (Rs ${resolution} < 2.0 or N < 2500). Adjust % acetonitrile or reduce flow rate per Van Deemter kinetics.`,
        notes: 'Illustrative chromatographic retention simulation. Not measured HPLC output.',
      };
    },
  },

  // 7. AUTOCLAVE STERILIZATION PRINCIPLE
  {
    id: 'exp-autoclave-sterilization',
    title: 'USP <1229> Moist Heat Sterilization & F0 Lethality Principle',
    apparatusId: 'autoclave-sterilizer',
    apparatusName: 'Horizontal Saturated Steam Autoclave',
    practicalCategory: 'Microbiology & Sterility',
    objective:
      'Evaluate thermal lethality (F0 equivalent minutes at 121.1°C) and Sterility Assurance Level (SAL) as a function of chamber temperature, dwell time, and air evacuation.',
    pharmacopoeiaGuideline:
      'USP <1229.1> & Ph.Eur. 5.1.1: Standard saturated steam sterilization requires ≥ 121.1°C for ≥ 15 min (F0 ≥ 8–12 min, SAL ≤ 10⁻⁶) with complete air removal.',
    steps: [
      'Execute pre-vacuum pulses to purge insulating non-condensable air pockets.',
      'Inject saturated pure steam up to 121.1°C (~15 psi gauge).',
      'Maintain sterilization dwell time and verify biological indicator (Geobacillus stearothermophilus) kill.',
    ],
    parameters: [
      { id: 'chamberTemp', name: 'Chamber Steam Temperature', unit: '°C', defaultValue: 121.1, min: 110.0, max: 134.0, step: 1.0 },
      { id: 'dwellMinutes', name: 'Sterilization Hold Time', unit: 'min', defaultValue: 15, min: 3, max: 35, step: 3 },
      { id: 'vacuumPulses', name: 'Pre-Vacuum Air Removal Pulses', unit: 'pulses', defaultValue: 3, min: 0, max: 4, step: 1 },
    ],
    sampleIntervalsMinutes: [0, 5, 10, 15, 20],
    runSimulation: (params) => {
      const T = Number(params.chamberTemp) || 121.1;
      const t = Number(params.dwellMinutes) || 15;
      const pulses = Number(params.vacuumPulses);

      // F0 = t * 10^((T - 121.1)/z), where z = 10°C; air entrapment penalty if pulses === 0
      const airPenalty = pulses === 0 ? 0.35 : pulses === 1 ? 0.75 : 1.0;
      const f0 = Math.round(t * Math.pow(10, (T - 121.1) / 10) * airPenalty * 10) / 10;
      const pass = f0 >= 12.0 && pulses >= 1;

      const chartData = [0.2, 0.4, 0.6, 0.8, 1.0].map((frac) => ({
        timeMin: Math.round(t * frac),
        value: Math.round(f0 * frac * 10) / 10,
        label: `${Math.round(t * frac)} min`,
      }));

      return {
        chartData,
        metricResult: `Calculated Lethal Rate F0 = ${f0} min`,
        passFailStatus: pass ? 'PASS' : 'FAIL',
        scientificAssessment:
          pulses === 0
            ? `CRITICAL FAILURE (F0 effective = ${f0} min): Zero pre-vacuum air purge leaves insulating air pockets (Dalton's Law), preventing saturated steam contact.`
            : pass
            ? `Achieves terminal sterilization benchmark (F0 = ${f0} min ≥ 12 min; SAL ≤ 10⁻⁶ against Geobacillus stearothermophilus).`
            : `Insufficient thermal lethality (F0 = ${f0} min < 12 min). Increase hold time or temperature to ensure spore inactivation.`,
        notes: 'Educational lethality simulation based on Bigelow F0 equation (z = 10°C). Not a substitute for physical Bowie-Dick / biological indicators.',
      };
    },
  },

  // 8. FLUID BED DRYING
  {
    id: 'exp-fluid-bed-drying',
    title: 'Fluid Bed Dryer Moisture Loss on Drying (LOD) & Fluidization Study',
    apparatusId: 'fluid-bed-dryer',
    apparatusName: 'Top-Spray Fluid Bed Dryer (FBD)',
    practicalCategory: 'Pharmaceutics & Formulation',
    objective:
      'Optimize inlet air temperature and fluidizing air velocity to reach target granule LOD (1.5–2.5%) without particle elutriation or heat charring.',
    pharmacopoeiaGuideline:
      'Target Granulate LOD for Tableting: typically 1.5–2.5% w/w residual moisture for optimal plastic flow without punch sticking.',
    steps: [
      'Load wet granules into conical SS 316L product bowl above distribution plate.',
      'Adjust blower airflow above minimum fluidization velocity (Umf) without blowing granules into filter bags.',
      'Monitor product vs exhaust temperature convergence indicating end of constant-rate drying.',
    ],
    parameters: [
      { id: 'inletTemp', name: 'Inlet Drying Air Temp', unit: '°C', defaultValue: 60, min: 40, max: 85, step: 5 },
      { id: 'airflow', name: 'Fluidization Air Velocity', unit: 'm³/h', defaultValue: 180, min: 80, max: 320, step: 20 },
      { id: 'dryTime', name: 'Drying Cycle Time', unit: 'min', defaultValue: 25, min: 10, max: 45, step: 5 },
    ],
    sampleIntervalsMinutes: [0, 5, 10, 15, 20, 25],
    runSimulation: (params) => {
      const temp = Number(params.inletTemp) || 60;
      const flow = Number(params.airflow) || 180;
      const time = Number(params.dryTime) || 25;

      const initialLod = 18.0;
      const dryingRate = 0.045 * (temp / 60) * Math.min(1.5, flow / 160);
      const chartData = [0, 0.2, 0.4, 0.6, 0.8, 1.0].map((f) => {
        const min = Math.round(time * f);
        const lod = Math.max(0.6, Math.round((initialLod * Math.exp(-dryingRate * min)) * 10) / 10);
        return { timeMin: min, value: lod, label: `${min} min` };
      });

      const finalLod = chartData[chartData.length - 1].value;
      const pass = finalLod >= 1.2 && finalLod <= 3.0 && flow <= 280;

      return {
        chartData,
        metricResult: `Final Granulate LOD = ${finalLod}% w/w`,
        passFailStatus: pass ? 'PASS' : 'FAIL',
        scientificAssessment:
          flow > 280
            ? `Excessive air velocity (${flow} m³/h) risks elutriating fine granules into the top filter bags, lowering yield.`
            : pass
            ? `Target equilibrium moisture achieved (${finalLod}% LOD). Optimal balance of fluidization efficiency and thermal preservation.`
            : finalLod > 3.0
            ? `Under-dried granules (${finalLod}% LOD > 3.0%): risk of punch sticking and microbial growth. Extend drying time or raise inlet temp.`
            : `Over-dried brittle granules (${finalLod}% LOD < 1.2%): excessive electrostatic charge and potential tablet capping.`,
        notes: 'Illustrative falling-rate moisture curve model. Real dryers measure exhaust RH & product temperature.',
      };
    },
  },

  // 9. TABLET COMPRESSION PROCESS
  {
    id: 'exp-tablet-compression',
    title: 'Rotary Tablet Press Compaction Profile & Dwell Time Simulation',
    apparatusId: 'rotary-tablet-press',
    apparatusName: 'Multi-Station Rotary Tablet Press',
    practicalCategory: 'Pharmaceutics & Formulation',
    objective:
      'Analyze how pre-compression force, main compression force, and turret speed affect tablet thickness, ejection force, and capping risk.',
    pharmacopoeiaGuideline:
      'USP <1062> Tablet Compression Characterization & USP <905> Weight Variation (±5% target tolerance for tablets > 324 mg).',
    steps: [
      'Adjust die fill depth with lower weight-control cam to target die fill volume.',
      'Apply moderate pre-compression force to purge entrapped air from powder bed.',
      'Apply main compression force while monitoring ejection force spikes and turret RPM.',
    ],
    parameters: [
      { id: 'preCompression', name: 'Pre-Compression Force', unit: 'kN', defaultValue: 3.0, min: 0.0, max: 10.0, step: 1.0 },
      { id: 'mainForce', name: 'Main Compression Force', unit: 'kN', defaultValue: 20, min: 8, max: 45, step: 2 },
      { id: 'turretRpm', name: 'Turret Rotation Speed', unit: 'RPM', defaultValue: 40, min: 15, max: 80, step: 5 },
    ],
    sampleIntervalsMinutes: [1, 2, 3, 4, 5],
    runSimulation: (params) => {
      const pre = Number(params.preCompression) || 3;
      const main = Number(params.mainForce) || 20;
      const rpm = Number(params.turretRpm) || 40;

      const cappingRiskIndex = Math.round(Math.max(0, (rpm - 35) * 1.1 + Math.max(0, main - 28) * 1.8 - pre * 4.5));
      const weightCv = Math.round((0.8 + (rpm > 55 ? (rpm - 55) * 0.09 : 0)) * 10) / 10;
      const pass = cappingRiskIndex < 25 && weightCv <= 2.5 && pre >= 1;

      const chartData = [1, 2, 3, 4, 5].map((s) => ({
        timeMin: s,
        value: Math.round((main * (0.85 + 0.03 * s)) * 10) / 10,
        label: `Stn ${s * 3}`,
      }));

      return {
        chartData,
        metricResult: `Weight RSD: ${weightCv}% | Capping Risk Index: ${cappingRiskIndex}/100`,
        passFailStatus: pass ? 'PASS' : 'FAIL',
        scientificAssessment: pass
          ? `Stable rotary compression cycle! Pre-compression deaeration (${pre} kN) suppressed elastic air entrapment; weight variation RSD (${weightCv}%) well inside USP limits.`
          : pre < 1
          ? `High capping risk (${cappingRiskIndex}): zero pre-compression traps air inside die cavity, causing horizontal top-cap separation upon ejection.`
          : `Excessive turret speed (${rpm} RPM) or main compression (${main} kN) decreased dwell time / starved die fill, degrading weight uniformity.`,
        notes: 'Illustrative rotary compression engineering model. Real tablet presses employ instrumented strain-gauge force telemetry.',
      };
    },
  },

  // 10. SOXHLET EXTRACTION
  {
    id: 'exp-soxhlet-extraction',
    title: 'Soxhlet Continuous Hot Solvent Extraction Yield Simulation',
    apparatusId: 'soxhlet-extractor',
    apparatusName: 'Borosilicate Soxhlet Continuous Extractor',
    practicalCategory: 'Pharmacognosy & Natural Products',
    objective:
      'Examine how siphon cycle count, heating mantle temperature above solvent boiling point, and drug particle size control phytoconstituent extraction yield.',
    pharmacopoeiaGuideline:
      'Pharmacognosy Compendial Extraction Method: Repeated fresh warm solvent percolation until thimble wash runs colorless / exhausted.',
    steps: [
      'Pack coarse-ground dried botanical drug inside cellulose extraction thimble.',
      'Fill round-bottom boiling flask ~60% with ethanol/hexane solvent + boiling chips.',
      'Heat gently and circulate chilled water through Allihn reflux condenser to drive continuous siphon cycles.',
    ],
    parameters: [
      { id: 'cycles', name: 'Siphon Cycles Completed', unit: 'cycles', defaultValue: 12, min: 2, max: 24, step: 2 },
      { id: 'mantleOffset', name: 'Mantle Excess Heat Above Solvent BP', unit: '°C', defaultValue: 12, min: 2, max: 35, step: 3 },
      { id: 'meshSize', name: 'Botanical Powder Fineness', unit: 'Mesh #', defaultValue: 40, min: 10, max: 80, step: 10 },
    ],
    sampleIntervalsMinutes: [2, 4, 8, 12, 16],
    runSimulation: (params) => {
      const cycles = Number(params.cycles) || 12;
      const superheat = Number(params.mantleOffset) || 12;
      const mesh = Number(params.meshSize) || 40;

      const finenessBoost = Math.min(1.3, 0.7 + mesh * 0.01);
      const thermalDegradPenalty = superheat > 24 ? 0.82 : 1.0;

      const chartData = [0, 0.25, 0.5, 0.75, 1.0].map((f) => {
        const c = Math.round(cycles * f);
        const yieldPct = Math.round(96 * (1 - Math.exp(-0.18 * c * finenessBoost)) * thermalDegradPenalty * 10) / 10;
        return { timeMin: c, value: yieldPct, label: `${c} cyc` };
      });

      const finalYield = chartData[chartData.length - 1].value;
      const pass = finalYield >= 80 && superheat <= 24;

      return {
        chartData,
        metricResult: `Extractive Yield: ${finalYield}% of Theoretical Assay`,
        passFailStatus: pass ? 'PASS' : 'FAIL',
        scientificAssessment:
          superheat > 24
            ? `Thermal charring/flooding alert: excess boiling mantle superheat (${superheat}°C above BP) causes condenser vapor flooding and thermolabile alkaloid/glycoside degradation.`
            : pass
            ? `Efficient exhaustion achieved (${finalYield}%). Fresh condensed solvent repeated siphon cycles maximized concentration gradient (Fick's Law).`
            : `Incomplete drug exhaustion (${finalYield}% < 80%). Increase siphon cycle duration or reduce crude drug particle size.`,
        notes: 'Illustrative educational solid-liquid percolation kinetics model.',
      };
    },
  },
];
