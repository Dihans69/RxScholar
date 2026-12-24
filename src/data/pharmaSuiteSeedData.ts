import type { PharmaSuiteSettings } from '../types/pharmaSuite';

export const PHARMA_SUITE_PHASE_META = [
  { id: 'phase6-formulation', num: 6, short: 'Formulation & QbD', title: 'Formulation Development & QbD Studio', desc: 'Batch formulas, excipients, compatibility, QTPP/CQA/CMA/CPP, Ishikawa, FMEA, DoE & RSM.' },
  { id: 'phase7-preformulation', num: 7, short: 'Preformulation', title: 'Preformulation & Drug Characterization Lab', desc: 'Solubility, pKa ionization, Log P, powder flow, Hausner/Carr, PSD, crystallinity & 10 instruments.' },
  { id: 'phase8-stability', num: 8, short: 'Stability Center', title: 'Pharmaceutical Stability Testing Center', desc: 'ICH Zone protocols, long-term/accelerated/stress studies, zero/first-order kinetics & shelf-life.' },
  { id: 'phase9-validation', num: 9, short: 'Method Validation', title: 'Analytical Method Development & Validation', desc: 'ATP, HPLC/GC/HPTLC/UV/FTIR method versioning & ICH Q2(R2) validation calculations.' },
  { id: 'phase10-qc', num: 10, short: 'QC Laboratory', title: 'Pharmaceutical Quality Control (QC) Lab', desc: 'Raw/IPC/FP testing, Assay, CU, friability, specs, immutable OOS & OOT investigations.' },
  { id: 'phase11-qa-gmp', num: 11, short: 'QA & GMP Center', title: 'Pharmaceutical QA & GMP Center', desc: 'SOPs, Deviations, CAPA, Change Control, Audits, Training & WHO/Schedule M/FDA/EU/ICH guides.' },
  { id: 'phase12-manufacturing', num: 12, short: 'Manufacturing', title: 'Manufacturing & Scale-Up Simulator', desc: 'Dosage form workflows, educational process simulations, tip-speed scale-up & tech transfer.' },
  { id: 'phase13-nanotech', num: 13, short: 'Nanotechnology', title: 'Advanced Drug Delivery & Nanotechnology Lab', desc: 'Liposomes, NPs, SLN/NLC, EE%/DL%/Yield/PDI/Zeta, release kinetics & 2D/conceptual viewer.' },
  { id: 'phase14-pk', num: 14, short: 'PK & Biopharm', title: 'Biopharmaceutics & Pharmacokinetics Lab', desc: 'ADME, NCA (Cmax, Tmax, AUC, t½, CL, Vd, MRT), BE GMR/CI, IVIVC & PBPK concepts.' },
  { id: 'phase15-research', num: 15, short: 'Research Studio', title: 'Integrated Research & Publication Studio', desc: '18-step research pipeline linking Phases 1–14, PubMed, Writing Studio, PPT & provenance.' },
] as const;

export const FORMULATION_DOSAGE_FORMS = [
  'Immediate-release tablets',
  'Sustained/controlled-release tablets',
  'Enteric-coated tablets',
  'Capsules',
  'Oral liquids & suspensions',
  'Emulsions',
  'Creams, ointments & gels',
  'Transdermal systems',
  'Injectables & sterile formulations',
  'Liposomes & nanoparticles',
  'Microspheres & advanced delivery',
];

export const EXCIPIENT_REFERENCE_DB = [
  { name: 'Microcrystalline Cellulose (MCC PH102)', role: 'Diluent / Binder', range: '20–90% w/w', forms: 'Tablets, Capsules', notes: 'Excellent compressibility; hygroscopicity grade-dependent.' },
  { name: 'Lactose Monohydrate', role: 'Diluent / Filler', range: '30–80% w/w', forms: 'Tablets, Capsules', notes: 'Check Maillard incompatibility with primary/secondary amines.' },
  { name: 'Hydroxypropyl Methylcellulose (HPMC K100M)', role: 'Release-Modifying Polymer', range: '15–40% w/w', forms: 'SR/CR Tablets, Ophthalmics', notes: 'Forms hydrophilic gel matrix; viscosity dictates drug release.' },
  { name: 'Croscarmellose Sodium', role: 'Superdisintegrant', range: '0.5–5% w/w', forms: 'IR Tablets, Capsules', notes: 'Rapid swelling and wicking mechanism.' },
  { name: 'Magnesium Stearate', role: 'Lubricant', range: '0.25–1.5% w/w', forms: 'Tablets, Capsules', notes: 'Over-blending can retard dissolution & lower hardness.' },
  { name: 'Colloidal Silicon Dioxide', role: 'Glidant', range: '0.1–1.0% w/w', forms: 'Tablets, Capsules, Powders', notes: 'Improves powder flow; monitor bulk density impact.' },
  { name: 'Eudragit L100-55', role: 'Enteric Coating Polymer', range: '4–10% weight gain', forms: 'Delayed-Release Tablets/Pellets', notes: 'Dissolves above pH 5.5 for intestinal targeting.' },
  { name: 'Polysorbate 80 (Tween 80)', role: 'Non-ionic Surfactant / Wetting Agent', range: '0.1–5% w/v', forms: 'Liquids, Emulsions, Nano', notes: 'Improves wetting and stabilizes dispersed droplets/particles.' },
  { name: 'Soy Phosphatidylcholine (Lecithin)', role: 'Lipid / Bilayer Former', range: 'Formulation-specific', forms: 'Liposomes, Emulsions', notes: 'Key amphiphilic phospholipid; verify oxidation stability.' },
  { name: 'Carbomer 940', role: 'Gelling Agent / Viscosity Modifier', range: '0.5–2.0% w/w', forms: 'Gels, Topicals', notes: 'Neutralize to pH 5.5–7.0 to maximize gel viscosity.' },
];

