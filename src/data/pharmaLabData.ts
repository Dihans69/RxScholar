import { LabInstrumentProfile } from '../types';

export const LAB_INSTRUMENTS_DATABASE: LabInstrumentProfile[] = [
  // 1. HPLC (HIGH PERFORMANCE LIQUID CHROMATOGRAPHY)
  {
    id: 'hplc',
    name: 'High-Performance Liquid Chromatography (HPLC / UHPLC)',
    abbreviation: 'HPLC',
    category: 'Chromatography',
    principle:
      'HPLC separates multicomponent mixtures based on differential partitioning and adsorption kinetics between a liquid mobile phase pumped under high pressure (100 - 1000 bar) and an immobilized stationary phase packed within a precision column (e.g. C18 octadecylsilane silica particles).',
    workingConcept:
      'Sample molecules in solution are injected into the pressurized mobile phase stream. Analytes with greater affinity for the non-polar stationary phase are retained longer, whereas polar analytes elute faster in reversed-phase HPLC (RP-HPLC). Eluting solute bands pass through a sensitive optical detector generating Gaussian chromatographic peaks.',
    instrumentComponents: [
      {
        name: 'Solvent Reservoir & Vacuum In-line Degasser',
        function: 'Stores HPLC-grade solvents and continuously removes dissolved atmospheric gases (O2, N2) via semi-permeable Teflon AF membranes to prevent pump cavitation and detector baseline spikes.',
        keySpecifications: '4-channel vacuum chamber, <0.5 ppm dissolved oxygen residual',
      },
      {
        name: 'High-Pressure Quaternary / Binary Solvent Delivery Pump',
        function: 'Delivers pulse-free, constant flow rate (0.1 to 5.0 mL/min) with dual reciprocating ceramic pistons and electronic pressure damping.',
        keySpecifications: 'Operating pressure up to 600 bar (HPLC) or 1300 bar (UHPLC); Flow accuracy ±0.5%',
      },
      {
        name: 'Temperature-Controlled Autosampler',
        function: 'Automated precision micro-injection of sample volumes (0.1 to 100 µL) from 96-well plates or 2 mL vials with Peltier sample cooling (4°C to 40°C).',
        keySpecifications: 'Injection volume precision RSD < 0.25%; Carryover < 0.005%',
      },
      {
        name: 'Thermostatted Column Compartment (TCC)',
        function: 'Maintains strict column temperature (ambient to 80°C) with pre-column solvent pre-heaters to stabilize retention times and improve peak symmetry.',
        keySpecifications: 'Temperature accuracy ±0.1°C',
      },
      {
        name: 'Photodiode Array (PDA / DAD) / UV-Vis Detector',
        function: 'Simultaneously captures full UV-Visible absorption spectra (190 - 800 nm) across chromatographic run for peak purity analysis and multi-wavelength quantitation.',
        keySpecifications: 'Optical resolution 1.0 nm; Flow cell pathlength 10 mm (13 µL volume)',
      },
    ],
    applications: [
      'Assay and potency determination of Active Pharmaceutical Ingredients (APIs) and finished dosage forms',
      'Related substances, degradation products, and organic impurity profiling per ICH Q3A/B limits',
      'In-vitro dissolution sample quantitation and content uniformity testing',
      'Chiral separation of enantiomeric pharmaceuticals using chiral stationary phases (CSPs)',
    ],
    importantParametersAndSST: [
      {
        parameter: 'Resolution (Rs)',
        compendialStandardOrLimit: 'Rs ≥ 1.5 (Baseline resolution between two adjacent peaks)',
        formulaOrCriteria: 'Rs = 2(tR2 - tR1) / (W1 + W2)',
        clinicalSignificance: 'Ensures accurate baseline separation and quantification of API from critical toxic degradants.',
      },
      {
        parameter: 'Theoretical Plates (N / Column Efficiency)',
        compendialStandardOrLimit: 'N ≥ 2000 plates per column (typically > 5000 for standard C18)',
        formulaOrCriteria: 'N = 16 * (tR / W)^2 = 5.545 * (tR / W0.5)^2',
        clinicalSignificance: 'Direct indicator of column packing integrity and chromatographic sharpness.',
      },
      {
        parameter: 'Tailing Factor (T / Peak Symmetry)',
        compendialStandardOrLimit: '0.8 ≤ T ≤ 1.5 (Strict limit T ≤ 2.0 per USP <621>)',
        formulaOrCriteria: 'T = W0.05 / 2f (measured at 5% peak height)',
        clinicalSignificance: 'Prevents peak tailing from co-eluting with trace impurities.',
      },
      {
        parameter: 'Relative Standard Deviation (%RSD of Peak Area)',
        compendialStandardOrLimit: '%RSD ≤ 1.0% (for n = 5 or 6 replicate injections)',
        formulaOrCriteria: '%RSD = (Standard Deviation / Mean Area) * 100',
        clinicalSignificance: 'Validates autosampler injection precision and detector response consistency.',
      },
    ],
    sampleConsiderations: {
      preparation: 'Dissolve samples in initial mobile phase composition (diluent) to avoid solvent-peak distortion. Avoid dissolving in 100% strong organic solvent if mobile phase is highly aqueous.',
      solvents: ['HPLC-grade Acetonitrile (MeCN)', 'Methanol (MeOH)', 'Milli-Q Ultrapure Water (18.2 MΩ·cm)', 'Buffer salts (Phosphate, Acetate, Formate)'],
      filtration: 'Mandatory 0.22 µm or 0.45 µm PTFE (hydrophobic/hydrophilic), PVDF, or Nylon syringe membrane filtration prior to autosampler vial transfer.',
      handlingPrecautions: [
        'Filter buffers through 0.22 µm vacuum filters daily; never use phosphate buffers older than 48h to prevent microbial growth.',
        'Never let columns dry out; store reversed-phase columns in 80:20 or 100% Acetonitrile/Methanol.',
      ],
    },
    resultInterpretation: {
      metrics: ['Retention Time (tR)', 'Peak Area and Peak Height', 'Peak Purity Angle vs Purity Threshold (PDA)', 'Signal-to-Noise Ratio (S/N)'],
      typicalOutputDescription:
        'A chromatogram plotting UV absorbance (mAU) vs Time (minutes), featuring well-separated, narrow, symmetric Gaussian peaks above a flat baseline.',
      quantitationMethods: ['External Standard Calibration Curve (Linear regression R² ≥ 0.999)', 'Internal Standard Method', 'Area Percent Normalization with response factors'],
    },
    commonErrorsAndTroubleshooting: [
      {
        symptom: 'Excessive High Column Backpressure (> 350 bar on standard HPLC)',
        probableCause: 'Blocked column inlet frit due to precipitated buffer salts or particulate matter in sample.',
        correctiveAction: 'Purge system with warm HPLC-grade water (60°C) without column, then reverse-flush column at low flow rate (0.2 mL/min) with 50:50 Water:Acetonitrile.',
      },
      {
        symptom: 'Split Peaks / Double Peaks for a Single Compound',
        probableCause: 'Void formation at the column inlet bed, mismatched sample diluent stronger than mobile phase, or partially blocked injector valve seal.',
        correctiveAction: 'Re-dissolve sample in mobile phase; replace damaged column or inlet frit.',
      },
      {
        symptom: 'Baseline Drift & Phantom Peaks During Gradient Elution',
        probableCause: 'Impure organic solvent grade, air bubbles in flow cell, or organic modifier absorbing UV at low detection wavelengths (< 210 nm).',
        correctiveAction: 'Use gradient-grade acetonitrile, degas solvents thoroughly, and apply backpressure regulator on flow cell outlet.',
      },
    ],
    maintenanceBasics: [
      'Daily flush of flow line with 90:10 Water:Organic to remove buffer salts before shutdown.',
      'Regular replacement of autosampler needle seals, pump piston seals, and purge valve PTFE frits every 6-12 months.',
      'Annual Lamp energy calibration (Deuterium lamp replacement at > 2000 hours or low intensity).',
    ],
    references: [
      { pharmacopoeiaOrGuideline: 'USP-NF', chapterNumber: '<621>', title: 'Chromatography: System Suitability and Operational Parameters' },
      { pharmacopoeiaOrGuideline: 'European Pharmacopoeia (Ph. Eur.)', chapterNumber: '2.2.46', title: 'Chromatographic Separation Techniques' },
      { pharmacopoeiaOrGuideline: 'ICH', chapterNumber: 'ICH Q2(R2)', title: 'Validation of Analytical Procedures' },
    ],
    safetyNotes: [
      'Organic solvent vapors (Acetonitrile, Methanol) are toxic; keep waste containers closed with charcoal vapor-trap exhausts.',
      'Ensure high-pressure relief limits are configured in software (e.g. max pressure 400 bar for 5µm columns).',
    ],
  },

  // 2. UV-VISIBLE SPECTROSCOPY
  {
    id: 'uv-vis',
    name: 'UV-Visible Spectrophotometry',
    abbreviation: 'UV-Vis',
    category: 'Spectroscopy',
    principle:
      'UV-Vis spectroscopy measures the attenuation of a beam of light (190 - 800 nm) as it passes through a sample. Light absorption promotes valence electrons from bonding or non-bonding orbitals to higher-energy anti-bonding molecular orbitals (π → π* and n → π* transitions in conjugated chromophores). Governed by the Beer-Lambert Law: A = ε * b * c.',
    workingConcept:
      'A polychromatic light beam from dual lamps passes through a monochromator diffraction grating to isolate monochromatic light. The beam passes through a quartz cuvette (1 cm pathlength) containing the dissolved analyte. The transmitted light intensity (I) is compared with incident reference intensity (I0) to compute Absorbance A = -log10(I/I0).',
    instrumentComponents: [
      {
        name: 'Dual Light Sources (Deuterium & Tungsten-Halogen)',
        function: 'Deuterium lamp supplies continuous radiation in the UV region (190 - 380 nm); Tungsten-halogen lamp covers the Visible/NIR region (380 - 1100 nm) with automated mirror switching.',
        keySpecifications: 'Spectral range 190 - 1100 nm',
      },
      {
        name: 'Czerny-Turner Double Monochromator',
        function: 'Diffracts polychromatic light into discrete narrow wavelengths with high spectral resolution and negligible stray light (< 0.01% T).',
        keySpecifications: 'Blazed holographic grating (1200 lines/mm), spectral bandwidth 0.5 - 2.0 nm',
      },
      {
        name: 'Matched Precision Quartz (Far-UV) Cuvettes',
        function: 'Optically transparent sample containers with exactly 10.0 mm internal optical path length.',
        keySpecifications: 'Fused synthetic silica transparent down to 190 nm',
      },
      {
        name: 'Photomultiplier Tube (PMT) / Silicon Photodiode Detector',
        function: 'Converts incident photons into proportional microampere electrical currents with linear photometric range.',
        keySpecifications: 'Photometric accuracy ±0.002 A at 1.0 A',
      },
    ],
    applications: [
      'Quantitative assay of single-component drug formulations (e.g. Paracetamol tablets, Ciprofloxacin infusions)',
      'Automated in-line multi-vessel dissolution testing sampling',
      'Determination of pKa values and ionization constants of active pharmaceutical molecules',
      'Identification testing via characteristic wavelength maxima (λmax) and specific absorbance (A 1% 1cm)',
    ],
    importantParametersAndSST: [
      {
        parameter: 'Wavelength Accuracy & Precision',
        compendialStandardOrLimit: '± 1.0 nm in UV region (190-380nm); ± 2.0 nm in Visible (380-800nm)',
        formulaOrCriteria: 'Verified using certified Holmium Oxide solution or filter (characteristic peaks at 241.1, 287.1, 361.5, 453.6, 536.4 nm)',
        clinicalSignificance: 'Ensures identical wavelength calibration across laboratory spectrophotometers.',
      },
      {
        parameter: 'Photometric Accuracy & Linearity',
        compendialStandardOrLimit: '± 0.010 Absorbance units at 235, 257, 313, 350 nm',
        formulaOrCriteria: 'Verified using Potassium Dichromate (K2Cr2O7 in 0.005M H2SO4) standard solutions',
        clinicalSignificance: 'Confirms linearity and accuracy of quantitative potency calculations.',
      },
      {
        parameter: 'Stray Light Verification',
        compendialStandardOrLimit: 'Absorbance ≥ 2.0 (Transmittance ≤ 1.0%) at 220 nm',
        formulaOrCriteria: 'Tested using 12.0 g/L Potassium Chloride (KCl) or Sodium Iodide (NaI) cut-off solutions',
        clinicalSignificance: 'Prevents false non-linear deviations from Beer-Lambert law at high concentrations.',
      },
    ],
    sampleConsiderations: {
      preparation: 'Target sample concentration producing absorbance within the linear dynamic range: 0.20 to 0.80 A (never exceed 1.5 A where stray light introduces severe non-linearity).',
      solvents: ['0.1N Hydrochloric Acid (HCl)', '0.1N Sodium Hydroxide (NaOH)', 'Methanol (UV cut-off 205 nm)', 'Acetonitrile (UV cut-off 190 nm)', 'Water (UV cut-off 190 nm)'],
      filtration: 'Avoid cloudy or turbid solutions which cause Rayleigh light scattering; filter through 0.45 µm syringe filters.',
      handlingPrecautions: [
        'Never touch the optical frosted faces of quartz cuvettes; handle only by ribbed frosted sides.',
        'Wipe optical windows with lint-free optical lens paper before insertion into the sample compartment.',
      ],
    },
    resultInterpretation: {
      metrics: ['Wavelength of Maximum Absorbance (λmax)', 'Molar Absorptivity (ε, L·mol⁻¹·cm⁻¹)', 'Specific Absorbance (A 1%, 1cm)'],
      typicalOutputDescription:
        'A UV-Vis absorption spectrum plotting Absorbance (A) vs Wavelength (nm), displaying distinct chromophore absorption bands and troughs.',
      quantitationMethods: ['Beer-Lambert formula c = A / (ε * b)', 'Linear Standard Calibration Curve with blank subtraction', 'Derivative spectrophotometry (1st/2nd derivative) for multicomponent overlapping bands'],
    },
    commonErrorsAndTroubleshooting: [
      {
        symptom: 'Negative or Fluctuating Absorbance Readings',
        probableCause: 'Improper baseline/blank zeroing, dirty cuvette optical window, or mismatched sample/reference cuvettes.',
        correctiveAction: 'Re-zero with pure diluent in both matched cuvettes; clean cuvettes in 50% nitric acid or ultrasonic alcohol bath.',
      },
      {
        symptom: 'Non-linear Standard Calibration Curve (Plateauing at High Concentration)',
        probableCause: 'Exceeding Beer-Lambert linear concentration limit (> 1.2 A), stray light leakage, or chemical dimerization of analyte.',
        correctiveAction: 'Dilute sample to fall within 0.2 - 0.8 A range and perform baseline verification.',
      },
    ],
    maintenanceBasics: [
      'Deuterium and Tungsten lamp alignment check every 6 months.',
      'Wavelength calibration verification with Holmium Oxide filter monthly.',
      'Photometric accuracy verification with Potassium Dichromate quarterly.',
    ],
    references: [
      { pharmacopoeiaOrGuideline: 'USP-NF', chapterNumber: '<857>', title: 'Ultraviolet-Visible Spectroscopy' },
      { pharmacopoeiaOrGuideline: 'Ph. Eur.', chapterNumber: '2.2.25', title: 'Absorption Spectrophotometry, Ultraviolet and Visible' },
    ],
    safetyNotes: [
      'Never look directly into the open Deuterium lamp beam; intense UV radiation causes severe corneal photochemical keratitis.',
    ],
  },

  // 3. FTIR (FOURIER TRANSFORM INFRARED SPECTROSCOPY)
  {
    id: 'ftir',
    name: 'Fourier Transform Infrared Spectroscopy (FTIR / ATR-FTIR)',
    abbreviation: 'FTIR',
    category: 'Spectroscopy',
    principle:
      'FTIR excites molecular vibrational transitions (stretching and bending modes) when infrared radiation (4000 - 400 cm⁻¹) matches the natural vibrational frequency of covalent bonds with net dipole moment changes. Generates an unequivocal molecular "fingerprint".',
    workingConcept:
      'Infrared light enters a Michelson interferometer containing a beamsplitter, fixed mirror, and moving mirror, producing an interferogram encoding all infrared frequencies simultaneously. The beam passes through the sample (or reflects via an Attenuated Total Reflectance ATR diamond crystal), and a mathematical Fourier Transform algorithm converts the time-domain interferogram into a standard frequency-domain transmittance spectrum.',
    instrumentComponents: [
      {
        name: 'Ceramic / SiC Glowbar IR Radiation Source',
        function: 'Emits stable blackbody mid-infrared radiation across 4000 to 400 cm⁻¹ with water-cooling or convection heat dissipation.',
        keySpecifications: 'Mid-IR spectral emission 7800 - 350 cm⁻¹',
      },
      {
        name: 'Michelson Interferometer with Helium-Neon (He-Ne) Reference Laser',
        function: 'Modulates IR frequencies with a moving mirror on frictionless air/magnetic bearings. The 632.8 nm He-Ne laser provides precise optical position tracking.',
        keySpecifications: 'Spectral resolution 0.5 to 4.0 cm⁻¹; Laser wavelength accuracy ±0.01 cm⁻¹',
      },
      {
        name: 'Attenuated Total Reflectance (ATR) Diamond / ZnSe Crystal Plate',
        function: 'Enables direct analysis of solid powders, tablets, and liquids without KBr pellet preparation via evanescent wave internal reflection.',
        keySpecifications: 'Monolithic single-reflection Diamond crystal; High-pressure clamping anvil up to 10,000 psi',
      },
      {
        name: 'Deuterated Triglycine Sulfate (DTGS) / MCT Detector',
        function: 'Pyroelectric DTGS detector converts modulated thermal IR interference pulses into electrical signals at room temperature.',
        keySpecifications: 'High signal-to-noise ratio > 45,000:1 for 1-minute scan',
      },
    ],
    applications: [
      'Compendial raw material identification testing for APIs and excipients against USP/EP reference standards',
      'Polymorph identification and crystalline vs amorphous phase transformation monitoring',
      'Characterization of polymer coating films and packaging elastomeric closures',
      'Identification of counterfeit or adulterated pharmaceutical drugs',
    ],
    importantParametersAndSST: [
      {
        parameter: 'Polystyrene Film Calibration Check',
        compendialStandardOrLimit: 'Peak positions within ± 1.0 cm⁻¹ at 3060.0, 2849.5, 1942.9, 1601.2, 1028.3 cm⁻¹',
        formulaOrCriteria: 'Certified 0.038 mm Polystyrene film standard per USP <854>',
        clinicalSignificance: 'Validates interferometer mirror velocity, wavelength accuracy, and laser calibration.',
      },
      {
        parameter: 'Spectral Resolution & Signal-to-Noise',
        compendialStandardOrLimit: 'Resolution 4.0 cm⁻¹ with ≥ 16 accumulated co-added scans',
        formulaOrCriteria: 'Signal peak height compared to peak-to-peak baseline noise in 2200-2000 cm⁻¹ region',
        clinicalSignificance: 'Ensures sharp functional group peak resolution without spectral distortion.',
      },
    ],
    sampleConsiderations: {
      preparation: 'ATR method: Place small quantity (~5 mg) of dry powder directly on diamond crystal and engage torque-limiting pressure clamp. KBr Pellet: Grind 1-2 mg sample with 200 mg spectroscopic KBr powder and compress under 8-10 tons hydraulic force.',
      solvents: ['Solvent-free dry solids preferred; Carbon tetrachloride (CCl4) or Nujol mineral oil mulls where applicable'],
      filtration: 'Not applicable for solid powder ATR analysis.',
      handlingPrecautions: [
        'Samples must be dry; water possesses intense, broad O-H stretching absorption bands at ~3400 cm⁻¹ and 1640 cm⁻¹ that obscure drug fingerprint peaks.',
        'Clean ATR diamond crystal with isopropanol wipes and verify background signal between every sample.',
      ],
    },
    resultInterpretation: {
      metrics: ['Wavenumber (cm⁻¹)', '% Transmittance (%T) or Absorbance (A)', 'Functional Group Region (4000 - 1500 cm⁻¹)', 'Fingerprint Region (1500 - 400 cm⁻¹)'],
      typicalOutputDescription:
        'Infrared spectrum displaying sharp vibrational dip bands (e.g. C=O carbonyl stretch at ~1700 cm⁻¹, N-H/O-H stretch at 3300-3500 cm⁻¹, C-H aromatic at 3050 cm⁻¹).',
      quantitationMethods: ['Spectral Library Search Matching (Correlation Coefficient > 0.95 vs reference standard spectrum)', 'Beer’s Law band intensity height/area for chemometric quantitation'],
    },
    commonErrorsAndTroubleshooting: [
      {
        symptom: 'Excess Atmospheric CO2 (~2350 cm⁻¹) and H2O Vapor (~3700 & ~1600 cm⁻¹) Interference',
        probableCause: 'Desiccant exhausted inside interferometer chamber or laboratory ambient humidity fluctuations between background and sample scans.',
        correctiveAction: 'Purge instrument with dry Nitrogen gas (N2) or replace internal molecular sieve desiccant cartridges; collect fresh background spectrum.',
      },
      {
        symptom: 'Weak, Flat, or Noisy Sample Bands on ATR',
        probableCause: 'Insufficient sample-to-crystal contact pressure or insufficient sample covering the diamond prism.',
        correctiveAction: 'Increase anvil pressure clamp until torque limiter clicks and verify powder fully blankets the central optical aperture.',
      },
    ],
    maintenanceBasics: [
      'Replace internal desiccant bags every 3-6 months (indicator turns from blue to pink).',
      'Perform monthly polystyrene validation film test per USP <854>.',
      'Inspect He-Ne laser voltage and replace laser tube after ~5 years of operation.',
    ],
    references: [
      { pharmacopoeiaOrGuideline: 'USP-NF', chapterNumber: '<854>', title: 'Mid-Infrared Spectroscopy' },
      { pharmacopoeiaOrGuideline: 'Ph. Eur.', chapterNumber: '2.2.24', title: 'Absorption Spectrophotometry, Infrared' },
    ],
    safetyNotes: [
      'Do not overtighten diamond anvil on metal samples to prevent diamond prism cracking.',
    ],
  },

  // 4. DISSOLUTION APPARATUS (USP APPARATUS 1-7)
  {
    id: 'dissolution',
    name: 'Tablet & Capsule Dissolution Testing Apparatus (USP Apparatus 1 & 2)',
    abbreviation: 'Dissolution Tester',
    category: 'Physical & Compendial Testing',
    principle:
      'Measures the rate and extent of drug substance release from a solid dosage form into a standardized liquid physiological dissolution medium under controlled hydrodynamics, temperature (37.0°C ± 0.5°C), and rotational agitation, establishing in-vitro in-vivo correlation (IVIVC).',
    workingConcept:
      'Dosage units are placed in precision hemispherical glass vessels (900 or 1000 mL) equipped with either rotating wire mesh baskets (Apparatus 1) or rotating paddles (Apparatus 2). Aliquots of medium are withdrawn at predetermined time intervals (e.g. 5, 10, 15, 30, 45, 60 min) using automated cannulas with inline filters, and analyzed by HPLC or UV-Vis.',
    instrumentComponents: [
      {
        name: 'Thermostatted Precision Water Bath & Circulation Heater',
        function: 'Circulates heated deionized water surrounding 6 to 8 dissolution vessels to maintain uniform temperature throughout the test.',
        keySpecifications: 'Temperature control 37.0°C ± 0.5°C with digital calibrated RTD sensors',
      },
      {
        name: 'Precision Hemispherical Borosilicate Glass Vessels (1000 mL)',
        function: 'Specially dimensioned vessels with precise hemispherical bottom geometry conforming strictly to USP dimensional tolerances.',
        keySpecifications: 'Vessel height 160-175 mm, internal diameter 98-106 mm',
      },
      {
        name: 'USP Apparatus 1 (Basket) & Apparatus 2 (Paddle) Drive Shafts',
        function: 'Electropolished 316 stainless steel or Teflon-coated shafts rotated by a synchronous variable-speed motor.',
        keySpecifications: 'Rotational speed 25 to 150 RPM (accuracy ±4%); Shaft wobble < 0.5 mm total runout',
      },
      {
        name: 'Automated Sampling Manifold with Fraction Collector / In-line UV/HPLC',
        function: 'Simultaneously draws filtered aliquots from the exact compendial sampling zone (midway between medium surface and paddle top, ≥10 mm from vessel wall).',
        keySpecifications: 'Sampling position accuracy ±1.0 mm; Syringe pump volumetric accuracy ±1%',
      },
    ],
    applications: [
      'Batch release testing and quality control of immediate, delayed, and extended-release solid dosage forms',
      'In-vitro in-vivo correlation (IVIVC) and bioequivalence waiver (Biowaiver BCS Classes 1 & 3) studies',
      'Formulation development and stability testing (detecting polymorph conversion or aging effects)',
    ],
    importantParametersAndSST: [
      {
        parameter: 'Mechanical Calibration (Enhanced Mechanical Qualification - EMQ)',
        compendialStandardOrLimit: 'Vessel verticality ≤ 0.5°, Shaft verticality ≤ 0.5°, Vessel centering ± 1.0 mm, Shaft wobble ≤ 0.5 mm',
        formulaOrCriteria: 'USP <711> & ASTM E2503-13 Mechanical Qualification Standard',
        clinicalSignificance: 'Eliminates hydrodynamic turbulence artifacts that cause high variability between vessels.',
      },
      {
        parameter: 'Dissolution Medium Deaeration',
        compendialStandardOrLimit: 'Dissolved oxygen < 6.0 mg/L (or < 40% saturation)',
        formulaOrCriteria: 'Heated to 45°C, vacuum filtered through 0.45µm, and stirred under vacuum',
        clinicalSignificance: 'Prevents air bubbles from adhering to tablet surfaces and basket screens, which falsely retards drug release.',
      },
      {
        parameter: 'Q-Value Compendial Acceptance Stages',
        compendialStandardOrLimit: 'Stage S1 (n=6): Each unit ≥ Q + 5%; Stage S2 (n=12): Average ≥ Q, no unit < Q - 15%',
        formulaOrCriteria: 'Evaluated at specified time point (e.g. Q = 80% at 30 minutes)',
        clinicalSignificance: 'Ensures consistent bioavailability and clinical therapeutic efficacy in patients.',
      },
    ],
    sampleConsiderations: {
      preparation: 'Prepare 900 mL or 500 mL degassed media (e.g. 0.1N HCl pH 1.2, Acetate buffer pH 4.5, Phosphate buffer pH 6.8). Verify vessel medium temperature reaches 37.0°C ± 0.5°C before dropping dosage units.',
      solvents: ['0.1N HCl (simulated gastric fluid without pepsin)', 'Phosphate buffer pH 6.8 (simulated intestinal fluid)', 'Surfactant media (0.1 - 2.0% SLS / Polysorbate 80 for poorly soluble BCS Class II drugs)'],
      filtration: 'Immediate in-line filtration using 10 µm Porous UHMWPE or 0.45 µm PVDF cannula filters at point of sampling to halt further dissolution in sample vials.',
      handlingPrecautions: [
        'Use spiral 316 stainless steel capsule sinkers for floating capsules to keep them anchored at the bottom center of the vessel.',
        'Never let dosage units drop off-center against the vessel sidewall.',
      ],
    },
    resultInterpretation: {
      metrics: ['Percentage Drug Released (% Dissolved vs Time)', 'Dissolution Profile Curve', 'Similarity Factor (f2) and Difference Factor (f1)'],
      typicalOutputDescription:
        'A cumulative release curve plotting % Dissolved (0 to 100%) against Time (minutes), reaching a plateau at ≥ 85% within 15-30 minutes for immediate-release tablets.',
      quantitationMethods: ['HPLC-UV or UV-Vis absorbance calculation with medium volume replacement correction formula', 'Moore & Flanner f2 comparison: f2 = 50 * log10{[1 + (1/n)∑(Rt - Tt)²]^(-0.5) * 100} (f2 between 50-100 proves profile equivalence)'],
    },
    commonErrorsAndTroubleshooting: [
      {
        symptom: 'Excessive Inter-Vessel Variability (%RSD > 10% in early time points)',
        probableCause: 'Improper medium deaeration (microbubbles on tablet), off-center vessel placement, or shaft wobble.',
        correctiveAction: 'Deaerate media by vacuum filtration at 45°C; perform full mechanical centering with centering gauge.',
      },
      {
        symptom: 'Floating Capsule Forming Gel Mass at Surface with Low Dissolution',
        probableCause: 'Failure to use USP-compliant Japanese sinker or capsule gelatin cross-linking with aldehydes.',
        correctiveAction: 'Apply standardized stainless steel wire sinkers; add enzymes (pepsin for pH 1.2 or pancreatin for pH 6.8) per USP <711> Tier 2 protocol if cross-linking is suspected.',
      },
    ],
    maintenanceBasics: [
      'Bi-annual / Annual Mechanical Qualification (centering, wobble, tilt, RPM, temperature) per ASTM E2503.',
      'Daily cleaning and rinsing of vessels, paddles, and sampling lines with deionized water.',
      'Monthly water bath algae prevention and draining/refilling.',
    ],
    references: [
      { pharmacopoeiaOrGuideline: 'USP-NF', chapterNumber: '<711>', title: 'Dissolution' },
      { pharmacopoeiaOrGuideline: 'Ph. Eur.', chapterNumber: '2.9.3', title: 'Dissolution Test for Solid Dosage Forms' },
      { pharmacopoeiaOrGuideline: 'FDA Guidance', chapterNumber: 'CDER', title: 'Dissolution Testing of Immediate Release Solid Oral Dosage Forms' },
    ],
    safetyNotes: [
      'Ensure water bath heater is never turned on without water to prevent heating element burnout.',
    ],
  },

  // 5. FRIABILITY TESTER
  {
    id: 'friability',
    name: 'Tablet Friability Tester (Roche Friabilator)',
    abbreviation: 'Friabilator',
    category: 'Physical & Compendial Testing',
    principle:
      'Evaluates the physical resistance of uncoated tablet surfaces and edges to mechanical abrasion, chipping, and breakage resulting from tumbling friction and repetitive impacts within a rotating drum.',
    workingConcept:
      'A pre-weighed sample of dedusted tablets is placed inside a transparent acrylic cylinder drum containing an internal curved baffle. The drum rotates at 25 RPM for 100 revolutions (4 minutes). In each revolution, tablets are carried up by the curved baffle and dropped 156 mm onto the drum base. Tablets are re-dusted and accurately re-weighed to compute percentage weight loss.',
    instrumentComponents: [
      {
        name: 'Transparent Acrylic Friability Drum with Curved Internal Baffle',
        function: 'Standardized drum with internal radius of 80.0 mm curved scoop baffle creating exact 156 mm free-fall trajectory.',
        keySpecifications: 'Internal drum diameter 283 - 291 mm; Depth 36 - 40 mm',
      },
      {
        name: 'Precision Synchronous Gear Motor & Revolution Counter',
        function: 'Rotates drum smoothly at 25 RPM (±1 RPM) and automatically stops after precisely 100 revolutions (or custom set count).',
        keySpecifications: 'Speed 25 ± 1 RPM; Digital counter 1 to 9999 revs',
      },
    ],
    applications: [
      'In-process and final release physical testing of uncoated pharmaceutical tablets',
      'Evaluating tablet core suitability prior to film or sugar coating operations',
      'Assessing tablet resistance to mechanical stress during high-speed packaging (blistering, bottling) and transit shipping',
    ],
    importantParametersAndSST: [
      {
        parameter: 'Compendial Friability Acceptance Limit',
        compendialStandardOrLimit: 'Percentage weight loss ≤ 1.0% w/w',
        formulaOrCriteria: '% Friability = [(Initial Weight - Final Weight) / Initial Weight] * 100',
        clinicalSignificance: 'Ensures tablets do not crumble or generate excess dust in packaging bottles or patient hands.',
      },
      {
        parameter: 'Sample Size Requirement',
        compendialStandardOrLimit: 'For unit mass ≤ 650 mg: Sample corresponding to ~6.5 g total mass; For unit mass > 650 mg: 10 whole tablets',
        formulaOrCriteria: 'USP <1216> Sample Size Mandate',
        clinicalSignificance: 'Provides statistically robust representative measurement of the batch compression run.',
      },
      {
        parameter: 'Visual Integrity Inspection',
        compendialStandardOrLimit: 'Zero cracked, split, capped, or broken tablets permitted',
        formulaOrCriteria: 'If cracked tablets are present, batch automatically FAILS regardless of % weight loss',
        clinicalSignificance: 'Detects structural compression flaws (e.g. internal lamination or weak binder bonding).',
      },
    ],
    sampleConsiderations: {
      preparation: 'Carefully de-dust tablet surfaces using a soft camel-hair brush or air blower before initial weighing on a calibrated analytical balance (±0.1 mg accuracy).',
      solvents: ['Not applicable (Dry physical test)'],
      filtration: 'Not applicable',
      handlingPrecautions: [
        'For effervescent or highly moisture-sensitive tablets, conduct friability testing in a humidity-controlled environment (< 25% RH).',
      ],
    },
    resultInterpretation: {
      metrics: ['Initial Mass (W1, g)', 'Final Dedusted Mass (W2, g)', '% Friability Loss', 'Visual Inspection of Tablet Surfaces'],
      typicalOutputDescription:
        'A single percentage weight loss value (typically 0.1% - 0.4% for well-formulated commercial tablets) with intact tablet edges.',
      quantitationMethods: ['Formula: % Loss = ((W1 - W2) / W1) * 100; Repeat with 2 additional runs (n=3) if initial result is marginally >1.0%'],
    },
    commonErrorsAndTroubleshooting: [
      {
        symptom: 'Tablets Capping or Splitting Inside Friabilator Drum',
        probableCause: 'Low binder efficiency, excessive fine powders during compression, or trapped air during high-speed tableting.',
        correctiveAction: 'Reformulate binder concentration, increase compression dwell time, or reduce compression machine turret speed.',
      },
      {
        symptom: 'Excess Weight Loss (> 1.2%) Due to Powder Dust',
        probableCause: 'Inadequate dedusting prior to initial or final analytical weighing.',
        correctiveAction: 'Ensure thorough dedusting using an automated tablet deduster or soft brush before recording balance readings.',
      },
    ],
    maintenanceBasics: [
      'Calibration of rotational speed (25 RPM) with optical tachometer annually.',
      'Inspection of acrylic drum for internal scratches, cracks, or static buildup; clean with antistatic wipes.',
    ],
    references: [
      { pharmacopoeiaOrGuideline: 'USP-NF', chapterNumber: '<1216>', title: 'Tablet Friability' },
      { pharmacopoeiaOrGuideline: 'Ph. Eur.', chapterNumber: '2.9.7', title: 'Friability of Uncoated Tablets' },
    ],
    safetyNotes: [
      'Wear safety glasses and gloves when handling potent APIs to avoid contact with tablet dust fragments.',
    ],
  },

  // 6. pH METER & POTENTIOMETER
  {
    id: 'ph-meter',
    name: 'Pharmaceutical pH Meter & Potentiometric Titrator',
    abbreviation: 'pH Meter',
    category: 'General Analytical',
    principle:
      'Measures the hydrogen ion activity (pH = -log[aH+]) in aqueous solutions potentiometrically using a glass-membrane indicator electrode and an Ag/AgCl reference electrode governed by the Nernst Equation: E = E0 - (2.303 RT / F) * pH.',
    workingConcept:
      'When the thin, hydrated glass bulb is immersed in solution, an ion exchange equilibrium occurs between H+ ions in solution and Na+/Li+ ions in the hydrated gel layer of the glass membrane, generating a millivolt potential difference proportional to pH (theoretical Nernstian slope: 59.16 mV/pH unit at 25°C). An internal temperature sensor (Pt100/Pt1000) automatically compensates for temperature variations (ATC).',
    instrumentComponents: [
      {
        name: 'Combination Glass-Reference Electrode with Ag/AgCl Reference',
        function: 'Houses both pH-sensitive hydrated glass bulb and stable Silver/Silver Chloride reference element with ceramic/porous Teflon liquid junction.',
        keySpecifications: 'Measurement range pH 0.00 to 14.00; Operating temp 0 to 100°C',
      },
      {
        name: 'Automatic Temperature Compensation (ATC) Pt1000 Probe',
        function: 'Measures exact sample temperature in real-time and dynamically adjusts the Nernstian slope factor.',
        keySpecifications: 'Temperature accuracy ±0.1°C',
      },
      {
        name: 'High-Input Impedance Digital Electrometer (> 10^12 Ohms)',
        function: 'Measures electrode microvolt potentials without drawing current to prevent polarization of the high-resistance glass membrane.',
        keySpecifications: 'Input impedance > 10^12 Ω; Resolution 0.001 pH / 0.1 mV',
      },
    ],
    applications: [
      'pH verification of injectable parenteral formulations (target pH 3.5 - 8.5 to prevent tissue necrosis and phlebitis)',
      'Buffer preparation for HPLC mobile phases and dissolution media',
      'Stability monitoring (detecting acid/base catalytic drug hydrolysis)',
      'Potentiometric non-aqueous titration of weakly basic and acidic APIs',
    ],
    importantParametersAndSST: [
      {
        parameter: 'Electrode Slope Efficiency',
        compendialStandardOrLimit: '95.0% to 105.0% (Nernstian slope: 56.2 - 62.1 mV/pH at 25°C)',
        formulaOrCriteria: 'Calculated by meter during 2-point or 3-point calibration',
        clinicalSignificance: 'Electrode slope < 95% indicates membrane dehydration, reference junction fouling, or aging.',
      },
      {
        parameter: 'Calibration Buffer Verification',
        compendialStandardOrLimit: 'Readings within ± 0.02 pH units of standard NIST/USP buffer values (pH 4.01, 7.00, 10.01)',
        formulaOrCriteria: 'USP <791> Calibration Mandate',
        clinicalSignificance: 'Ensures measurement accuracy for critical sterile parenteral solutions.',
      },
    ],
    sampleConsiderations: {
      preparation: 'Allow sample and calibration buffers to equilibrate to the same temperature (ideally 25.0°C ± 2.0°C) with gentle magnetic stirring during measurement.',
      solvents: ['Deionized water (CO2-free freshly boiled)', 'Non-aqueous solvents (Glacial acetic acid, Acetonitrile for non-aqueous titrations)'],
      filtration: 'Not typically required unless particulate slurry fouls liquid junction.',
      handlingPrecautions: [
        'Never store pH electrode dry or in pure deionized water; always store immersed in 3M KCl electrolyte storage solution to keep the glass hydration layer intact.',
        'Rinse electrode with deionized water between readings and blot gently with lint-free tissue (never rub, which induces electrostatic charge).',
      ],
    },
    resultInterpretation: {
      metrics: ['pH Value (to 2 decimal places)', 'Potential (mV)', 'Temperature (°C)'],
      typicalOutputDescription:
        'A stabilized digital reading (e.g. pH 7.42 at 25.1°C, potential -24.8 mV) with calibration slope 98.4%.',
      quantitationMethods: ['Direct potentiometric readout against calibrated 3-point buffer standard curves'],
    },
    commonErrorsAndTroubleshooting: [
      {
        symptom: 'Sluggish Response / Drifting Readings (> 30 seconds to stabilize)',
        probableCause: 'Clogged ceramic reference junction due to protein or organic precipitate, or depleted 3M KCl internal electrolyte.',
        correctiveAction: 'Soak electrode in 0.1M HCl or 1% pepsin solution for 15 minutes, drain and refill with fresh 3M KCl reference solution.',
      },
      {
        symptom: 'Alkaline Error at High pH (> 11.0)',
        probableCause: 'Sodium ion interference in high-alkali solutions substituting for H+ at the glass membrane.',
        correctiveAction: 'Use specialized low-sodium error glass electrodes (e.g. high-alkali glass) for high pH titrations.',
      },
    ],
    maintenanceBasics: [
      'Daily 2-point or 3-point calibration before first use with fresh traceable buffers.',
      'Weekly inspection of 3M KCl reference filling level (keep filled to within 1 cm of filling hole).',
      'Electrode replacement every 12-18 months depending on sample workload.',
    ],
    references: [
      { pharmacopoeiaOrGuideline: 'USP-NF', chapterNumber: '<791>', title: 'pH Determination' },
      { pharmacopoeiaOrGuideline: 'Ph. Eur.', chapterNumber: '2.2.3', title: 'Potentiometric Determination of pH' },
    ],
    safetyNotes: [
      'Standard laboratory PPE; handle strong acids and bases (0.1N HCl, 0.1N NaOH) with care.',
    ],
  },
];
