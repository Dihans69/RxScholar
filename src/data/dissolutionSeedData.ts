import type {
  DissolutionMethodRecord,
  DissolutionSettings,
  USPApparatusId,
} from '../types/dissolution';
import { DEFAULT_F2_RULES } from '../lib/dissolutionEngine';

export interface ApparatusLibraryItem {
  id: USPApparatusId;
  name: string;
  shortTitle: string;
  principle: string;
  components: string[];
  workingMechanism: string;
  typicalConfig: string;
  applications: string[];
  advantages: string[];
  limitations: string[];
  commonErrors: string[];
  safetyNotes: string[];
  has3DModel: boolean;
}

export const USP_APPARATUS_LIBRARY: ApparatusLibraryItem[] = [
  {
    id: 'USP-1',
    name: 'USP Apparatus 1 – Basket Apparatus',
    shortTitle: 'Basket',
    principle: 'Dosage form is enclosed in a wire-mesh cylindrical basket rotated inside a temperature-controlled vessel filled with dissolution medium.',
    components: ['Rotating shaft', '40-mesh cylindrical stainless/gold-plated basket', 'Hemispherical vessel (1 L typical)', 'Thermostatted water bath', 'Sampling cannula & filter', 'Vessel cover'],
    workingMechanism: 'Shaft rotates the immersed basket centrally (distance from bottom verified per method), exposing dosage form surfaces to laminar/controlled convective flow.',
    typicalConfig: 'Commonly 50–100 rpm, 37 ± 0.5 °C (method-specific). Always verify exact basket height & wobble.',
    applications: ['Capsules & floating dosage forms', 'Some ER/MR tablets', 'Beads & pellets prone to floating'],
    advantages: ['Prevents dosage unit from floating', 'Well-characterized hydrodynamics'],
    limitations: ['Mesh clogging possible with gummy excipients', 'Air bubbles can trap inside basket'],
    commonErrors: ['Bent shaft / excessive wobble', 'Clogged mesh screen', 'Trapped air bubbles underneath dosage form'],
    safetyNotes: ['Verify water bath temperature & grounded power; handle hot vessels carefully.'],
    has3DModel: true,
  },
  {
    id: 'USP-2',
    name: 'USP Apparatus 2 – Paddle Apparatus',
    shortTitle: 'Paddle',
    principle: 'Dosage form rests at the bottom of a hemispherical vessel (or in a sinker) while a flat-blade paddle rotates above it to maintain hydrodynamic shear.',
    components: ['Stainless/PTFE-coated paddle & shaft', 'Hemispherical vessel', 'Optional spiral/Japanese sinker', 'Water bath & heater', 'Cover with sampling port', 'Auto/manual sampling cannula'],
    workingMechanism: 'Rotating paddle creates defined swirling flow around the settled tablet/capsule, promoting wetting, disintegration, and drug diffusion.',
    typicalConfig: 'Commonly 50–75 rpm, 37 ± 0.5 °C, distance 25 ± 2 mm above vessel bottom (verify method SOP).',
    applications: ['Immediate-release tablets', 'Delayed-release/enteric tablets', 'Extended-release tablets & suspensions'],
    advantages: ['Most widely used compendial apparatus', 'Minimal mechanical clogging'],
    limitations: ['Coning of dense excipients at vessel center', 'Floating units require validated sinkers'],
    commonErrors: ['Coning artifact', 'Off-center shaft alignment', 'Vessel vibration or degassing failure'],
    safetyNotes: ['Allow moving shafts to stop completely before inserting hands or sampling tools.'],
    has3DModel: true,
  },
  {
    id: 'USP-3',
    name: 'USP Apparatus 3 – Reciprocating Cylinder',
    shortTitle: 'Reciprocating Cylinder',
    principle: 'Glass cylinder containing the dosage form moves vertically up and down through rows of tubes filled with sequential dissolution media.',
    components: ['Inner glass reciprocating cylinder', 'Top & bottom mesh screens', 'Rowed cylindrical vessels', 'Dip-rate actuator', 'Heated water bath'],
    workingMechanism: 'Programmed vertical reciprocation (dips/min) mimics GI transit and allows seamless transfer between different pH media.',
    typicalConfig: 'Dip rate (dpm) and screen mesh size are strictly method-specific; media rows mimic pH changes.',
    applications: ['Modified/extended-release bead products', 'Chewable & multi-stage pH-dependent formulations'],
    advantages: ['Automated multi-pH media switching', 'Minimal coning artifacts'],
    limitations: ['Screen clogging possible', 'Smaller vessel volumes require sink checks'],
    commonErrors: ['Incorrect mesh size', 'Excessive foaming during dipping', 'Improper screen seating'],
    safetyNotes: ['Keep guards closed during vertical actuator motion to prevent pinch injuries.'],
    has3DModel: false,
  },
  {
    id: 'USP-4',
    name: 'USP Apparatus 4 – Flow-Through Cell',
    shortTitle: 'Flow-Through Cell',
    principle: 'Fresh or recirculated medium is pumped upward continuously through a small vertical cell holding the dosage form.',
    components: ['Flow-through cell (e.g., 12/22.6 mm)', 'Glass beads (optional laminar bed)', 'Precision low-pulsation pump', 'Cell filter head', 'Medium reservoir (open or closed loop)'],
    workingMechanism: 'Open-loop constantly supplies fresh medium (intrinsic sink conditions); closed-loop recirculates a fixed volume for higher analyte concentration.',
    typicalConfig: 'Typical flow rate configured per method (e.g., 4–16 mL/min); verify pulsation and degassing.',
    applications: ['Poorly water-soluble drugs', 'Implants, powders, microspheres, suppositories'],
    advantages: ['Excellent sink conditions in open-loop mode', 'Ideal for media/pH gradient profiling'],
    limitations: ['Complex tubing/pump validation', 'Filter clogging & tubing adsorption risk'],
    commonErrors: ['Air pockets inside cell', 'Flow-rate drift', 'Clogged cell filters'],
    safetyNotes: ['Verify leak-free tubing connections and pressure limits before starting pump.'],
    has3DModel: false,
  },
  {
    id: 'USP-5',
    name: 'USP Apparatus 5 – Paddle Over Disk',
    shortTitle: 'Paddle Over Disk',
    principle: 'Modified Apparatus 2 in which a transdermal patch or disk assembly holds the sample flat beneath the rotating paddle.',
    components: ['Paddle assembly', 'Watch-glass/stainless disk assembly', 'Membrane/screen retainer', 'Standard dissolution vessel', 'Water bath'],
    workingMechanism: 'Only the drug-releasing surface faces upward toward the rotating paddle at a fixed clearance.',
    typicalConfig: 'Method-specific rpm and commonly 32 ± 0.5 °C for topical/transdermal systems (verify SOP).',
    applications: ['Transdermal drug delivery systems (TDDS)', 'Topical patches'],
    advantages: ['Reuses standard Apparatus 2 vessels', 'Reproducible exposed surface area'],
    limitations: ['Adhesive lifting or air trapping beneath disk'],
    commonErrors: ['Bubbles trapped under patch', 'Wrong disk height clearance', 'Temperature set to 37 °C instead of 32 °C when method specifies skin temp'],
    safetyNotes: ['Handle solvents/patches with gloves; dispose of drug-loaded patches per hazardous waste SOP.'],
    has3DModel: false,
  },
  {
    id: 'USP-6',
    name: 'USP Apparatus 6 – Rotating Cylinder',
    shortTitle: 'Rotating Cylinder',
    principle: 'Modified Apparatus 1 replacing the basket with a stainless-steel rotating cylinder to which the transdermal system is mounted.',
    components: ['Stainless steel cylinder shaft', 'Double-sided adhesive / Cuprophan backing', 'Standard vessel', 'Water bath'],
    workingMechanism: 'Patch rotates uniformly on the outer cylinder wall, exposing its release surface to tangential medium flow.',
    typicalConfig: 'Speed and medium temperature defined by monograph/method (commonly 32 ± 0.5 °C).',
    applications: ['Transdermal patches (large area)', 'Film/matrix delivery systems'],
    advantages: ['Handles larger patch sizes cleanly', 'Uniform radial shear'],
    limitations: ['Adhesive failure during rotation'],
    commonErrors: ['Patch peeling off cylinder', 'Improper adhesive overlap'],
    safetyNotes: ['Ensure patch edge is sealed safely before spinning cylinder.'],
    has3DModel: false,
  },
  {
    id: 'USP-7',
    name: 'USP Apparatus 7 – Reciprocating Holder',
    shortTitle: 'Reciprocating Holder',
    principle: 'Sample mounted on a calibrated holder reciprocates vertically in small-volume containers of dissolution medium.',
    components: ['Reciprocating drive arm', 'Sample holder (basket, disk, rod, or cylinder)', 'Small-volume glass containers', 'Water bath'],
    workingMechanism: 'Periodic vertical movement keeps drug concentration uniform in low-volume vessels suitable for low-dose controlled-release systems.',
    typicalConfig: 'Stroke length, dip rate, holder geometry, and media volumes are strictly method-specific.',
    applications: ['Transdermal patches', 'Stents, implants, low-dose extended-release tablets/osmotic pumps'],
    advantages: ['Small vessel volume improves assay sensitivity', 'Supports automated multi-vessel transfer'],
    limitations: ['Evaporation risk in small open tubes over long multi-day runs'],
    commonErrors: ['Medium evaporation', 'Holder misalignment', 'Inadequate sealing'],
    safetyNotes: ['Use covers/seals to limit evaporation and shield moving arms.'],
    has3DModel: false,
  },
];

