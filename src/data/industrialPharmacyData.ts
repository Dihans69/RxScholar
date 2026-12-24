import { IndustrialTopicProfile, IndustrialSOP } from '../types';

export const INDUSTRIAL_PHARMACY_TOPICS: IndustrialTopicProfile[] = [
  // 1. PHARMACEUTICAL MANUFACTURING
  {
    id: 'manufacturing',
    title: 'Pharmaceutical Manufacturing & Dosage Form Engineering',
    category: 'Manufacturing & Production',
    summary:
      'Comprehensive overview of unit operations in industrial pharmaceutical manufacturing across solid, liquid, semisolid, and sterile dosage platforms.',
    definition:
      'Pharmaceutical manufacturing encompasses the end-to-end industrial scale synthesis, formulation, blending, unit processing, and filling of chemical active pharmaceutical ingredients (APIs) and excipients into safe, reproducible, bioavailable finished pharmaceutical dosage forms (FPPs).',
    scientificPrinciple:
      'Transformation of raw chemical and botanical materials into robust dosage matrices through controlled thermodynamic, rheological, and mechanical operations governed by the Biopharmaceutics Classification System (BCS), solid-state crystal polymorphism, and particle engineering.',
    processFlow: [
      {
        stepNumber: 1,
        title: 'Raw Material Dispensing & Line Clearance',
        description: 'Dispensing under reverse laminar air flow (RLAF) booths with gravimetric double-verification and line clearance certification.',
        criticalParameters: ['HEPA air velocity (0.45 m/s ± 20%)', 'Gravimetric scale calibration (±0.1%)', 'Relative humidity (<45% for hygroscopic APIs)'],
      },
      {
        stepNumber: 2,
        title: 'Milling, Micronization & Sifting',
        description: 'Size reduction via oscillatory mills, fluid energy jet mills, or multi-mills to achieve uniform particle size distribution (PSD).',
        criticalParameters: ['d90 particle size (<15 µm for poorly soluble drugs)', 'Sieve integrity', 'Milling speed (RPM)'],
      },
      {
        stepNumber: 3,
        title: 'Granulation (Wet / Dry / Direct Blend)',
        description: 'Agglomeration of fine powder particles into free-flowing, compressible granules via high shear wet granulation (HSWG) or roller compaction.',
        criticalParameters: ['Impeller & chopper motor power curve', 'Loss on Drying (LOD: 1.5 - 2.5%)', 'Granule bulk and tapped density'],
      },
      {
        stepNumber: 4,
        title: 'Final Lubrication & Compression / Encapsulation',
        description: 'Uniform distribution of lubricants (Magnesium stearate) in V-blenders or octagonal blenders followed by rotary tablet press compression.',
        criticalParameters: ['Blend uniformity (90.0 - 110.0%, RSD ≤ 5.0%)', 'Compression force (kN)', 'Turret speed (RPM)'],
      },
    ],
    equipmentAndMachinery: [
      {
        name: 'High-Shear Rapid Mixer Granulator (RMG)',
        type: 'Granulation Equipment',
        purpose: 'Intensive high-shear wet massing of powders with binder liquids.',
        operatingPrinciple: 'Bottom-driven three-bladed impeller and side-mounted high-speed cross chopper creating intense convective and shear mixing.',
      },
      {
        name: 'Fluid Bed Processor / Dryer (FBP/FBD)',
        type: 'Drying & Granulation',
        purpose: 'Rapid, uniform fluidized drying of wet granules with top/bottom spray capability.',
        operatingPrinciple: 'Heated, conditioned air is pulled through a perforated distributor plate, suspending and fluidizing the granular bed at terminal air velocity.',
      },
      {
        name: 'High-Speed Rotary Tablet Press (e.g. 45-Station B/D Tooling)',
        type: 'Solid Dosage Compression',
        purpose: 'Compression of pharmaceutical granules into uniform tablets at speeds up to 300,000 tablets/hour.',
        operatingPrinciple: 'Pre-compression and main compression rollers exerting calibrated tonnage on upper and lower punches within die cavities.',
      },
    ],
    applications: [
      'Immediate-release and sustained-release oral solid dosage tablets (OSD)',
      'Hard gelatin and HPMC capsule filling with pellets/micro-tablets',
      'Sterile parenteral lyophilized powder vials and pre-filled syringes (PFS)',
      'Metered-dose inhalers (MDI) and dry powder inhalers (DPI)',
    ],
    importantParameters: [
      { parameter: 'Particle Size Distribution (PSD)', targetRangeOrLimit: 'd50: 75-150 µm; d90: <250 µm', significance: 'Directly dictates blend flowability, content uniformity, and dissolution kinetics.' },
      { parameter: 'Loss on Drying (LOD)', targetRangeOrLimit: '1.5% - 2.5% w/w at 105°C', significance: 'Excess moisture causes tablet punch sticking; over-drying causes capping and lamination.' },
      { parameter: 'Carr’s Compressibility Index', targetRangeOrLimit: '< 15% (Excellent to Good Flow)', significance: 'Predicts powder flow through the hopper into tablet press die cavities.' },
    ],
    commonProblemsAndTroubleshooting: [
      {
        problem: 'Tablet Capping & Lamination',
        rootCause: 'Air entrapment during high-speed compression, excessive fine powders (>30% <75µm), or over-dried granules (<1% LOD).',
        correctiveAction: 'Reduce turret compression speed, increase pre-compression dwell time, re-adjust granule moisture, or use tapered dies.',
        preventiveAction: 'Optimize binder concentration in RMG and perform sifting to eliminate excess fines.',
      },
      {
        problem: 'Sticking and Picking on Punch Faces',
        rootCause: 'Excess granule moisture (>3% LOD), inadequate lubrication, or worn/scratched punch logo embossing.',
        correctiveAction: 'Dry granules to target LOD, increase magnesium stearate blending time, or apply chromium nitride punch coatings.',
        preventiveAction: 'Strict punch maintenance and visual inspection using optical profilometry.',
      },
    ],
    regulatoryReferences: [
      { organization: 'FDA', documentCode: '21 CFR Part 211', title: 'Current Good Manufacturing Practice for Finished Pharmaceuticals', url: 'https://www.accessdata.fda.gov' },
      { organization: 'WHO', documentCode: 'WHO TRS 986, Annex 2', title: 'Good Manufacturing Practices for Pharmaceutical Products: Main Principles' },
      { organization: 'ICH', documentCode: 'ICH Q8(R2)', title: 'Pharmaceutical Development (Quality by Design)' },
    ],
    relatedNoteTopics: ['pharmaceutics', 'industrial-pharmacy'],
    interactiveToolId: 'tablet-defects',
  },

  // 2. GMP (GOOD MANUFACTURING PRACTICE)
  {
    id: 'gmp',
    title: 'Good Manufacturing Practice (GMP / cGMP)',
    category: 'Quality & Compliance',
    summary:
      'Regulatory framework enforcing that medicinal products are consistently produced and controlled to the quality standards appropriate for their intended use.',
    definition:
      'Good Manufacturing Practice (GMP) is the part of Quality Assurance which ensures that pharmaceutical products are consistently manufactured, tested, and controlled in accordance with marketing authorization specifications, pharmacopoeial standards, and clinical safety profiles.',
    scientificPrinciple:
      'Quality cannot be tested into a finished product; it must be built into each step of the manufacturing lifecycle through validated facilities, calibrated equipment, qualified personnel, documented systems, and rigorous contamination controls.',
    processFlow: [
      {
        stepNumber: 1,
        title: 'Personnel Training & Hygiene Controls',
        description: 'Initial and continuing GMP training, gowning qualification, and health status monitoring for all production operators.',
      },
      {
        stepNumber: 2,
        title: 'Facility Design & HVAC Air Classification',
        description: 'Unidirectional material and personnel airlocks, pressure cascades (10-15 Pa differential), and HEPA-filtered cleanroom zoning (Grades A-D).',
      },
      {
        stepNumber: 3,
        title: 'Contamination & Cross-Contamination Control (C&C)',
        description: 'Dedicated air handling units (AHUs), closed transfer systems, campaign manufacturing, and validated cleaning limits.',
      },
      {
        stepNumber: 4,
        title: 'Batch Release by Qualified Person (QP / Head QA)',
        description: 'Comprehensive review of completed Batch Manufacturing Records, in-process controls (IPC), deviation closures, and QC Certificate of Analysis (CoA).',
      },
    ],
    equipmentAndMachinery: [
      {
        name: 'Heating, Ventilation, and Air Conditioning (HVAC) System with Terminal HEPA',
        type: 'Environmental Control',
        purpose: 'Provides controlled particulate cleanliness, temperature (20-24°C), relative humidity (30-55%), and positive pressure gradients.',
        operatingPrinciple: 'Multi-stage air filtration (G4 pre-filter, F9 intermediate, H14 HEPA 99.995% efficiency @ 0.3µm) with variable air volume (VAV) controllers.',
      },
      {
        name: 'Restricted Access Barrier Systems (RABS) & Isolators',
        type: 'Sterile Aseptic Processing',
        purpose: 'Physical barrier separation of human operators from open sterile product containers during aseptic fill-finish.',
        operatingPrinciple: 'Hermetically sealed Glovebox enclosure with continuous Grade A laminar airflow and automated VHP (Vaporized Hydrogen Peroxide) decontamination.',
      },
    ],
    applications: [
      'Commercial sterile and non-sterile pharmaceutical batch release',
      'Regulatory compliance audits by US FDA, EMA, WHO, and PIC/S',
      'Cross-contamination prevention in multi-product facilities',
    ],
    importantParameters: [
      { parameter: 'Pressure Differential Cascade', targetRangeOrLimit: '10 - 15 Pascal (0.04 - 0.06 in w.g.) between adjacent rooms', significance: 'Prevents ingress of particulates and airborne microbes from lower to higher grade cleanrooms.' },
      { parameter: 'Viable Airborne Microorganisms (Grade A)', targetRangeOrLimit: '< 1 CFU/m³', significance: 'Critical microbial limit for sterile open-vial filling.' },
      { parameter: 'Non-Viable Particulates (≥ 0.5 µm, Grade A at-rest)', targetRangeOrLimit: '≤ 3,520 particles/m³ (ISO Class 5)', significance: 'Defines cleanroom particulate standard for sterile aseptic zones.' },
    ],
    commonProblemsAndTroubleshooting: [
      {
        problem: 'Cleanroom Differential Pressure Inversion',
        rootCause: 'HVAC fan belt failure, clogged pre-filters, or multiple interlocking airlock doors forced open simultaneously.',
        correctiveAction: 'Immediate halt of aseptic filling, alarm logging, HVAC damper recalibration, and filter replacement.',
        preventiveAction: 'Automated door interlock systems with auditory alarms and building management system (BMS) continuous monitoring.',
      },
    ],
    regulatoryReferences: [
      { organization: 'EMA', documentCode: 'EU GMP Volume 4, Annex 1', title: 'Manufacture of Sterile Medicinal Products (2022 Revision)', url: 'https://health.ec.europa.eu' },
      { organization: 'PIC/S', documentCode: 'PE 009-16', title: 'Guide to Good Manufacturing Practice for Medicinal Products' },
      { organization: 'WHO', documentCode: 'WHO TRS 961, Annex 3', title: 'WHO Good Manufacturing Practices for Sterile Pharmaceutical Products' },
    ],
    relatedNoteTopics: ['quality-assurance', 'industrial-pharmacy', 'regulatory-affairs'],
    interactiveToolId: 'cleanroom-calc',
  },

  // 3. GLP (GOOD LABORATORY PRACTICE)
  {
    id: 'glp',
    title: 'Good Laboratory Practice (GLP)',
    category: 'Quality & Compliance',
    summary:
      'Quality system governing non-clinical safety studies and analytical testing to ensure study validity, reliability, and international data mutuality.',
    definition:
      'Good Laboratory Practice (GLP) is a managerial quality control system covering the organizational process and conditions under which non-clinical health and environmental safety studies (toxicology, pharmacology, analytical testing) are planned, performed, monitored, recorded, archived, and reported.',
    scientificPrinciple:
      'Ensures reproducibility and traceability of non-clinical safety data through strictly defined Study Director accountability, an independent Quality Assurance Unit (QAU), validated Standard Operating Procedures (SOPs), and ALCOA+ data integrity standards.',
    processFlow: [
      {
        stepNumber: 1,
        title: 'Study Protocol Formulation & Approval',
        description: 'Writing of detailed study plan outlining objectives, test system, doses, and endpoints, signed by the Study Director and Sponsor.',
      },
      {
        stepNumber: 2,
        title: 'Study Execution & Raw Data Capture',
        description: 'Real-time contemporaneous recording of experimental observations, instrument printouts, and balance logs following approved SOPs.',
      },
      {
        stepNumber: 3,
        title: 'Independent Quality Assurance Unit (QAU) Audits',
        description: 'Protocol audits, process-based in-life inspections, and final report data audits by independent QAU auditors.',
      },
      {
        stepNumber: 4,
        title: 'Final Report & Master Archiving',
        description: 'Compilation of the comprehensive study report with Study Director compliance statement and permanent archiving in fireproof facilities for ≥10 years.',
      },
    ],
    equipmentAndMachinery: [
      {
        name: 'Laboratory Information Management System (LIMS)',
        type: 'Digital Quality System',
        purpose: 'Electronic sample tracking, instrument integration, automated calculation, and audit trail logging compliant with 21 CFR Part 11.',
        operatingPrinciple: 'Role-based access control, cryptographic electronic signatures, and immutable database audit logs.',
      },
    ],
    applications: [
      'Pre-clinical toxicology and safety pharmacology studies (IND submissions)',
      'Mutagenicity (Ames test) and carcinogenicity non-clinical studies',
      'Environmental risk assessment (ERA) for new chemical entities',
    ],
    importantParameters: [
      { parameter: 'ALCOA+ Data Integrity', targetRangeOrLimit: '100% Attributable, Legible, Contemporaneous, Original, Accurate + Complete, Consistent, Enduring, Available', significance: 'Fundamental regulatory mandate for all laboratory raw records and electronic audit trails.' },
      { parameter: 'Archive Temperature & Humidity', targetRangeOrLimit: '20°C ± 2°C, 45% ± 5% RH', significance: 'Preserves paper raw data, microscope slides, paraffin specimen blocks, and wet tissues.' },
    ],
    commonProblemsAndTroubleshooting: [
      {
        problem: 'Non-Contemporaneous Raw Data Recording',
        rootCause: 'Operator recording balance weights or HPLC peak areas on loose paper scraps before transcribing into formal lab notebooks.',
        correctiveAction: 'Immediate issuance of a Data Integrity deviation, management inquiry, and retraining of analytical personnel.',
        preventiveAction: 'Direct instrument electronic data capture into LIMS with automated timestamping and disabling of local PC manual deletions.',
      },
    ],
    regulatoryReferences: [
      { organization: 'FDA', documentCode: '21 CFR Part 58', title: 'Good Laboratory Practice for Nonclinical Laboratory Studies' },
      { organization: 'ICH', documentCode: 'OECD GLP Principles No. 1', title: 'OECD Principles of Good Laboratory Practice' },
    ],
    relatedNoteTopics: ['quality-assurance', 'pharmaceutical-analysis'],
  },

  // 4. GDP (GOOD DISTRIBUTION PRACTICE)
  {
    id: 'gdp',
    title: 'Good Distribution Practice (GDP) & Cold Chain Management',
    category: 'Quality & Compliance',
    summary:
      'Standards ensuring the quality, physical integrity, traceability, and counterfeit security of medicines throughout the pharmaceutical supply chain.',
    definition:
      'Good Distribution Practice (GDP) is the part of Quality Assurance which ensures that the quality and therapeutic integrity of pharmaceuticals is maintained across all stages of storage, transport, and delivery from the manufacturer to the dispensing pharmacy.',
    scientificPrinciple:
      'Mitigation of physical, chemical, and biological degradation risks during transport via continuous thermal mapping, validated passive/active refrigerated shippers, shock monitoring, and serialized Track-and-Trace verification.',
    processFlow: [
      {
        stepNumber: 1,
        title: 'Warehouse Thermal Mapping (Summer & Winter)',
        description: 'Multi-point temperature and humidity data logging over 7 consecutive days to identify hot and cold spots in storage bays.',
      },
      {
        stepNumber: 2,
        title: 'Cold-Chain Packaging & Thermal Qualification',
        description: 'Pack-out of temperature-sensitive biologics/vaccines in validated vacuum-insulated panels (VIP) with phase change materials (PCM).',
      },
      {
        stepNumber: 3,
        title: 'Transit Route Risk Assessment & GPS Datalogging',
        description: 'Continuous real-time tracking of refrigerated reefer trucks with automated SMS/email alarms for temperature excursions (>8°C or <2°C).',
      },
      {
        stepNumber: 4,
        title: 'Receiving Inspection & Serialization De-commissioning',
        description: 'Inspection of tamper-evident seals, verification of datalogger graphs, and barcode scanning against national repository databases.',
      },
    ],
    equipmentAndMachinery: [
      {
        name: 'Validated Cold Rooms (2°C - 8°C) with Dual Redundant Compressors',
        type: 'Storage Infrastructure',
        purpose: 'Continuous cold storage for vaccines, monoclonal antibodies, and insulins with automatic failover generator systems.',
        operatingPrinciple: 'Microprocessor-controlled refrigeration units with dual independent Pt100 temperature sensors and continuous datalogging.',
      },
      {
        name: 'Phase Change Material (PCM) Insulated Shippers',
        type: 'Transport Packaging',
        purpose: 'Maintains 2°C to 8°C temperature control for up to 96-120 hours without external power during air and road freight.',
        operatingPrinciple: 'Latent heat absorption and release during solid-liquid phase transitions tailored at specific transition temperatures (e.g. +4°C, -21°C).',
      },
    ],
    applications: [
      'Biologic, vaccine, and mRNA lipid nanoparticle distribution',
      'DSCSA (Drug Supply Chain Security Act) 2D DataMatrix serialization',
      'Cold-chain stability maintenance across international shipping lanes',
    ],
    importantParameters: [
      { parameter: 'Refrigerated Cold Chain Storage', targetRangeOrLimit: '+2.0°C to +8.0°C (Mean Kinetic Temperature MKT ≤ 5.0°C)', significance: 'Biologics and vaccines undergo irreversible denaturation and potency loss outside this window.' },
      { parameter: 'Controlled Room Temperature (CRT)', targetRangeOrLimit: '+15.0°C to +25.0°C (Excursions permitted up to 30°C per ICH)', significance: 'Prevents accelerated chemical hydrolysis and polymorphic changes in solid tablets.' },
    ],
    commonProblemsAndTroubleshooting: [
      {
        problem: 'Cold-Chain Temperature Excursion During Air Transit',
        rootCause: 'Pallet left on airport tarmac in direct sunlight during customs clearance delay.',
        correctiveAction: 'Quarantine shipment immediately upon arrival, download datalogger data, and perform stability stability budget calculation (e.g. Arrhenius MKT).',
        preventiveAction: 'Use active temperature-controlled air freight containers (e.g. Envirotainer) for high-value biologic shipments.',
      },
    ],
    regulatoryReferences: [
      { organization: 'EMA', documentCode: 'Guidelines 2013/C 343/01', title: 'Guidelines on Good Distribution Practice of Medicinal Products for Human Use' },
      { organization: 'WHO', documentCode: 'WHO TRS 957, Annex 5', title: 'Good Distribution Practices for Pharmaceutical Products' },
    ],
    relatedNoteTopics: ['industrial-pharmacy', 'regulatory-affairs'],
  },

  // 5. VALIDATION
  {
    id: 'validation',
    title: 'Process, Cleaning & Analytical Method Validation',
    category: 'Validation & Qualification',
    summary:
      'Documented scientific evidence establishing that a specific process, cleaning procedure, or analytical method consistently produces results meeting predetermined quality attributes.',
    definition:
      'Validation is the collection and evaluation of data, from the process design stage through commercial production, which establishes scientific evidence that a manufacturing process or analytical procedure is capable of consistently delivering quality product.',
    scientificPrinciple:
      'Encompasses the 3-Stage Process Validation Lifecycle (ICH Q8/Q9/Q10 & FDA Guidance): Stage 1 (Process Design), Stage 2 (Process Qualification - PPQ), and Stage 3 (Continued Process Verification - CPV).',
    processFlow: [
      {
        stepNumber: 1,
        title: 'Validation Master Plan (VMP) & Protocol Writing',
        description: 'Establishing scope, acceptance criteria, sampling plans (e.g. 3 consecutive commercial batches), and testing matrix.',
      },
      {
        stepNumber: 2,
        title: 'Process Performance Qualification (PPQ Batches)',
        description: 'Executing commercial scale batches at predetermined operational parameter setpoints with extensive stratified sampling.',
      },
      {
        stepNumber: 3,
        title: 'Cleaning Validation Sampling (Swab & Rinse)',
        description: 'Determining Maximum Allowable Carryover (MACO) and 10 ppm / 1/1000th therapeutic dose limits; swab sampling hardest-to-clean equipment surfaces.',
      },
      {
        stepNumber: 4,
        title: 'Continued Process Verification (CPV)',
        description: 'Ongoing statistical process monitoring (Cpk, Ppk, control charts) to ensure process remains in a state of control throughout commercial lifecycle.',
      },
    ],
    equipmentAndMachinery: [
      {
        name: 'TOC (Total Organic Carbon) Analyzer for Cleaning Swabs',
        type: 'Cleaning Validation Equipment',
        purpose: 'Sub-ppm detection of residual organic drug substances and detergent residues from equipment surface swabs.',
        operatingPrinciple: 'UV/persulfate oxidation of organic carbon to CO2 followed by non-dispersive infrared (NDIR) detection or conductivity measurement.',
      },
    ],
    applications: [
      'Commercial Process Qualification (PPQ) for regulatory submission',
      'Cleaning validation across multi-product formulation suites',
      'Analytical method validation per ICH Q2(R2) for API assay and impurities',
    ],
    importantParameters: [
      { parameter: 'Process Capability Index (Cpk)', targetRangeOrLimit: 'Cpk ≥ 1.33 (Ideally ≥ 1.67)', significance: 'Statistical proof that process variability is safely within upper and lower specification limits.' },
      { parameter: 'Cleaning Validation MACO Limit', targetRangeOrLimit: '≤ 10 ppm (or ≤ 0.001 of minimum daily therapeutic dose in maximum daily dose of next product)', significance: 'Ensures zero cross-contamination toxicity in multi-product facilities.' },
    ],
    commonProblemsAndTroubleshooting: [
      {
        problem: 'Cleaning Validation Swab Recovery Below 70%',
        rootCause: 'Strong adsorption of hydrophobic API to 316L stainless steel coupons or inappropriate swab extraction solvent.',
        correctiveAction: 'Reformulate swab extraction solvent mixture (e.g. Acetonitrile:Water 70:30 with sonication) and repeat coupon recovery study.',
        preventiveAction: 'Validate recovery on specific surface finishes (Ra value) matching production vessels.',
      },
    ],
    regulatoryReferences: [
      { organization: 'FDA', documentCode: 'FDA Guidance for Industry (2011)', title: 'Process Validation: General Principles and Practices' },
      { organization: 'ICH', documentCode: 'ICH Q2(R2)', title: 'Validation of Analytical Procedures' },
      { organization: 'PIC/S', documentCode: 'PI 006-3', title: 'Recommendations on Validation Master Plan, Installation and Operational Qualification' },
    ],
    relatedNoteTopics: ['quality-assurance', 'pharmaceutical-analysis', 'industrial-pharmacy'],
    interactiveToolId: 'maco-calc',
  },

  // 6. STABILITY TESTING
  {
    id: 'stability-testing',
    title: 'ICH Stability Testing & Shelf-Life Estimation',
    category: 'Quality & Compliance',
    summary:
      'Systematic testing to provide evidence on how the quality of a drug substance or product varies with time under the influence of environmental factors (temperature, humidity, light).',
    definition:
      'Stability testing evaluates the chemical, physical, microbiological, therapeutic, and toxicological stability of pharmaceutical products over time in primary packaging to establish recommended storage conditions, re-test intervals, and formal commercial shelf-life.',
    scientificPrinciple:
      'Chemical degradation kinetics (Zero-order, First-order hydrolysis, oxidation, photolysis) modeled via the Arrhenius equation: k = A * exp(-Ea / RT), permitting accelerated degradation extrapolation and Q10 shelf-life estimation.',
    processFlow: [
      {
        stepNumber: 1,
        title: 'Forced Degradation / Stress Testing',
        description: 'Exposing drug substance to extreme conditions (acid 0.1N HCl, base 0.1N NaOH, peroxide 3% H2O2, thermal 60°C, UV light ICH Q1B) to develop stability-indicating HPLC assay methods.',
      },
      {
        stepNumber: 2,
        title: 'Accelerated Stability Testing (40°C ± 2°C / 75% RH ± 5% RH)',
        description: '6-month testing (0, 1, 2, 3, 6 months) in primary container closure systems to evaluate short-term chemical degradation and excursion tolerance.',
      },
      {
        stepNumber: 3,
        title: 'Intermediate Stability Testing (30°C ± 2°C / 65% RH ± 5% RH)',
        description: 'Mandatory 12-month study triggered when significant change occurs at accelerated conditions (e.g. >5% potency drop, degradation exceeding acceptance limit).',
      },
      {
        stepNumber: 4,
        title: 'Long-Term / Real-Time Stability Testing (Zone IVb: 30°C / 75% RH)',
        description: 'Testing for up to 36-60 months (0, 3, 6, 9, 12, 18, 24, 36 months) to substantiate labeled expiration date.',
      },
    ],
    equipmentAndMachinery: [
      {
        name: 'Walk-In Stability Climatic Chambers (ICH Zones I-IVb)',
        type: 'Environmental Simulation',
        purpose: 'Maintains ultra-stable temperature (±1.0°C) and relative humidity (±3.0% RH) with 21 CFR Part 11 compliant independent dataloggers.',
        operatingPrinciple: 'Steam boiler / ultrasonic humidifiers with dual refrigeration loops and multi-probe mapping arrays.',
      },
      {
        name: 'Photostability Testing Chamber (ICH Q1B Option 1 & 2)',
        type: 'Light Exposure Chamber',
        purpose: 'Exposes samples to ≥ 1.2 million lux-hours of visible light and ≥ 200 watt-hours/m² near-UV light.',
        operatingPrinciple: 'D65 Xenon or fluorescent lamps with spectral calibrated radiometer sensors.',
      },
    ],
    applications: [
      'Determining expiration dating for NDA/ANDA regulatory dossiers',
      'Evaluating packaging barrier efficacy (Alu-Alu vs PVC/PVDC)',
      'In-use stability testing for reconstituted multi-dose parenterals and suspensions',
    ],
    importantParameters: [
      { parameter: 'Accelerated Condition (Zone I - IV)', targetRangeOrLimit: '40.0°C ± 2.0°C / 75.0% RH ± 5.0% RH', significance: 'Standard worldwide accelerated challenge condition.' },
      { parameter: 'Zone IVb Long-Term Condition (Hot & Very Humid)', targetRangeOrLimit: '30.0°C ± 2.0°C / 75.0% RH ± 5.0% RH', significance: 'Required for global commercialization in ASEAN, Brazil, India, and Middle East.' },
      { parameter: 'Potency Drop "Significant Change" Definition', targetRangeOrLimit: '> 5.0% assay decrease from initial value', significance: 'Triggers mandatory intermediate condition testing and dossier amendment.' },
    ],
    commonProblemsAndTroubleshooting: [
      {
        problem: 'Degradation Product Exceeding ICH Q3B Qualification Threshold (0.2%)',
        rootCause: 'Moisture ingress through blister seal hydrolyzing the active ester or amide bond.',
        correctiveAction: 'Upgrade primary packaging from PVC/PVDC (WVTR ~0.6 g/m²/day) to Cold-Form Alu-Alu (WVTR ~0 g/m²/day) or add molecular sieve desiccants.',
        preventiveAction: 'Perform pre-formulation moisture sorption isotherm (DVS) studies.',
      },
    ],
    regulatoryReferences: [
      { organization: 'ICH', documentCode: 'ICH Q1A(R2)', title: 'Stability Testing of New Drug Substances and Products', url: 'https://www.ich.org' },
      { organization: 'ICH', documentCode: 'ICH Q1B', title: 'Stability Testing: Photostability Testing of New Drug Substances and Products' },
      { organization: 'WHO', documentCode: 'WHO TRS 1010, Annex 10', title: 'Stability Testing of Active Pharmaceutical Ingredients and Finished Pharmaceutical Products' },
    ],
    relatedNoteTopics: ['pharmaceutics', 'pharmaceutical-analysis', 'quality-assurance'],
    interactiveToolId: 'arrhenius-calc',
  },

  // 7. DOCUMENTATION (BMR, BPR, SOPs, CAPA)
  {
    id: 'documentation',
    title: 'Pharmaceutical Documentation, BMR/BPR & Quality Systems',
    category: 'Quality & Compliance',
    summary:
      'The foundational core of pharmaceutical GMP ensuring full traceability, data integrity, deviation management, and audit readiness.',
    definition:
      'Pharmaceutical documentation consists of all written and electronic policies, instructions, specifications, master formula records (MFR), batch manufacturing records (BMR), logbooks, standard operating procedures (SOPs), and quality records required to manufacture and release medicinal products.',
    scientificPrinciple:
      '"If it is not documented, it did not happen." Complete documentation establishes an unbroken chain of custody, enabling retrospective investigation of product failures and proving adherence to validated parameters.',
    processFlow: [
      {
        stepNumber: 1,
        title: 'Master Formula Record (MFR) Issuance',
        description: 'QA prepares, reviews, and approves the master document containing formula composition, equipment IDs, and step-by-step instructions.',
      },
      {
        stepNumber: 2,
        title: 'Batch Manufacturing Record (BMR) Execution',
        description: 'Production operators contemporaneous recording of raw material batch numbers, balance weights, IPC checks, and sign-offs.',
      },
      {
        stepNumber: 3,
        title: 'Deviation & OOS (Out of Specification) Logging',
        description: 'Any unexpected event or out-of-spec test result triggers an immediate formal Phase 1 laboratory and Phase 2 manufacturing root-cause investigation.',
      },
      {
        stepNumber: 4,
        title: 'Corrective and Preventive Actions (CAPA) Closure',
        description: 'Implementing root-cause remedies and verifying effectiveness over a designated observation period prior to final case closure.',
      },
    ],
    equipmentAndMachinery: [
      {
        name: 'Enterprise Electronic Batch Record (eBR) System',
        type: 'Digital Manufacturing Suite',
        purpose: 'Real-time paperless execution of BMRs with enforced barcode scanning, automated balance integration, and mandatory sign-offs.',
        operatingPrinciple: 'Direct interface with SCADA, PLC, and MES (Manufacturing Execution Systems) preventing human transcription errors.',
      },
    ],
    applications: [
      'Commercial batch release and regulatory submission inspection',
      'Change control management for equipment, suppliers, and processes',
      'Root cause analysis (Ishikawa Fishbone & 5-Whys) for deviations',
    ],
    importantParameters: [
      { parameter: 'BMR Review & Reconciliation Limits', targetRangeOrLimit: '98.0% - 102.0% Theoretical Yield', significance: 'Deviations outside yield limits require mandatory QA investigation for potential material loss or mix-up.' },
      { parameter: 'CAPA Effectiveness Verification Period', targetRangeOrLimit: '3 - 6 subsequent commercial batches', significance: 'Verifies that the corrective action successfully eliminated recurrence of the defect.' },
    ],
    commonProblemsAndTroubleshooting: [
      {
        problem: 'Unsigned BMR In-Process Step Discovered Post-Packaging',
        rootCause: 'Operator distraction during shift handover; lack of contemporaneous verification.',
        correctiveAction: 'Raise a Critical Deviation, interview operators, cross-verify SCADA electronic automation logs, and perform retrospective QA audit.',
        preventiveAction: 'Implement dual-operator verification checklists and shift-handover sign-off protocols.',
      },
    ],
    regulatoryReferences: [
      { organization: 'FDA', documentCode: '21 CFR § 211.188', title: 'Batch Production and Control Records' },
      { organization: 'ICH', documentCode: 'ICH Q10', title: 'Pharmaceutical Quality System' },
    ],
    relatedNoteTopics: ['quality-assurance', 'industrial-pharmacy'],
    interactiveToolId: 'bmr-checklist',
  },
];