export const PREFORMULATION_INSTRUMENTS = [
  { id: 'ftir', name: 'FTIR Spectrometer', principle: 'Measures infrared vibrational absorption bands to identify functional groups and chemical interactions.', apps: 'Polymorph ID, API–excipient compatibility screening.', has3D: true },
  { id: 'dsc', name: 'Differential Scanning Calorimetry (DSC)', principle: 'Measures heat flow differences vs temperature to detect melting, glass transition (Tg), and crystallization.', apps: 'Purity, polymorphism, compatibility.', has3D: false },
  { id: 'tga', name: 'Thermogravimetric Analysis (TGA)', principle: 'Tracks sample mass loss as a function of temperature or time.', apps: 'Hydrate/solvate water loss, thermal decomposition.', has3D: false },
  { id: 'xrd', name: 'X-Ray Diffraction (PXRD)', principle: 'Diffraction of X-rays by crystal lattice planes produces characteristic fingerprint peaks.', apps: 'Crystallinity vs amorphous state, polymorph transitions.', has3D: false },
  { id: 'uv', name: 'UV-Visible Spectrophotometer', principle: 'Electronic absorption obeying Beer–Lambert law (A = ε·b·c) in linear range.', apps: 'Solubility assay, dissolution quantification, λmax checks.', has3D: true },
  { id: 'psa', name: 'Laser Particle Size Analyzer', principle: 'Static/dynamic light scattering gives D10, D50, D90 and span or hydrodynamic diameter & PDI.', apps: 'Micronization QC, nanoparticle sizing.', has3D: false },
  { id: 'zeta', name: 'Zeta Potential Analyzer', principle: 'Electrophoretic light scattering measures slipping-plane surface charge (mV).', apps: 'Colloidal dispersion stability screening.', has3D: false },
  { id: 'opt', name: 'Optical Microscopy', principle: 'Magnified bright-field / polarized light inspection of particle habit and birefringence.', apps: 'Crystal habit, agglomeration, emulsion droplet checks.', has3D: false },
  { id: 'sem', name: 'Scanning Electron Microscopy (SEM)', principle: 'Focused electron beam images surface morphology and nanostructure topology.', apps: 'Spray-dried spheres, tablet cross-sections, NP morphology.', has3D: false },
  { id: 'kf', name: 'Karl Fischer Titrator', principle: 'Stoichiometric iodine–SO₂ reaction quantifies trace and bound water specifically.', apps: 'Moisture-sensitive APIs, lyophilizates, excipients.', has3D: false },
];

export const ICH_STABILITY_CONDITIONS = [
  { id: 'z1-2-lt', label: 'Long-Term (Zone I / II)', temp: 25, rh: 60, guideline: 'ICH Q1A(R2) — 25 ± 2 °C / 60 ± 5% RH' },
  { id: 'z4a-lt', label: 'Long-Term (Zone IVa)', temp: 30, rh: 65, guideline: 'WHO / ICH Q1F — 30 ± 2 °C / 65 ± 5% RH' },
  { id: 'z4b-lt', label: 'Long-Term (Zone IVb)', temp: 30, rh: 75, guideline: 'WHO / ASEAN / India — 30 ± 2 °C / 75 ± 5% RH' },
  { id: 'inter', label: 'Intermediate', temp: 30, rh: 65, guideline: 'ICH Q1A(R2) — 30 ± 2 °C / 65 ± 5% RH' },
  { id: 'accel', label: 'Accelerated', temp: 40, rh: 75, guideline: 'ICH Q1A(R2) — 40 ± 2 °C / 75 ± 5% RH' },
  { id: 'refrig', label: 'Refrigerated Long-Term', temp: 5, rh: null, guideline: 'ICH Q1A(R2) — 5 ± 3 °C (ambient RH)' },
  { id: 'photo', label: 'Photostability', temp: 25, rh: null, guideline: 'ICH Q1B — ≥1.2M lux·h + ≥200 W·h/m² near-UV' },
];

