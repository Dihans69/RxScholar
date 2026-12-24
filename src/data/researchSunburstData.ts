export interface SunburstNode {
  name: string;
  discipline?: string;
  value?: number;
  completenessScore?: number; // 0 to 100
  missingCount?: number;
  totalDimensions?: number;
  category?: string;
  priority?: 'critical' | 'high' | 'medium';
  children?: SunburstNode[];
}

export const PHARMA_RESEARCH_TAXONOMY: SunburstNode = {
  name: 'RxScholar Pharmaceutical Sciences',
  children: [
    {
      name: 'Pharmaceutical Analysis',
      discipline: 'Pharmaceutical Analysis',
      children: [
        {
          name: 'Reversed-Phase HPLC Method Development',
          discipline: 'Pharmaceutical Analysis',
          completenessScore: 38,
          missingCount: 19,
          totalDimensions: 30,
          children: [
            { name: 'ICH Q2(R2) Validation Parameters', value: 10, category: 'analytical', priority: 'critical', completenessScore: 0 },
            { name: 'System Suitability & Resolution Equations', value: 10, category: 'fundamentals', priority: 'high', completenessScore: 100 },
            { name: 'Stationary Phase C18 Degradation Kinetics', value: 10, category: 'formulation', priority: 'critical', completenessScore: 0 },
            { name: 'Forced Degradation & Stress Testing (ICH Q1A)', value: 10, category: 'regulatory', priority: 'high', completenessScore: 0 },
            { name: 'USP <621> Compendial Specifications', value: 10, category: 'regulatory', priority: 'medium', completenessScore: 100 },
          ],
        },
        {
          name: 'LC-MS/MS Bioanalytical Method Validation',
          discipline: 'Pharmaceutical Analysis',
          completenessScore: 45,
          missingCount: 16,
          totalDimensions: 30,
          children: [
            { name: 'Electrospray Ionization (ESI) Optimization', value: 10, category: 'analytical', priority: 'high', completenessScore: 100 },
            { name: 'Matrix Effect & Internal Standard Selection', value: 10, category: 'analytical', priority: 'critical', completenessScore: 0 },
            { name: 'FDA Bioanalytical Guidance Compliance (2024)', value: 10, category: 'regulatory', priority: 'critical', completenessScore: 0 },
            { name: 'Pharmacokinetic Non-Compartmental Analysis', value: 10, category: 'clinical', priority: 'medium', completenessScore: 100 },
          ],
        },
        {
          name: 'UV-Vis Spectroscopy & Chromophore Analysis',
          discipline: 'Pharmaceutical Analysis',
          completenessScore: 78,
          missingCount: 7,
          totalDimensions: 30,
          children: [
            { name: 'Beer-Lambert Molar Absorptivity Derivation', value: 10, category: 'fundamentals', priority: 'medium', completenessScore: 100 },
            { name: 'Derivative Spectrophotometry for Multi-APIs', value: 10, category: 'analytical', priority: 'high', completenessScore: 100 },
            { name: 'Stray Light & Photometric Linearity Limits', value: 10, category: 'regulatory', priority: 'medium', completenessScore: 0 },
          ],
        },
        {
          name: 'Dissolution Testing per USP <711>',
          discipline: 'Pharmaceutical Analysis',
          completenessScore: 52,
          missingCount: 14,
          totalDimensions: 30,
          children: [
            { name: 'Apparatus 1 (Basket) vs Apparatus 2 (Paddle)', value: 10, category: 'fundamentals', priority: 'high', completenessScore: 100 },
            { name: 'Sink Conditions & Dissolution Media Selection', value: 10, category: 'formulation', priority: 'critical', completenessScore: 0 },
            { name: 'f1 / f2 Dissolution Profile Similarity Math', value: 10, category: 'fundamentals', priority: 'critical', completenessScore: 0 },
          ],
        },
      ],
    },
    {
      name: 'Pharmaceutics & Formulation',
      discipline: 'Pharmaceutics',
      children: [
        {
          name: 'Tablet Compression Dynamics & Tooling Defects',
          discipline: 'Pharmaceutics',
          completenessScore: 34,
          missingCount: 20,
          totalDimensions: 30,
          children: [
            { name: 'Heckel & Kawakita Consolidation Equations', value: 10, category: 'fundamentals', priority: 'critical', completenessScore: 0 },
            { name: 'Capping, Lamination & Sticking Mechanisms', value: 10, category: 'mechanism', priority: 'critical', completenessScore: 0 },
            { name: 'Direct Compression Excipient Compatibility', value: 10, category: 'formulation', priority: 'high', completenessScore: 100 },
            { name: 'Friability & Breaking Force Quality Standards', value: 10, category: 'regulatory', priority: 'medium', completenessScore: 100 },
          ],
        },
        {
          name: 'Lyophilization Cycle Design & Cryoprotection',
          discipline: 'Pharmaceutics',
          completenessScore: 42,
          missingCount: 17,
          totalDimensions: 30,
          children: [
            { name: 'Glass Transition (Tg\') & Collapse Temperature (Tc)', value: 10, category: 'formulation', priority: 'critical', completenessScore: 0 },
            { name: 'Primary & Secondary Drying Heat/Mass Transfer', value: 10, category: 'fundamentals', priority: 'critical', completenessScore: 0 },
            { name: 'Mannitol & Trehalose Bulking Ratios', value: 10, category: 'formulation', priority: 'high', completenessScore: 100 },
          ],
        },
        {
          name: 'Semi-Solid Rheology & Emulsification',
          discipline: 'Pharmaceutics',
          completenessScore: 65,
          missingCount: 11,
          totalDimensions: 30,
          children: [
            { name: 'Thixotropic Yield Stress & Ostwald Dilatancy', value: 10, category: 'fundamentals', priority: 'high', completenessScore: 100 },
            { name: 'HLB System & Surfactant Packing Parameter', value: 10, category: 'formulation', priority: 'medium', completenessScore: 100 },
            { name: 'Preservative Efficacy Testing (USP <51>)', value: 10, category: 'regulatory', priority: 'critical', completenessScore: 0 },
          ],
        },
      ],
    },
    {
      name: 'Pharmacology & Toxicology',
      discipline: 'Pharmacology',
      children: [
        {
          name: 'Receptor Binding Kinetics & Signal Transduction',
          discipline: 'Pharmacology',
          completenessScore: 48,
          missingCount: 15,
          totalDimensions: 30,
          children: [
            { name: 'Schild Regression & pA2 Competitive Antagonism', value: 10, category: 'fundamentals', priority: 'critical', completenessScore: 0 },
            { name: 'G-Protein Coupled Receptor (GPCR) Phosphorylation', value: 10, category: 'mechanism', priority: 'high', completenessScore: 100 },
            { name: 'Biased Agonism & Beta-Arrestin Signaling', value: 10, category: 'mechanism', priority: 'high', completenessScore: 0 },
          ],
        },
        {
          name: 'In Vivo Toxicological Screening & LD50 Protocols',
          discipline: 'Pharmacology',
          completenessScore: 56,
          missingCount: 13,
          totalDimensions: 30,
          children: [
            { name: 'OECD 423 Acute Toxic Class Method', value: 10, category: 'regulatory', priority: 'high', completenessScore: 100 },
            { name: 'IAEC & CPCSEA 3Rs Ethical Compliance', value: 10, category: 'regulatory', priority: 'medium', completenessScore: 100 },
            { name: 'Histopathological Biomarkers & Serum ALT/AST', value: 10, category: 'clinical', priority: 'critical', completenessScore: 0 },
          ],
        },
        {
          name: 'Neuropharmacology & Synaptic Transmission',
          discipline: 'Pharmacology',
          completenessScore: 68,
          missingCount: 10,
          totalDimensions: 30,
          children: [
            { name: 'GABA-A Allosteric Modulation Kinetics', value: 10, category: 'mechanism', priority: 'high', completenessScore: 100 },
            { name: 'Blood-Brain Barrier P-gp Efflux Transport', value: 10, category: 'clinical', priority: 'critical', completenessScore: 0 },
          ],
        },
      ],
    },
    {
      name: 'Pharmaceutical Biotechnology',
      discipline: 'Pharmaceutical Biotechnology',
      children: [
        {
          name: 'Monoclonal Antibodies & Bioprocess Engineering',
          discipline: 'Pharmaceutical Biotechnology',
          completenessScore: 36,
          missingCount: 19,
          totalDimensions: 30,
          children: [
            { name: 'CHO Cell Fed-Batch Culture Parameter Optimization', value: 10, category: 'fundamentals', priority: 'critical', completenessScore: 0 },
            { name: 'N-Glycosylation & Fc Effector Functions (ADCC/CDC)', value: 10, category: 'mechanism', priority: 'critical', completenessScore: 0 },
            { name: 'Protein A Chromatography & Viral Inactivation', value: 10, category: 'analytical', priority: 'high', completenessScore: 100 },
            { name: 'Subvisible Particle Characterization (USP <787>)', value: 10, category: 'regulatory', priority: 'high', completenessScore: 0 },
          ],
        },
        {
          name: 'Recombinant DNA Expression Vectors',
          discipline: 'Pharmaceutical Biotechnology',
          completenessScore: 62,
          missingCount: 11,
          totalDimensions: 30,
          children: [
            { name: 'Promoter Selection & Codon Optimization', value: 10, category: 'fundamentals', priority: 'medium', completenessScore: 100 },
            { name: 'Inclusion Body Isolation & Refolding Thermodynamics', value: 10, category: 'formulation', priority: 'critical', completenessScore: 0 },
          ],
        },
        {
          name: 'CRISPR-Cas9 Therapeutic Vector Engineering',
          discipline: 'Pharmaceutical Biotechnology',
          completenessScore: 30,
          missingCount: 21,
          totalDimensions: 30,
          children: [
            { name: 'Single-Guide RNA (sgRNA) Specificity Algorithms', value: 10, category: 'fundamentals', priority: 'critical', completenessScore: 0 },
            { name: 'Off-Target Cleavage & GUIDE-Seq Validation', value: 10, category: 'analytical', priority: 'critical', completenessScore: 0 },
            { name: 'Lipid Nanoparticle (LNP) Encapsulation Efficacy', value: 10, category: 'formulation', priority: 'high', completenessScore: 0 },
          ],
        },
      ],
    },
    {
      name: 'Biopharmaceutics & Pharmacokinetics',
      discipline: 'Biopharmaceutics',
      children: [
        {
          name: 'Bioavailability and Bioequivalence Study Design',
          discipline: 'Biopharmaceutics',
          completenessScore: 32,
          missingCount: 20,
          totalDimensions: 30,
          children: [
            { name: 'Two-Period Crossover Design & Washout Calculation', value: 10, category: 'clinical', priority: 'critical', completenessScore: 0 },
            { name: '90% Geometric Confidence Interval (80.00 - 125.00%)', value: 10, category: 'regulatory', priority: 'critical', completenessScore: 0 },
            { name: 'Cmax and AUC0-t Truncated Estimation', value: 10, category: 'fundamentals', priority: 'high', completenessScore: 100 },
          ],
        },
        {
          name: 'In Vitro-In Vivo Correlation (IVIVC)',
          discipline: 'Biopharmaceutics',
          completenessScore: 40,
          missingCount: 18,
          totalDimensions: 30,
          children: [
            { name: 'Level A Point-to-Point Deconvolution (Wagner-Nelson)', value: 10, category: 'fundamentals', priority: 'critical', completenessScore: 0 },
            { name: 'Biopharmaceutics Classification System (BCS Class I-IV)', value: 10, category: 'fundamentals', priority: 'medium', completenessScore: 100 },
            { name: 'FDA Guidance on Extended-Release Dosage Forms', value: 10, category: 'regulatory', priority: 'high', completenessScore: 0 },
          ],
        },
      ],
    },
    {
      name: 'Novel Drug Delivery Systems',
      discipline: 'Novel Drug Delivery Systems',
      children: [
        {
          name: 'Liposomal Nanocarriers and Targeted Delivery',
          discipline: 'Novel Drug Delivery Systems',
          completenessScore: 28,
          missingCount: 22,
          totalDimensions: 30,
          children: [
            { name: 'Thin-Film Hydration vs Microfluidic Self-Assembly', value: 10, category: 'formulation', priority: 'high', completenessScore: 100 },
            { name: 'Enhanced Permeability & Retention (EPR) Effect Truths', value: 10, category: 'mechanism', priority: 'critical', completenessScore: 0 },
            { name: 'PEG-Shedding & Accelerated Blood Clearance (ABC)', value: 10, category: 'clinical', priority: 'critical', completenessScore: 0 },
            { name: 'Zeta Potential & Cryo-TEM Size Polydispersity', value: 10, category: 'analytical', priority: 'high', completenessScore: 0 },
          ],
        },
        {
          name: 'Polymeric Nanoparticles for Controlled Release',
          discipline: 'Novel Drug Delivery Systems',
          completenessScore: 44,
          missingCount: 17,
          totalDimensions: 30,
          children: [
            { name: 'PLGA Copolymer Ratio & Hydrolytic Degradation', value: 10, category: 'formulation', priority: 'critical', completenessScore: 0 },
            { name: 'Higuchi & Korsmeyer-Peppas Release Kinetics', value: 10, category: 'fundamentals', priority: 'critical', completenessScore: 0 },
            { name: 'Surfactant Removal & Residual Solvents (USP <467>)', value: 10, category: 'regulatory', priority: 'high', completenessScore: 100 },
          ],
        },
      ],
    },
    {
      name: 'Medicinal Chemistry',
      discipline: 'Medicinal Chemistry',
      children: [
        {
          name: 'Structure-Activity Relationship of Beta-Lactams',
          discipline: 'Medicinal Chemistry',
          completenessScore: 72,
          missingCount: 8,
          totalDimensions: 30,
          children: [
            { name: 'Four-Membered Beta-Lactam Ring Strain Energy', value: 10, category: 'fundamentals', priority: 'medium', completenessScore: 100 },
            { name: 'Penicillinase & Carbapenemase Hydrolysis Modes', value: 10, category: 'mechanism', priority: 'high', completenessScore: 100 },
            { name: 'Suicide Inhibitors (Clavulanic Acid) Acylation', value: 10, category: 'mechanism', priority: 'high', completenessScore: 0 },
          ],
        },
        {
          name: 'Molecular Docking & QSAR Modeling',
          discipline: 'Medicinal Chemistry',
          completenessScore: 50,
          missingCount: 15,
          totalDimensions: 30,
          children: [
            { name: 'Hansch Analysis & Hammett Electronic Constants', value: 10, category: 'fundamentals', priority: 'critical', completenessScore: 0 },
            { name: 'Grid-Based Ligand Energy Evaluation (AutoDock Vina)', value: 10, category: 'analytical', priority: 'high', completenessScore: 100 },
            { name: 'Lipinski Rule of 5 and Veber Bioavailability Filters', value: 10, category: 'regulatory', priority: 'medium', completenessScore: 100 },
          ],
        },
      ],
    },
    {
      name: 'Industrial & Regulatory Pharmacy',
      discipline: 'Industrial Pharmacy',
      children: [
        {
          name: 'ICH Q8 Pharmaceutical Development & QbD',
          discipline: 'Industrial Pharmacy',
          completenessScore: 35,
          missingCount: 20,
          totalDimensions: 30,
          children: [
            { name: 'Quality Target Product Profile (QTPP) Formulation', value: 10, category: 'regulatory', priority: 'critical', completenessScore: 0 },
            { name: 'Design Space Verification & Multivariate Analysis', value: 10, category: 'fundamentals', priority: 'critical', completenessScore: 0 },
            { name: 'Process Analytical Technology (PAT) NIR Spectrometry', value: 10, category: 'analytical', priority: 'high', completenessScore: 0 },
            { name: 'Risk Assessment Matrices (FMEA / Ishikawa)', value: 10, category: 'regulatory', priority: 'high', completenessScore: 100 },
          ],
        },
        {
          name: 'Current Good Manufacturing Practice (cGMP)',
          discipline: 'Industrial Pharmacy',
          completenessScore: 66,
          missingCount: 10,
          totalDimensions: 30,
          children: [
            { name: 'Cleanroom HVAC ISO 14644 Particulate Limits', value: 10, category: 'regulatory', priority: 'medium', completenessScore: 100 },
            { name: 'Media Fill Validation for Aseptic Processing', value: 10, category: 'regulatory', priority: 'critical', completenessScore: 0 },
          ],
        },
      ],
    },
  ],
};