// ==========================================
// INDUSTRIAL STANDARD OPERATING PROCEDURES (SOPs)
// ==========================================
export const INDUSTRIAL_SOPS_DATABASE: IndustrialSOP[] = [
  {
    id: 'sop-001',
    sopNumber: 'SOP-PROD-042',
    title: 'Operation, Cleaning, and Line Clearance of High-Speed Rotary Tablet Press',
    department: 'Production',
    effectiveDate: '2026-01-15',
    reviewCycle: 'Bi-annual (2 Years)',
    objective:
      'To define standard operating procedure for set-up, line clearance, operation, and routine cleaning of the 45-station rotary tablet compression machine to prevent cross-contamination and ensure tablet weight/hardness uniformity.',
    scope: 'Applicable to all commercial solid dosage compression operations in Solid Orals Manufacturing Block 2.',
    responsibilities: [
      'Production Operator: Machine assembly, tooling inspection, and continuous in-process testing.',
      'Production Officer: Verification of line clearance and initial set-up parameter approval.',
      'QA In-Process Officer: Line clearance authorization and formal BMR sign-off.',
    ],
    procedureSteps: [
      {
        step: '1. Line Clearance & Verification',
        instruction:
          'Verify that previous batch materials, rejected tablets, and cleaning logbooks have been removed from the cubicle. Confirm environmental temperature is 22°C ± 2°C and RH ≤ 45%. Obtain QA Line Clearance sticker.',
        safetyNote: 'Ensure main electrical isolator switch is locked out (LOTO) prior to touching turret.',
      },
      {
        step: '2. Tooling Inspection & Installation',
        instruction:
          'Inspect upper and lower punches for pitting, burrs, or wear using optical micrometer. Lubricate punch barrels with food-grade white oil and install into turret guided by the cam tracks.',
      },
      {
        step: '3. Feeder Set-up & Parameter Tuning',
        instruction:
          'Load validated granules into the hopper. Set main compression force to 15 kN and pre-compression to 3 kN. Run 5 manual revolutions and collect tablets for initial physical testing.',
      },
      {
        step: '4. Routine In-Process Controls (IPC)',
        instruction:
          'Sample 20 tablets every 30 minutes. Measure individual weight, thickness, hardness, and friability. Record values contemporaneously in the BMR IPC sheet.',
      },
    ],
    formsAndRecords: [
      'Form PROD-042A: Tablet Compression Line Clearance Checklist',
      'Form PROD-042B: In-Process Control Data Log Sheet',
      'Form QC-104: Punch Tooling Inspection & Maintenance Card',
    ],
  },
  {
    id: 'sop-002',
    sopNumber: 'SOP-QA-019',
    title: 'Handling and Investigation of Out-of-Specification (OOS) Test Results',
    department: 'Quality Assurance',
    effectiveDate: '2025-11-01',
    reviewCycle: 'Annual (1 Year)',
    objective:
      'To provide a structured, compliant procedure for evaluating and investigating analytical laboratory test results that fall outside pre-established compendial or in-house specification limits.',
    scope: 'Applies to all analytical testing of raw materials, in-process samples, finished products, and stability samples performed in QC laboratories.',
    responsibilities: [
      'Analyst: Immediate notification to Laboratory Supervisor without discarding test solutions.',
      'QC Manager: Conducting Phase 1 Laboratory Investigation (instrument, calibration, sample prep).',
      'QA Head: Approving Phase 2 Manufacturing Investigation and final batch disposition.',
    ],
    procedureSteps: [
      {
        step: '1. Phase 1 Laboratory Investigation (Within 24 Hours)',
        instruction:
          'Preserve all original sample preparations, HPLC vials, and mobile phases. Check calculation formulas, instrument system suitability, column performance, and balance calibration logs. Interview analyst regarding any anomalies.',
      },
      {
        step: '2. Root Cause Determination in Lab',
        instruction:
          'If a clear lab error (e.g. air bubble in flow cell, volumetric flask miscalculation) is definitively identified and documented, invalidate the original result, document CAPA, and re-test from original sample preparation.',
      },
      {
        step: '3. Phase 2 Manufacturing Investigation',
        instruction:
          'If no laboratory error is found, initiate Phase 2 investigation into manufacturing operations (weighing records, blend times, environmental excursions, raw material lots).',
      },
      {
        step: '4. Retesting & Batch Disposition',
        instruction:
          'Retesting must be performed by a second independent analyst using a pre-approved protocol with defined re-test count (e.g. n=6). Averaging out-of-spec results with in-spec retest results is strictly forbidden.',
      },
    ],
    formsAndRecords: [
      'Form QA-019A: OOS Notification & Phase 1 Laboratory Checklist',
      'Form QA-019B: Phase 2 Manufacturing Investigation Protocol',
      'Form QA-019C: OOS Final Report & Batch Disposition Summary',
    ],
  },
];