export const DEFAULT_DISSOLUTION_SETTINGS: DissolutionSettings = {
  moduleEnabled: true,
  allowEducationalExamples: true,
  supportedFormats: ['csv', 'xlsx', 'txt', 'json'],
  maxFileSizeMb: 15,
  extraDosageForms: [],
  defaultF2Rules: { ...DEFAULT_F2_RULES },
  aiEnabled: true,
  aiDailyLimitFree: 15,
  aiDailyLimitPro: 80,
  aiSystemPromptOverride: '',
  reportDisclaimer:
    'Educational & analytical calculation record generated by RxScholar. Not a validated GxP / 21 CFR Part 11 record. Passing dissolution or f2 similarity alone does not prove bioequivalence or authorize pharmaceutical batch release.',
  updatedAt: new Date().toISOString(),
};

export const SEED_DISSOLUTION_METHODS: DissolutionMethodRecord[] = [
  {
    id: 'dis_mth_edu_ir',
    methodCode: 'EDU-DIS-IR-001',
    name: 'Educational Example: IR Tablet Paddle Method',
    version: '1.0',
    dosageForm: 'Immediate-release tablets',
    apparatusId: 'USP-2',
    rpmOrFlowValue: 50,
    rpmOrFlowUnit: 'rpm',
    temperatureC: 37.0,
    mediumSummary: 'Phosphate buffer pH 6.8 (illustrative educational medium)',
    mediumVolumeMl: 900,
    samplingProtocol: 'constant-volume-full-replacement',
    analyticalMethod: 'UV-Visible',
    filtrationInfo: '0.45 µm syringe filter (discard initial filtrate — verify adsorption)',
    referenceSource: 'Educational example aligned conceptually with USP <711> — NOT an official product monograph.',
    notes: 'Illustrative template for learning sampling volume correction, profile plotting, and kinetics.',
    isEducationalExample: true,
    approvalStatus: 'Approved',
    approvedBy: 'system-seed',
    approvedAt: '2025-01-01T00:00:00.000Z',
    createdBy: 'system-seed',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  },
];