export const GMP_REGULATORY_GUIDES = [
  { code: 'WHO GMP', jurisdiction: 'International', scope: 'Multisource pharmaceutical QC/QA, TRS guidance baseline.', versionNote: 'Verify current WHO TRS annex edition.' },
  { code: 'Indian Schedule M', jurisdiction: 'India (CDSCO)', scope: 'Good Manufacturing Practices & premises/equipment requirements.', versionNote: 'Check Revised Schedule M (2023 notification & phased timelines).' },
  { code: 'US FDA cGMP', jurisdiction: 'United States', scope: '21 CFR Parts 210 & 211 finished pharmaceuticals.', versionNote: 'Current FDA CFR & OOS Guidance (2022).' },
  { code: 'EU GMP', jurisdiction: 'European Union', scope: 'EudraLex Vol 4 Parts I/II & Annex 1 (sterile), Annex 11 (computerized systems).', versionNote: 'Verify current Annex revision dates.' },
  { code: 'ICH Q7', jurisdiction: 'ICH Harmonized', scope: 'GMP Guide for Active Pharmaceutical Ingredients (APIs).', versionNote: 'Step 4 harmonized guideline.' },
  { code: 'ICH Q8(R2)', jurisdiction: 'ICH Harmonized', scope: 'Pharmaceutical Development & Quality by Design (QbD).', versionNote: '2009 Revision 2.' },
  { code: 'ICH Q9(R1)', jurisdiction: 'ICH Harmonized', scope: 'Quality Risk Management (QRM, FMEA, Ishikawa).', versionNote: '2023 Revision 1.' },
  { code: 'ICH Q10', jurisdiction: 'ICH Harmonized', scope: 'Pharmaceutical Quality System (PQS), CAPA, Change Mgmt.', versionNote: 'Step 4 harmonized guideline.' },
  { code: 'ICH Q12', jurisdiction: 'ICH Harmonized', scope: 'Lifecycle Management & Post-Approval Change Mgmt (PACMP).', versionNote: '2019 Step 4 guideline.' },
  { code: 'ICH Q13', jurisdiction: 'ICH Harmonized', scope: 'Continuous Manufacturing of Drug Substances & Products.', versionNote: '2022 Step 4 guideline.' },
];