export const DISSOLUTION_TROUBLESHOOTING = [
  { problem: 'Coning at vessel bottom', causes: 'Dense insoluble excipients piling below paddle at low rpm.', checks: 'Observe tablet residue visually at 15–30 min.', actions: 'Review sinker/paddle speed or apparatus during authorized method development (never alter validated QC method without change control).', ref: 'FDA Dissolution Guidance' },
  { problem: 'Floating dosage form', causes: 'Trapped air, low-density matrix, waxy excipients.', checks: 'Inspect vessel surface immediately after drop.', actions: 'Evaluate validated helical wire sinker or switch to Apparatus 1 (Basket) during method development.', ref: 'USP <711>' },
  { problem: 'Air bubbles on dosage unit', causes: 'Inadequately degassed dissolution medium.', checks: 'Check fine bubbles clinging to tablet or basket mesh.', actions: 'Degas medium (vacuum/sonication/heating + filtration) prior to run.', ref: 'USP <711>' },
  { problem: 'Filter adsorption bias', causes: 'Drug binding to filter membrane (nylon/PVDF/cellulose).', checks: 'Compare centrifuged vs filtered standard solution recovery.', actions: 'Discard specified initial filtrate volume and validate filter compatibility.', ref: 'ICH Q2(R2)' },
  { problem: 'High vessel-to-vessel %RSD', causes: 'Shaft wobble, off-center vessel, temperature gradient, inconsistent tablet hardness.', checks: 'Run mechanical calibration (PVT/leveling/wobble), verify bath temp across all vessels.', actions: 'Recalibrate apparatus alignment; investigate manufacturing granulation uniformity.', ref: 'USP <711>' },
  { problem: 'Medium evaporation (long runs)', causes: 'Open or poorly sealed vessels in 12–24+ h ER tests.', checks: 'Measure vessel volume before and after run.', actions: 'Use low-evaporation vessel covers and account for mass balance.', ref: 'USP <724>' },
  { problem: 'Sticking / capping / slow wetting', causes: 'Hydrophobic drug surface, film-coat defect, low surfactant.', checks: 'Check visual disintegration vs dissolution curve lag.', actions: 'Assess wetting agent/surfactant justification under sink study during development.', ref: 'ICH Q14' },
];

export const DISSOLUTION_ACADEMY_TOPICS = [
  { id: 'd1', level: 'D.Pharm / B.Pharm', title: 'Dissolution vs Disintegration', simple: 'Disintegration breaks a solid tablet into granules; dissolution dissolves drug molecules into solution.', detail: 'Dissolution is generally more predictive of oral absorption rate for poorly soluble drugs because only dissolved molecules can permeate biological membranes.' },
  { id: 'd2', level: 'B.Pharm', title: 'Sink Conditions & Solubility', simple: 'Maintain large enough volume so dissolved drug never slows down further release.', detail: 'Sink ratio = V_actual / V_saturation. A common guideline is ≥3× (sometimes 5–10× for ER/poorly soluble APIs) measured at the exact test pH and temperature.' },
  { id: 'd3', level: 'B.Pharm / M.Pharm', title: 'Sampling Volume Correction', simple: 'Withdrawing a sample physically removes some dissolved drug from the vessel.', detail: 'With constant V, constant Vs, and full replacement: M_n = C_n·V + Vs·ΣC_i. Use generalized mass balance when replacement is partial, zero, or volume varies.' },
  { id: 'd4', level: 'M.Pharm / Research', title: 'Similarity Factor (f2)', simple: 'Single score comparing mean test vs reference dissolution curves.', detail: 'f2 = 50·log10([1 + (1/n)Σ(Rt−Tt)²]^−0.5 × 100). Valid only when test conditions, time points, variability limits, and >85% cutoff rules are satisfied. f2 alone does not prove bioequivalence.' },
  { id: 'd5', level: 'M.Pharm / Research', title: 'Staged Acceptance Criteria (Q Value)', simple: 'USP <711> uses progressive S1 (6), S2 (12), and S3 (24) unit checks against Q.', detail: 'Actual Q values and times must come strictly from the approved product monograph or validated method — never from a universal default.' },
  { id: 'd6', level: 'Research', title: 'Drug Release Kinetics & IVRT/IVPT', simple: 'Mathematical models describe release curves; IVRT/IVPT test topical/transdermal diffusion cells.', detail: 'Fit Zero-Order, First-Order, Higuchi, Korsmeyer–Peppas (Mt/M∞ ≤ 0.60), and Hixson–Crowell carefully — R² alone never proves a release mechanism. Keep IVRT/IVPT separate from tablet dissolution.' },
];