export const MANUFACTURING_WORKFLOWS: Record<string, Array<{ step: string; equip: string; cpp: string; cqa: string }>> = {
  Tablet: [
    { step: 'Dispensing & Sifting', equip: 'Vibratory Sifter', cpp: 'Mesh size, weighing accuracy', cqa: 'Formula accuracy, foreign matter' },
    { step: 'Dry Blending / Granulation', equip: 'Rapid Mixer Granulator (RMG)', cpp: 'Impeller speed, binder addition rate, end-point power', cqa: 'Blend uniformity, granule PSD' },
    { step: 'Drying', equip: 'Fluid Bed Dryer (FBD)', cpp: 'Inlet air temp, airflow, drying time', cqa: 'Loss on Drying (LOD) %' },
    { step: 'Milling & Lubrication', equip: 'Multi-mill / Octagonal Blender', cpp: 'Screen size, blend rpm & time', cqa: 'Bulk/tapped density, flow, uniformity' },
    { step: 'Compression', equip: 'Rotary Tablet Press', cpp: 'Press speed, main/pre-compression force', cqa: 'Weight, hardness, thickness, friability, dissolution' },
    { step: 'Film / Enteric Coating', equip: 'Perforated Coating Pan', cpp: 'Spray rate, pan speed, exhaust temp', cqa: '% weight gain, appearance, enteric resistance' },
    { step: 'Packaging', equip: 'Blister / Strip Line', cpp: 'Sealing temp, pressure, dwell time', cqa: 'Leak test, label reconciliation' },
  ],
  Capsule: [
    { step: 'Dispensing & Blending', equip: 'V-Blender / Bin Blender', cpp: 'Fill volume, rpm, blend time', cqa: 'Blend uniformity' },
    { step: 'Encapsulation', equip: 'Automatic Capsule Filler', cpp: 'Dosing disc depth, tamping force', cqa: 'Fill weight variation, lock length' },
    { step: 'Polishing & Dedusting', equip: 'Capsule Polisher', cpp: 'Brush speed, vacuum', cqa: 'Visual defect rate' },
    { step: 'Packaging', equip: 'Blister / HDPE Bottle Line', cpp: 'Torque / seal integrity', cqa: 'Moisture barrier, seal integrity' },
  ],
  Liquid: [
    { step: 'Vehicle Prep & Filtration', equip: 'SS316L Jacketed Vessel', cpp: 'Water grade, temp, stirring rpm', cqa: 'Clarity, conductivity, bioburden' },
    { step: 'API / Excipient Dissolution', equip: 'Overhead Agitator', cpp: 'Addition order, pH adjustment', cqa: 'Assay, pH, specific gravity' },
    { step: 'Filling & Capping', equip: 'Volumetric Liquid Filler', cpp: 'Nozzle calibration, torque', cqa: 'Fill volume, seal integrity' },
  ],
  Semisolid: [
    { step: 'Phase Heating (Oil/Water)', equip: 'Jacketed Vessels', cpp: 'Temperature (±2 °C)', cqa: 'Complete melting/solubilization' },
    { step: 'Emulsification / Homogenization', equip: 'Planetary Mixer + Homogenizer', cpp: 'Vacuum, homogenizer rpm, time', cqa: 'Droplet size, viscosity, absence of air bubbles' },
    { step: 'Cooling & Tube Filling', equip: 'Automatic Tube Crimper', cpp: 'Cooling rate, fill weight', cqa: 'pH, spreadability, content uniformity' },
  ],
  Sterile: [
    { step: 'Compounding (Grade C/D)', equip: 'Aseptic Mixing Vessel', cpp: 'WFI quality, holding time', cqa: 'Endotoxin, bioburden, assay' },
    { step: 'Sterile Filtration (0.22 µm)', equip: 'Integrity-Tested Filter Train', cpp: 'Differential pressure, bubble point', cqa: 'Filter integrity pass, sterility' },
    { step: 'Aseptic Filling (Grade A/B)', equip: 'RABS / Isolator Vial Filler', cpp: 'Environmental monitoring, fill weight', cqa: 'Sterility, particulate matter, CCI' },
    { step: 'Terminal Sterilization / Lyophilization', equip: 'Autoclave / Freeze Dryer', cpp: 'F0 value / shelf temp & vacuum', cqa: 'Sterility assurance, residual moisture' },
  ],
};

export const NANO_SYSTEM_TYPES = [
  'Liposome',
  'Niosome',
  'Polymeric Nanoparticle',
  'Solid Lipid Nanoparticle (SLN)',
  'Nanostructured Lipid Carrier (NLC)',
  'Nanocrystal',
  'Micelle',
  'Microsphere',
  'Hydrogel',
  'Dendrimer',
  'Transdermal System',
  'Targeted / Stimuli-Responsive',
] as const;

export const RESEARCH_18_STEPS = [
  '1. Research Area',
  '2. Literature Search',
  '3. Research Gaps',
  '4. Research Questions',
  '5. Hypothesis',
  '6. Study Design',
  '7. Experimental Protocols',
  '8. Analytical Methods',
  '9. Experiment Planning',
  '10. Record Observations',
  '11. Analyze Data',
  '12. Interpret Results',
  '13. Compare w/ Literature',
  '14. Technical Reports',
  '15. Manuscript Drafting',
  '16. Presentations',
  '17. Reference Management',
  '18. Export & Archive',
];

export const DEFAULT_PHARMA_SUITE_SETTINGS: PharmaSuiteSettings = {
  enabledPhases: {
    'phase6-formulation': true,
    'phase7-preformulation': true,
    'phase8-stability': true,
    'phase9-validation': true,
    'phase10-qc': true,
    'phase11-qa-gmp': true,
    'phase12-manufacturing': true,
    'phase13-nanotech': true,
    'phase14-pk': true,
    'phase15-research': true,
  },
  allowEducationalExamples: true,
  maxFileSizeMb: 15,
  aiEnabled: true,
  aiDailyLimitFree: 20,
  aiDailyLimitPro: 100,
  aiSystemPromptOverride: '',
  complianceDisclaimer:
    'RxScholar Advanced Pharma Lab (Phases 6–15) provides educational, formulation, and analytical calculation tools. Not a validated GxP / 21 CFR Part 11 electronic system. Do not use outputs alone to release batches, assign expiry dates, declare regulatory bioequivalence, or replace legally required approvals.',
  updatedAt: new Date().toISOString(),
};