export const DISSOLUTION_MCQS = [
  {
    q: 'With V = 900 mL, Vs = 10 mL (full replacement), Label Claim = 100 mg, C1 = 10 mg/L, and C2 = 20 mg/L, what is the cumulative % released at point 2?',
    options: ['18.0%', '18.1%', '18.2%', '20.0%'],
    answer: 1,
    explanation: 'M2 = (20 × 0.9) + (10 × 0.01) = 18.0 + 0.1 = 18.1 mg → 18.1% of 100 mg label claim.',
  },
  {
    q: 'Which USP apparatus is specifically designed for floating capsules using a rotating wire-mesh enclosure?',
    options: ['USP Apparatus 1 (Basket)', 'USP Apparatus 2 (Paddle)', 'USP Apparatus 5 (Paddle over Disk)', 'USP Apparatus 6 (Rotating Cylinder)'],
    answer: 0,
    explanation: 'USP Apparatus 1 encloses capsules/floating dosage forms inside a 40-mesh rotating basket.',
  },
  {
    q: 'Does an f2 similarity factor ≥ 50 by itself prove clinical bioequivalence?',
    options: ['Yes, always', 'No — it only evaluates in vitro profile similarity under matching conditions', 'Only if n = 3 units', 'Only for zero-order release'],
    answer: 1,
    explanation: 'f2 is an in vitro comparison metric; it cannot independently establish therapeutic equivalence or bioequivalence.',
  },
];

export const DISSOLUTION_REFERENCES = [
  { code: 'USP <711>', title: 'Dissolution — general concepts for Apparatus 1–4 and staged testing (do not reproduce restricted text).' },
  { code: 'USP <724>', title: 'Drug Release — modified-release and transdermal Apparatus 5–7 conceptual framework.' },
  { code: 'ICH Q2(R2)', title: 'Validation of Analytical Procedures — specificity, linearity, accuracy, precision.' },
  { code: 'ICH Q14', title: 'Analytical Procedure Development — science-based method development concepts.' },
  { code: 'FDA Guidance', title: 'Dissolution Testing of Immediate Release Solid Oral Dosage Forms (verify current version).' },
  { code: 'EMA Guidance', title: 'Guideline on Quality of Oral Modified Release Products & Investigation of Bioequivalence.' },
  { code: 'WHO', title: 'Quality control & multisource pharmaceutical product dissolution testing principles.' },
];

export const ILLUSTRATIVE_EDUCATIONAL_PROFILES = {
  irReference: [
    { timeMin: 5, pct: 32 },
    { timeMin: 10, pct: 56 },
    { timeMin: 15, pct: 74 },
    { timeMin: 30, pct: 89 },
    { timeMin: 45, pct: 95 },
    { timeMin: 60, pct: 98 },
  ],
  erMatrix: [
    { timeMin: 30, pct: 18 },
    { timeMin: 60, pct: 30 },
    { timeMin: 120, pct: 46 },
    { timeMin: 240, pct: 68 },
    { timeMin: 360, pct: 82 },
    { timeMin: 480, pct: 91 },
  ],
};
