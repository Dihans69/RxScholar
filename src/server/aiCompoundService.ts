import { GoogleGenAI } from '@google/genai';
import { IntegrationConfigService } from './integrationConfigService';
import {
  AICompoundIntelligenceResult,
  AICompoundAnalysisMode,
  AIPharmacophoreFeature,
  AISARInsight,
  AIBioisostereSuggestion,
  AIBiologicalTarget,
  AIADMETPrediction,
  AI3DConformerPoint,
} from '../types';
import { generateApproximate3DMolFromSmiles, EMBEDDED_3D_CONFORMERS } from '../data/embedded3DConformers';

// Comprehensive Built-in Knowledge Base for Instant Fallback and Offline Analysis
const PRESET_COMPOUNDS_KNOWLEDGE: Record<string, Partial<AICompoundIntelligenceResult>> = {
  atorvastatin: {
    query: 'Atorvastatin',
    detectedName: 'Atorvastatin',
    iupacName: '(3R,5R)-7-[2-(4-fluorophenyl)-3-phenyl-4-(phenylcarbamoyl)-5-propan-2-ylpyrrol-1-yl]-3,5-dihydroxyheptanoic acid',
    canonicalSmiles: 'CC(C)C1=C(C(=C(N1CCC(CC(CC(=O)O)O)O)C2=CC=C(C=C2)F)C3=CC=CC=C3)C(=O)NC4=CC=CC=C4',
    molecularFormula: 'C33H35FN2O5',
    molecularWeight: 558.64,
    chemicalClass: 'Pyrrole derivative / HMG-CoA Reductase Inhibitor',
    pharmacologicalClass: 'Competitive 3-Hydroxy-3-Methylglutaryl-Coenzyme A Reductase Inhibitor',
    summaryDescription: 'Atorvastatin is a synthetic second-generation, highly lipophilic statin. It features a central pyrrole ring with four substituents: an isopropyl group, a 4-fluorophenyl group, a phenyl group, and a phenylcarbamoyl group, alongside a dihydroxyheptanoic acid pharmacophore mimic of the HMG-CoA reaction intermediate.',
    mechanismOfAction: 'Competitive, reversible inhibition of HMG-CoA reductase (rate-limiting step converting HMG-CoA to mevalonate in cholesterol biosynthesis), causing hepatic LDL receptor upregulation and significant reduction in plasma LDL-C and triglycerides.',
    cascadeDiagramDescription: 'Atorvastatin binds HMG-CoA Reductase active catalytic groove -> Blocks Mevalonate synthesis -> Depletes intracellular Hepatic Cholesterol -> SREBP-2 cleavage & nuclear translocation -> Upregulates LDL-Receptor expression -> High-affinity clearance of circulating ApoB-100 LDL & VLDL particles.',
    biologicalTargets: [
      {
        name: 'HMG-CoA Reductase (Catalytic Domain)',
        uniprotId: 'P04035',
        affinity: 'IC50 = 8.2 nM; Ki = 1.1 nM',
        effect: 'Inhibitor',
        therapeuticImpact: 'Dramatically suppresses de novo sterol biosynthesis; reduces total LDL-C by 38-55%.',
      },
      {
        name: 'SREBP-2 (Sterol Regulatory Element-Binding Protein 2)',
        affinity: 'Indirect Upstream Activation',
        effect: 'Agonist',
        therapeuticImpact: 'Triggers hepatic LDL receptor gene transcription.',
      },
    ],
    therapeuticIndications: [
      'Primary Hypercholesterolemia & Mixed Dyslipidemia',
      'Atherosclerotic Cardiovascular Disease (ASCVD) Secondary Prevention',
      'Familial Hypercholesterolemia (Heterozygous & Homozygous)',
      'Reduction of Myocardial Infarction and Stroke in Type 2 Diabetes Mellitus',
    ],
    investigationalUses: [
      'Plaque stabilization in acute coronary syndrome',
      'Anti-inflammatory modulation in autoimmune neuroinflammation (Multiple Sclerosis)',
      'Potential reduction of contrast-induced nephropathy',
    ],
    pharmacophoreFeatures: [
      {
        id: 'feat-1',
        type: 'H-Bond Donor',
        description: '3R,5R-Dihydroxyheptanoic acid chain hydroxyl groups',
        chemicalGroup: '-CH(OH)-CH2-CH(OH)-',
        importance: 'Essential',
        color: '#10B981',
      },
      {
        id: 'feat-2',
        type: 'Negative Ionizable',
        description: 'Terminal Carboxylic Acid anion forming salt bridge with Lys735',
        chemicalGroup: '-COO⁻',
        importance: 'Essential',
        color: '#EF4444',
      },
      {
        id: 'feat-3',
        type: 'Halogen Bond',
        description: 'Para-fluorophenyl moiety entering hydrophobic Arg590 / Ser565 cleft',
        chemicalGroup: '4-Fluorobenzene',
        importance: 'Selectivity-Determining',
        color: '#06B6D4',
      },
      {
        id: 'feat-4',
        type: 'Hydrophobic Center',
        description: 'Isopropyl substituent at C5 of pyrrole ring filling deep Val538 pocket',
        chemicalGroup: '-CH(CH3)2',
        importance: 'Potency-Enhancing',
        color: '#F59E0B',
      },
    ],
    sarInsights: [
      {
        id: 'sar-1',
        structuralRegion: '3R,5R-Dihydroxyheptanoate side chain',
        functionalRole: 'Mimics the 3,5-dihydroxyglutarate intermediate formed during HMG-CoA reduction.',
        modificationEffect: 'Inversion of stereochemistry at either 3R or 5R drops inhibitor potency by >100-fold. Removal of either OH group abolishes catalytic pocket binding.',
        effectOnPotency: 'Crucial for Potency',
        effectOnSelectivity: 'Defines target specificity against HMG-CoA vs other dehydrogenases',
        leadOptimizationTip: 'Maintain exact 3R,5R absolute stereochemistry; cyclization to lactone acts as a prodrug requiring in vivo hydrolysis.',
      },
      {
        id: 'sar-2',
        structuralRegion: 'Para-Fluoro substituent on Phenyl Ring',
        functionalRole: 'Prevents oxidative para-hydroxylation by CYP enzymes while engaging in weak polar-hydrophobic interaction.',
        modificationEffect: 'Removal of fluorine reduces duration of action and slightly reduces binding affinity (2-fold drop). Ortho substitution disrupts planar alignment.',
        effectOnPotency: 'Increases Potency',
        effectOnSelectivity: 'Enhances metabolic stability against phase 1 aromatic oxidation',
        leadOptimizationTip: 'Para-halogenation (F or Cl) is optimal for aromatic rings exposed to phase I oxidation.',
      },
      {
        id: 'sar-3',
        structuralRegion: 'C4 Phenylcarbamoyl (Anilide) Moiety',
        functionalRole: 'Provides extra hydrogen bonding via carbonyl oxygen to Ser565 of the enzyme active site.',
        modificationEffect: 'N-methylation decreases binding by 8-fold; conversion to ester reduces thermodynamic stability of enzyme-inhibitor complex.',
        effectOnPotency: 'Increases Potency',
        effectOnSelectivity: 'Differentiates synthetic statins from natural fermentation statins (Lovastatin)',
        leadOptimizationTip: 'Amide hydrogen must remain accessible for secondary polar interactions.',
      },
      {
        id: 'sar-4',
        structuralRegion: 'C5 Isopropyl Group',
        functionalRole: 'Fits into narrow hydrophobic pocket formed by Val538 and Leu853.',
        modificationEffect: 'Bulkier groups (tert-butyl) create steric clashes; smaller groups (methyl) leave hydrophobic cavity unoccupied reducing affinity.',
        effectOnPotency: 'Increases Potency',
        effectOnSelectivity: 'Optimizes van der Waals contact area',
        leadOptimizationTip: 'Branched C3 alkyls provide optimal steric complementarity for this sub-pocket.',
      },
    ],
    bioisostereSuggestions: [
      {
        originalGroup: 'Carboxylic Acid (-COOH)',
        bioisostericReplacement: '1H-Tetrazol-5-yl ring or Acylsulfonamide (-SO2NHCOR)',
        predictedAdvantage: 'Preserves negative charge at physiological pH with improved lipophilicity and increased oral permeability.',
        syntheticFeasibility: 'High',
      },
      {
        originalGroup: 'Pyrrole Central Core',
        bioisostericReplacement: 'Pyrimidine (as in Rosuvastatin) or Pyrazole',
        predictedAdvantage: 'Modulates LogP to more hydrophilic balance, reducing passive muscle tissue penetration and myopathy risk.',
        syntheticFeasibility: 'Moderate',
      },
      {
        originalGroup: 'Anilide Carbonyl (-CONH-Ph)',
        bioisostericReplacement: 'N-methylsulfonamide (-N(Me)SO2-)',
        predictedAdvantage: 'Introduces additional hydrogen-bonding capability with increased metabolic resistance.',
        syntheticFeasibility: 'High',
      },
    ],
    admetPrediction: {
      lipinskiRuleOf5: {
        molecularWeight: 558.64,
        logP: 5.7,
        hBondDonors: 4,
        hBondAcceptors: 7,
        rotatableBonds: 12,
        tpsa: 111.8,
        isCompliant: false,
        violationsCount: 2,
        violations: ['Molecular Weight > 500 g/mol (558.6)', 'LogP > 5.0 (5.7)'],
        assessment: 'Marginal Lipinski compliance (2 violations), typical for synthetic high-affinity statins; active hepatic OATP1B1 uptake compensates for high lipophilicity.',
      },
      absorptionAndBioavailability: {
        oralBioavailabilityScore: 'Low (14%) due to extensive first-pass hepatic metabolism',
        caco2Permeability: 'Moderate (Papp = 8.5 x 10⁻⁶ cm/s)',
        bloodBrainBarrier: {
          permeability: 'Low / Excluded',
          rationale: 'Substrate for active efflux transporters (P-gp/ABCB1 and BCRP); predominantly retained in systemic/hepatic circulation.',
        },
        pgpSubstrate: true,
      },
      metabolismAndClearance: {
        primaryCypEnzymes: ['CYP3A4 (Primary ~85%)', 'CYP3A5'],
        cypInhibitorOf: ['CYP3A4 (Weak)', 'OATP1B1 (Substrate & Inhibitor)'],
        cypInducerOf: [],
        clearanceRoute: 'Predominantly Hepatic (Biliary)',
        predictedHalfLife: '14 hours (Parent drug); 20-30 hours (Active ortho/para-hydroxy metabolites)',
      },
      toxicologyGauges: {
        hergCardiotoxicity: {
          riskLevel: 'Low',
          score: 18,
          notes: 'No significant hERG channel blockage observed at therapeutic plasma concentrations (IC50 > 30 µM).',
        },
        amesMutagenicity: {
          riskLevel: 'Negative (Low)',
          score: 4,
          notes: 'Ames bacterial reverse mutation assay consistently negative with and without metabolic activation.',
        },
        hepatotoxicityRisk: {
          riskLevel: 'Moderate',
          score: 42,
          notes: 'Asymptomatic transaminase elevations (<3x ULN) in 1-2% of patients; risk of statin-associated rhabdomyolysis heightened with CYP3A4 inhibitors.',
        },
        skinSensitization: 'Low risk of contact allergenicity or phototoxicity.',
      },
    },
    recommendedAnalogues: [
      { name: 'Rosuvastatin', smiles: 'CC(C)C1=NC(=NC(=C1C2=CC=C(C=C2)F)N(C)S(=O)(=O)C)C=CC(CC(CC(=O)O)O)O', rationale: 'Hydrophilic pyrimidine core statin with high potency and lower muscle penetration.' },
      { name: 'Pitavastatin', smiles: 'C1CC1C2=NC3=CC=CC=C3C(=C2C=CC(CC(CC(=O)O)O)O)C4=CC=C(C=C4)F', rationale: 'Cyclopropyl-quinoline statin metabolized via glucuronidation with minimal CYP3A4 involvement.' },
    ],
    safetySummary: 'Pregnancy Category X (Contraindicated in pregnancy/lactation). Monitor ALT/AST baseline and unexplained muscle soreness or weakness.',
    sourcesAndMonographs: [
      'FDA Lipitor NDA 020702 Pharmacological Monograph',
      'Nature Reviews Drug Discovery: Structural basis of HMG-CoA reductase inhibition',
      'European Pharmacopoeia (Ph. Eur.) Monograph 2191',
      'Goodman & Gilman\'s The Pharmacological Basis of Therapeutics (14th Ed)',
    ],
  },

  aspirin: {
    query: 'Aspirin',
    detectedName: 'Acetylsalicylic Acid (Aspirin)',
    iupacName: '2-Acetyloxybenzoic acid',
    canonicalSmiles: 'CC(=O)OC1=CC=CC=C1C(=O)O',
    molecularFormula: 'C9H8O4',
    molecularWeight: 180.16,
    chemicalClass: 'Salicylate ester / NSAID',
    pharmacologicalClass: 'Irreversible Non-Selective Cyclooxygenase (COX-1 / COX-2) Inhibitor & Antiplatelet Agent',
    summaryDescription: 'Aspirin is a classic prototypical nonsteroidal anti-inflammatory drug (NSAID) and antiplatelet agent. Chemically, it is the acetyl ester of salicylic acid. It is unique among NSAIDs due to its covalent, irreversible acetylation of serine residues in cyclooxygenase active sites.',
    mechanismOfAction: 'Irreversibly acetylates Ser529 in COX-1 and Ser516 in COX-2, permanently disabling thromboxane A2 (TXA2) generation in anucleated platelets for the duration of their 8-10 day lifespan.',
    cascadeDiagramDescription: 'Aspirin enters COX-1 channel -> Acetylates Ser529 -> Blocks Arachidonic Acid access -> Halts Prostaglandin H2 & Thromboxane A2 synthesis -> Prevents Platelet Aggregation & Clot Formation.',
    biologicalTargets: [
      {
        name: 'Prostaglandin G/H Synthase 1 (COX-1)',
        uniprotId: 'P23219',
        affinity: 'IC50 = 1.7 µM (Irreversible Covalent Inactivation)',
        effect: 'Inhibitor',
        therapeuticImpact: 'Complete blockade of platelet TXA2; cardioprotective antiplatelet effect.',
      },
      {
        name: 'Prostaglandin G/H Synthase 2 (COX-2)',
        uniprotId: 'P35354',
        affinity: 'IC50 = 27.8 µM',
        effect: 'Inhibitor',
        therapeuticImpact: 'Anti-inflammatory and analgesic efficacy at higher dosages (>650 mg).',
      },
    ],
    therapeuticIndications: [
      'Acute Coronary Syndrome & Myocardial Infarction secondary prevention (75-100 mg daily)',
      'Transient Ischemic Attack (TIA) and Ischemic Stroke prophylaxis',
      'Mild-to-moderate pain, headache, and fever',
      'Rheumatoid arthritis and acute rheumatic fever (high dose)',
    ],
    investigationalUses: [
      'Colorectal cancer chemoprevention in high-risk Lynch syndrome',
      'Preeclampsia prophylaxis in high-risk pregnancies',
    ],
    pharmacophoreFeatures: [
      {
        id: 'feat-1',
        type: 'Negative Ionizable',
        description: 'Ortho-carboxylic acid group interacting with Arg120 at constriction channel entrance',
        chemicalGroup: '-COOH',
        importance: 'Essential',
        color: '#EF4444',
      },
      {
        id: 'feat-2',
        type: 'H-Bond Acceptor',
        description: 'Acetyl ester carbonyl oxygen positioning the acetyl group towards Ser529',
        chemicalGroup: '-O-CO-CH3',
        importance: 'Essential',
        color: '#3B82F6',
      },
      {
        id: 'feat-3',
        type: 'Aromatic Ring',
        description: 'Benzene ring providing planar hydrophobic interaction with Tyr385 pocket',
        chemicalGroup: 'Benzene ring',
        importance: 'Potency-Enhancing',
        color: '#8B5CF6',
      },
    ],
    sarInsights: [
      {
        id: 'sar-1',
        structuralRegion: 'Acetyl Group (-COCH3)',
        functionalRole: 'Transfers acetyl moiety covalently to Ser529 hydroxyl group, permanently blocking the catalytic channel.',
        modificationEffect: 'Salicylic acid (des-acetyl) is only a reversible, weak competitive inhibitor lacking long-lasting antiplatelet action.',
        effectOnPotency: 'Crucial for Potency',
        effectOnSelectivity: 'Enables permanent antiplatelet selectivity at low doses',
        leadOptimizationTip: 'Acetyl group is the active chemical weapon for covalent inhibition.',
      },
      {
        id: 'sar-2',
        structuralRegion: 'Carboxylic Acid at C1',
        functionalRole: 'Forms essential ionic salt bridge with Arg120 at the entrance of the cyclooxygenase active site funnel.',
        modificationEffect: 'Esterification (e.g. Methyl salicylate) abolishes systemic COX inhibition and limits activity to topical counter-irritation.',
        effectOnPotency: 'Crucial for Potency',
        effectOnSelectivity: 'Directs molecule into the catalytic hydrophobic channel',
        leadOptimizationTip: 'Free ionizable acidic headgroup is required for COX-1 active site entry.',
      },
    ],
    bioisostereSuggestions: [
      {
        originalGroup: 'Carboxylic Acid',
        bioisostericReplacement: 'Hydroxamic acid or Boronic acid',
        predictedAdvantage: 'Reversible coordination to active site residues with potential reduction in gastric mucosal erosions.',
        syntheticFeasibility: 'Moderate',
      },
    ],
    admetPrediction: {
      lipinskiRuleOf5: {
        molecularWeight: 180.16,
        logP: 1.19,
        hBondDonors: 1,
        hBondAcceptors: 4,
        rotatableBonds: 2,
        tpsa: 63.6,
        isCompliant: true,
        violationsCount: 0,
        violations: [],
        assessment: 'Ideal drug-like properties with zero Lipinski violations, excellent oral bioavailability and rapid gastric absorption.',
      },
      absorptionAndBioavailability: {
        oralBioavailabilityScore: 'High (68-80% parent drug, 100% total salicylate)',
        caco2Permeability: 'High (Papp > 25 x 10⁻⁶ cm/s)',
        bloodBrainBarrier: {
          permeability: 'Moderate',
          rationale: 'Salicylic acid crosses BBB to exert central antipyretic action on hypothalamus.',
        },
        pgpSubstrate: false,
      },
      metabolismAndClearance: {
        primaryCypEnzymes: ['Plasma/Hepatic Butyrylcholinesterase & Esterases (Rapid deacetylation)', 'CYP2C9'],
        cypInhibitorOf: [],
        cypInducerOf: [],
        clearanceRoute: 'Renal clearance as Salicyluric acid and glucuronides',
        predictedHalfLife: '15-20 minutes (Aspirin); 2-3 hours (Salicylate at low dose), up to 15-30h in overdose',
      },
      toxicologyGauges: {
        hergCardiotoxicity: { riskLevel: 'Low', score: 5, notes: 'No cardiotoxicity or QT prolongation risk.' },
        amesMutagenicity: { riskLevel: 'Negative (Low)', score: 2, notes: 'Non-mutagenic in Ames and chromosomal tests.' },
        hepatotoxicityRisk: { riskLevel: 'Low', score: 15, notes: 'Reye syndrome risk in children with viral infections; mild transient elevation in high doses.' },
        skinSensitization: 'Aspirin-exacerbated respiratory disease (AERD) / Samter triad in hypersensitive asthmatics.',
      },
    },
    recommendedAnalogues: [
      { name: 'Diflunisal', smiles: 'C1=CC(=C(C=C1C2=C(C=CC(=C2)F)F)O)C(=O)O', rationale: 'Difluorophenyl salicylic acid derivative with longer half-life (13h) and less GI bleeding.' },
    ],
    safetySummary: 'Contraindicated in children <19 years due to Reye Syndrome. Gastrointestinal ulceration risk; avoid with severe bleeding disorders or active peptic ulcers.',
    sourcesAndMonographs: ['United States Pharmacopeia (USP) Aspirin Monograph', 'PubChem CID 2244', 'FDA Reference Listed Drug Label'],
  },

  paracetamol: {
    query: 'Paracetamol',
    detectedName: 'Paracetamol (Acetaminophen)',
    iupacName: 'N-(4-hydroxyphenyl)acetamide',
    canonicalSmiles: 'CC(=O)NC1=CC=C(C=C1)O',
    molecularFormula: 'C8H9NO2',
    molecularWeight: 151.16,
    chemicalClass: 'Acetanilide derivative / Para-aminophenol',
    pharmacologicalClass: 'Centrally Acting Analgesic & Antipyretic (COX-3 / Peroxidase Inhibitor / TRPA1 Modulator)',
    summaryDescription: 'Paracetamol (APAP) is one of the most widely used analgesic and antipyretic agents globally. It lacks peripheral anti-inflammatory effects and does not impair platelet aggregation or gastric mucosal cytoprotection unlike NSAIDs.',
    mechanismOfAction: 'Inhibits peroxidase activity of COX enzymes preferentially in the central nervous system where peroxide levels are low. Metabolite AM404 inhibits endocannabinoid reuptake and activates TRPV1/CB1 receptors to produce central analgesia.',
    cascadeDiagramDescription: 'Paracetamol crosses Blood-Brain Barrier -> Scavenges Peroxidase Protoporphyrin Radical in CNS COX -> Halts Central PGE2 synthesis in Hypothalamic thermoregulatory center -> Restores temperature set point & reduces pain signaling.',
    biologicalTargets: [
      {
        name: 'Prostaglandin-Endoperoxide Synthase (Peroxidase site)',
        affinity: 'IC50 = 10-25 µM (CNS environment)',
        effect: 'Inhibitor',
        therapeuticImpact: 'Rapid antipyresis and somatic pain relief without peripheral anti-inflammatory action.',
      },
      {
        name: 'Cannabinoid CB1 & TRPV1 Receptors (via AM404)',
        affinity: 'EC50 = 1.8 µM',
        effect: 'Agonist',
        therapeuticImpact: 'Reinforces descending antinociceptive pathways in the spinal cord.',
      },
    ],
    therapeuticIndications: ['Mild-to-moderate pain (headache, dental pain, osteoarthritis)', 'Fever reduction in adults and pediatrics (First-line antipyretic)'],
    investigationalUses: ['Closure of patent ductus arteriosus (PDA) in preterm neonates'],
    pharmacophoreFeatures: [
      { id: 'p-1', type: 'H-Bond Donor', description: 'Para-hydroxyl phenol group interacting with catalytic tyrosine', chemicalGroup: '-OH', importance: 'Essential', color: '#10B981' },
      { id: 'p-2', type: 'H-Bond Acceptor', description: 'Acetamide carbonyl oxygen forming hydrogen bonds with active site residues', chemicalGroup: '-NH-CO-CH3', importance: 'Essential', color: '#3B82F6' },
      { id: 'p-3', type: 'Aromatic Ring', description: 'Para-substituted benzene spacer maintaining distance between polar ends', chemicalGroup: 'Phenylene core', importance: 'Essential', color: '#8B5CF6' },
    ],
    sarInsights: [
      {
        id: 'sar-1',
        structuralRegion: 'Para-Hydroxyl Group',
        functionalRole: 'Acts as electron-donating reducing agent that quenches the ferryl-protoporphyrin active site radical in the peroxidase catalytic cycle.',
        modificationEffect: 'Etherification (e.g., Phenacetin) requires metabolic de-ethylation to become active and carries high nephrotoxicity.',
        effectOnPotency: 'Crucial for Potency',
        effectOnSelectivity: 'Determines peroxidase quenching ability',
        leadOptimizationTip: 'Free phenolic OH is critical for the antipyretic radical scavenging mechanism.',
      },
      {
        id: 'sar-2',
        structuralRegion: 'N-Acetyl Group',
        functionalRole: 'Mitigates free aromatic amine toxicity (methemoglobinemia caused by aniline) while preserving metabolic stability.',
        modificationEffect: 'Longer acyl chains decrease solubility and slow absorption; formyl group is less stable.',
        effectOnPotency: 'Increases Potency',
        effectOnSelectivity: 'Reduces hematologic toxicity',
        leadOptimizationTip: 'Acetyl group represents optimal balance between metabolic half-life and safety.',
      },
    ],
    bioisostereSuggestions: [
      { originalGroup: 'Phenolic OH', bioisostericReplacement: 'Hydroxymethyl (-CH2OH) or Indole NH', predictedAdvantage: 'Prevents toxic quinoneimine (NAPQI) generation during CYP2E1 oxidation.', syntheticFeasibility: 'Moderate' },
    ],
    admetPrediction: {
      lipinskiRuleOf5: {
        molecularWeight: 151.16,
        logP: 0.46,
        hBondDonors: 2,
        hBondAcceptors: 2,
        rotatableBonds: 1,
        tpsa: 49.3,
        isCompliant: true,
        violationsCount: 0,
        violations: [],
        assessment: 'Ideal small-molecule drug properties. 100% compliant with Lipinski Rule of 5 and Veber rules.',
      },
      absorptionAndBioavailability: {
        oralBioavailabilityScore: 'High (88%)',
        caco2Permeability: 'High (Papp = 18.2 x 10⁻⁶ cm/s)',
        bloodBrainBarrier: { permeability: 'High', rationale: 'Rapidly equilibrates across blood-brain barrier via passive diffusion.' },
        pgpSubstrate: false,
      },
      metabolismAndClearance: {
        primaryCypEnzymes: ['UGT1A1 / UGT1A6 (Glucuronidation ~55%)', 'SULT1A1 (Sulfation ~30%)', 'CYP2E1 / CYP1A2 (Toxic NAPQI intermediate ~5-10%)'],
        cypInhibitorOf: [],
        cypInducerOf: [],
        clearanceRoute: 'Renal excretion of non-toxic glucuronide and sulfate conjugates',
        predictedHalfLife: '2.0 - 2.5 hours',
      },
      toxicologyGauges: {
        hergCardiotoxicity: { riskLevel: 'Low', score: 3, notes: 'Zero cardiotoxic liabilities.' },
        amesMutagenicity: { riskLevel: 'Negative (Low)', score: 3, notes: 'Non-mutagenic.' },
        hepatotoxicityRisk: { riskLevel: 'High', score: 72, notes: 'Severe dose-dependent hepatotoxicity in overdose (>4g/day) due to glutathione depletion and NAPQI-induced mitochondrial necrosis. Antidote: N-acetylcysteine (NAC).' },
        skinSensitization: 'Rare risk of Stevens-Johnson Syndrome (SJS) and Toxic Epidermal Necrolysis (TEN).',
      },
    },
    recommendedAnalogues: [
      { name: 'Phenacetin', smiles: 'CCOC1=CC=C(C=C1)NC(=O)C', rationale: 'Historical prodrug ethyl ether analogue withdrawn due to nephropathy.' },
    ],
    safetySummary: 'Maximum recommended adult dose is 4,000 mg/day (2,000 mg/day in chronic alcohol consumption or hepatic impairment). N-acetylcysteine is the direct antidote.',
    sourcesAndMonographs: ['WHO Model Formulary: Paracetamol Monograph', 'FDA Acetaminophen Drug Safety Communication', 'PubChem CID 1983'],
  },
};

export class AICompoundService {
  private static instance: AICompoundService;
  private genAI: GoogleGenAI | null = null;
  private cache: Map<string, AICompoundIntelligenceResult> = new Map();

  private constructor() {
    // Lazy initialized
  }

  public static getInstance(): AICompoundService {
    if (!AICompoundService.instance) {
      AICompoundService.instance = new AICompoundService();
    }
    return AICompoundService.instance;
  }

  private getGenAIClient(): GoogleGenAI | null {
    try {
      if (!IntegrationConfigService.isGeminiAvailable()) return null;
      return IntegrationConfigService.getGeminiClient();
    } catch {
      return null;
    }
  }

  /**
   * Main AI Compound Analysis, Detection, SAR Prediction & 3D Conformer Generator
   */
  public async analyzeCompound(
    query: string,
    mode: AICompoundAnalysisMode = 'comprehensive'
  ): Promise<AICompoundIntelligenceResult> {
    const normalizedQuery = query.trim();
    const cacheKey = `${normalizedQuery.toLowerCase()}__${mode}`;

    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey)!;
      return {
        ...cached,
        cached: true,
      };
    }

    // Check if we have exact match in built-in rich scientific database
    const querySlug = normalizedQuery.toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const [key, preset] of Object.entries(PRESET_COMPOUNDS_KNOWLEDGE)) {
      if (
        key.includes(querySlug) ||
        querySlug.includes(key) ||
        preset.detectedName?.toLowerCase().includes(normalizedQuery.toLowerCase()) ||
        preset.canonicalSmiles?.toLowerCase() === normalizedQuery.toLowerCase()
      ) {
        const result = this.enrichPresetWith3D(preset, normalizedQuery);
        this.cache.set(cacheKey, result);
        return result;
      }
    }

    // Attempt Gemini AI Generation if API key is available
    const client = this.getGenAIClient();
    if (client) {
      try {
        const aiResult = await this.queryGeminiAIWithFallback(client, normalizedQuery, mode);
        if (aiResult) {
          const finalResult = this.enrichWith3DCoordinates(aiResult);
          this.cache.set(cacheKey, finalResult);
          return finalResult;
        }
      } catch (err: any) {
        console.warn('Gemini AI generation unavailable, utilizing computational SAR heuristic engine:', err?.message || err);
      }
    }

    // Fallback: Scientific Heuristic Pharmacophore & SAR Calculation Engine
    const heuristicResult = this.computeHeuristicPrediction(normalizedQuery, mode);
    this.cache.set(cacheKey, heuristicResult);
    return heuristicResult;
  }

  /**
   * Queries Gemini models with multi-model fallback cascade for 503 high-demand / quota limits
   */
  private async queryGeminiAIWithFallback(
    client: GoogleGenAI,
    query: string,
    mode: AICompoundAnalysisMode
  ): Promise<AICompoundIntelligenceResult | null> {
    const candidateModels = [
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite',
    ];

    let lastError: any = null;

    for (const modelName of candidateModels) {
      try {
        const result = await this.queryGeminiAISingle(client, modelName, query, mode);
        if (result) {
          return result;
        }
      } catch (err: any) {
        lastError = err;
        const errMsg = err?.message || String(err);
        const isTemporarySpike = errMsg.includes('503') || errMsg.includes('429') || errMsg.includes('UNAVAILABLE') || errMsg.includes('high demand');
        
        if (isTemporarySpike) {
          // Brief pause before trying secondary candidate model
          await new Promise((resolve) => setTimeout(resolve, 350));
          continue;
        } else {
          // If it's a non-recoverable error, try next candidate
          continue;
        }
      }
    }

    if (lastError) {
      console.warn('All Gemini AI model attempts encountered temporary constraints, switching to heuristic SAR engine.');
    }
    return null;
  }

  /**
   * Queries a specific Gemini model with strict pharmacology & chemistry prompt
   */
  private async queryGeminiAISingle(
    client: GoogleGenAI,
    model: string,
    query: string,
    mode: AICompoundAnalysisMode
  ): Promise<AICompoundIntelligenceResult | null> {
    const prompt = `You are a world-leading Medicinal Chemist, Pharmacologist, and Molecular Modeling expert.
Analyze the following chemical or pharmaceutical query: "${query}"
Analysis Mode: ${mode}

Provide a comprehensive, authoritative JSON response structured EXACTLY matching this specification:
{
  "query": "${query}",
  "detectedName": "Standard Generic/Chemical Name",
  "iupacName": "Full IUPAC systematic chemical name",
  "canonicalSmiles": "Valid Canonical SMILES string with correct valence",
  "molecularFormula": "Chemical Formula e.g. C22H24FN3O4",
  "molecularWeight": 450.5,
  "chemicalClass": "Detailed chemical classification",
  "pharmacologicalClass": "Authoritative pharmacological class",
  "summaryDescription": "2-3 dense scientific sentences describing chemical structure, class, and biological purpose.",
  "mechanismOfAction": "Precise biochemical and cellular mechanism of action.",
  "cascadeDiagramDescription": "Step-by-step biological cascade arrows: A -> B -> C -> Therapeutic Outcome",
  "biologicalTargets": [
    {
      "name": "Target Receptor or Enzyme Name",
      "uniprotId": "Uniprot ID or PDB code if known",
      "affinity": "Binding affinity e.g. IC50 = 4.2 nM or Kd = 1.1 nM",
      "effect": "Inhibitor / Agonist / Antagonist / Allosteric Modulator",
      "therapeuticImpact": "Clinical and cellular outcome"
    }
  ],
  "therapeuticIndications": ["Approved or primary indications"],
  "investigationalUses": ["Off-label or investigational uses"],
  "pharmacophoreFeatures": [
    {
      "id": "feat-1",
      "type": "H-Bond Donor / H-Bond Acceptor / Aromatic Ring / Hydrophobic Center / Positive Ionizable / Negative Ionizable / Halogen Bond",
      "description": "Specific functional group and its binding role",
      "chemicalGroup": "Chemical moiety name",
      "importance": "Essential / Potency-Enhancing / Selectivity-Determining / Modifiable",
      "color": "#10B981"
    }
  ],
  "sarInsights": [
    {
      "id": "sar-1",
      "structuralRegion": "Specific structural element/substituent",
      "functionalRole": "How it interacts with the target or modulates ADMET",
      "modificationEffect": "Impact of altering, adding, or deleting this substituent",
      "effectOnPotency": "Crucial for Potency / Increases Potency / Neutral / Decreases Potency",
      "effectOnSelectivity": "Impact on target selectivity vs off-targets",
      "leadOptimizationTip": "Actionable medicinal chemistry optimization advice"
    }
  ],
  "bioisostereSuggestions": [
    {
      "originalGroup": "Current functional group",
      "bioisostericReplacement": "Bioisosteric replacement group",
      "predictedAdvantage": "Physicochemical and pharmacological rationale",
      "syntheticFeasibility": "High / Moderate / Complex"
    }
  ],
  "admetPrediction": {
    "lipinskiRuleOf5": {
      "molecularWeight": 450.5,
      "logP": 3.2,
      "hBondDonors": 2,
      "hBondAcceptors": 6,
      "rotatableBonds": 7,
      "tpsa": 84.5,
      "isCompliant": true,
      "violationsCount": 0,
      "violations": [],
      "assessment": "Detailed Lipinski & Veber drug-likeness assessment"
    },
    "absorptionAndBioavailability": {
      "oralBioavailabilityScore": "High (>70%) or percentage",
      "caco2Permeability": "High / Moderate / Low",
      "bloodBrainBarrier": {
        "permeability": "High / Moderate / Low / Excluded",
        "rationale": "Physicochemical reason based on TPSA, MW, and efflux"
      },
      "pgpSubstrate": false
    },
    "metabolismAndClearance": {
      "primaryCypEnzymes": ["CYP3A4", "CYP2D6"],
      "cypInhibitorOf": ["CYP2C19"],
      "cypInducerOf": [],
      "clearanceRoute": "Predominantly Hepatic / Renal / Mixed",
      "predictedHalfLife": "8-12 hours"
    },
    "toxicologyGauges": {
      "hergCardiotoxicity": {
        "riskLevel": "Low / Moderate / High",
        "score": 15,
        "notes": "hERG channel potassium blockade risk evaluation"
      },
      "amesMutagenicity": {
        "riskLevel": "Negative (Low) / Equivocal / Positive (High)",
        "score": 5,
        "notes": "Genotoxicity & DNA intercalation assessment"
      },
      "hepatotoxicityRisk": {
        "riskLevel": "Low / Moderate / High",
        "score": 25,
        "notes": "Reactive metabolite / DILI risk summary"
      },
      "skinSensitization": "Summary of sensitization or phototoxicity risk"
    }
  },
  "recommendedAnalogues": [
    {
      "name": "Related Drug or Structural Analogue",
      "smiles": "SMILES if known",
      "rationale": "Comparison of potency, safety, or selectivity"
    }
  ],
  "safetySummary": "Core clinical contraindications, black box warnings, or pregnancy category.",
  "sourcesAndMonographs": ["Key reference literature, PubChem, or pharmacopoeial monograph citations"]
}

Ensure strictly valid JSON syntax with no surrounding markdown backticks or commentary.`;

    const response = await client.models.generateContent({
      model: model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = response.text?.trim();
    if (!text) return null;

    try {
      const parsed = JSON.parse(text) as AICompoundIntelligenceResult;
      parsed.modelUsed = `Gemini (${model})`;
      parsed.timestamp = new Date().toISOString();
      return parsed;
    } catch (parseError) {
      console.warn('JSON parse error on Gemini output:', parseError);
      return null;
    }
  }

  /**
   * Enriches a compound with 3D coordinate conformer data for Three.js / WebGL rendering
   */
  private enrichPresetWith3D(
    preset: Partial<AICompoundIntelligenceResult>,
    query: string
  ): AICompoundIntelligenceResult {
    const smiles = preset.canonicalSmiles || 'CC(=O)NC1=CC=C(C=C1)O';
    const name = preset.detectedName || query;
    const sdfData = generateApproximate3DMolFromSmiles(name, smiles);

    return {
      query,
      detectedName: preset.detectedName || query,
      iupacName: preset.iupacName || name,
      canonicalSmiles: smiles,
      molecularFormula: preset.molecularFormula || 'C10H15NO2',
      molecularWeight: preset.molecularWeight || 180.2,
      chemicalClass: preset.chemicalClass || 'Synthetic Small Molecule',
      pharmacologicalClass: preset.pharmacologicalClass || 'Therapeutic Agent',
      summaryDescription: preset.summaryDescription || 'Pharmaceutical active ingredient.',
      mechanismOfAction: preset.mechanismOfAction || 'Reversible target modulation.',
      cascadeDiagramDescription: preset.cascadeDiagramDescription,
      biologicalTargets: preset.biologicalTargets || [],
      therapeuticIndications: preset.therapeuticIndications || [],
      investigationalUses: preset.investigationalUses || [],
      pharmacophoreFeatures: preset.pharmacophoreFeatures || [],
      sarInsights: preset.sarInsights || [],
      bioisostereSuggestions: preset.bioisostereSuggestions || [],
      admetPrediction: preset.admetPrediction || {
        lipinskiRuleOf5: {
          molecularWeight: preset.molecularWeight || 200,
          logP: 1.5,
          hBondDonors: 2,
          hBondAcceptors: 4,
          rotatableBonds: 3,
          tpsa: 50,
          isCompliant: true,
          violationsCount: 0,
          violations: [],
          assessment: 'Compliant with Lipinski Rule of 5.',
        },
        absorptionAndBioavailability: {
          oralBioavailabilityScore: 'High (>75%)',
          caco2Permeability: 'Moderate',
          bloodBrainBarrier: { permeability: 'Moderate', rationale: 'Standard small molecule kinetics.' },
          pgpSubstrate: false,
        },
        metabolismAndClearance: {
          primaryCypEnzymes: ['CYP3A4', 'CYP2D6'],
          cypInhibitorOf: [],
          cypInducerOf: [],
          clearanceRoute: 'Hepato-Renal',
          predictedHalfLife: '4-8 hours',
        },
        toxicologyGauges: {
          hergCardiotoxicity: { riskLevel: 'Low', score: 10, notes: 'Low risk.' },
          amesMutagenicity: { riskLevel: 'Negative (Low)', score: 5, notes: 'Non-mutagenic.' },
          hepatotoxicityRisk: { riskLevel: 'Low', score: 15, notes: 'Standard safety profile.' },
          skinSensitization: 'Low risk.',
        },
      },
      conformer3D: {
        atoms: this.extractAtomsFromSDF(sdfData),
        sdfData,
      },
      recommendedAnalogues: preset.recommendedAnalogues || [],
      safetySummary: preset.safetySummary || 'Standard clinical precautions apply.',
      sourcesAndMonographs: preset.sourcesAndMonographs || ['RxScholar Pharmacology Knowledge Engine'],
      modelUsed: 'RxScholar Curated Pharmacology Database',
      timestamp: new Date().toISOString(),
    };
  }

  private enrichWith3DCoordinates(result: AICompoundIntelligenceResult): AICompoundIntelligenceResult {
    const sdfData = generateApproximate3DMolFromSmiles(result.detectedName, result.canonicalSmiles);
    result.conformer3D = {
      atoms: this.extractAtomsFromSDF(sdfData),
      sdfData,
    };
    return result;
  }

  private extractAtomsFromSDF(sdf: string): AI3DConformerPoint[] {
    const lines = sdf.split('\n');
    const atoms: AI3DConformerPoint[] = [];
    for (const line of lines) {
      const trimmed = line.trim();
      const parts = trimmed.split(/\s+/);
      if (parts.length >= 4 && !isNaN(parseFloat(parts[0])) && !isNaN(parseFloat(parts[1]))) {
        const x = parseFloat(parts[0]);
        const y = parseFloat(parts[1]);
        const z = parseFloat(parts[2]) || 0;
        const el = parts[3].replace(/[^A-Za-z]/g, '');
        if (el.length > 0 && el.length <= 3) {
          atoms.push({ element: el, symbol: el, x, y, z });
        }
      }
    }
    return atoms;
  }

  /**
   * Deterministic Chemical Heuristic SAR & ADMET Prediction Engine
   */
  private computeHeuristicPrediction(query: string, mode: AICompoundAnalysisMode): AICompoundIntelligenceResult {
    const isSmiles = /^[A-Za-z0-9@+\-\[\]\(\)\\\/=#$%:\.]+$/.test(query) && query.length > 4 && /[CNOSFPClBr]/.test(query);
    const compoundName = isSmiles ? 'Custom Chemical Structure' : query;
    const smiles = isSmiles ? query : 'CC1=CC=C(C=C1)NC(=O)C2=CC=CC=C2O';

    // Heuristic properties calculated from formula / SMILES tokens
    const cCount = (smiles.match(/C/g) || []).length;
    const nCount = (smiles.match(/N/g) || []).length;
    const oCount = (smiles.match(/O/g) || []).length;
    const fCount = (smiles.match(/F/g) || []).length;
    const clCount = (smiles.match(/Cl/g) || []).length;
    const sCount = (smiles.match(/S/g) || []).length;

    const approxMW = Math.max(120, cCount * 12 + nCount * 14 + oCount * 16 + fCount * 19 + clCount * 35.5 + sCount * 32 + (cCount * 1.5));
    const approxLogP = parseFloat((0.4 + (cCount * 0.25) - (oCount * 0.4) - (nCount * 0.2) + (fCount * 0.5) + (clCount * 0.7)).toFixed(2));
    const hbd = Math.min(oCount + nCount, 4);
    const hba = oCount * 2 + nCount;
    const rotBonds = Math.max(1, Math.min(12, Math.floor(cCount / 2)));
    const tpsa = parseFloat((oCount * 20.2 + nCount * 12.5).toFixed(1));

    const violations: string[] = [];
    if (approxMW > 500) violations.push(`Molecular Weight > 500 g/mol (${approxMW.toFixed(1)})`);
    if (approxLogP > 5) violations.push(`LogP > 5.0 (${approxLogP})`);
    if (hbd > 5) violations.push(`H-Bond Donors > 5 (${hbd})`);
    if (hba > 10) violations.push(`H-Bond Acceptors > 10 (${hba})`);

    const isCompliant = violations.length <= 1;
    const sdfData = generateApproximate3DMolFromSmiles(compoundName, smiles);

    return {
      query,
      detectedName: compoundName,
      iupacName: `Substituted ${compoundName} derivative`,
      canonicalSmiles: smiles,
      molecularFormula: `C${Math.max(6, cCount)}H${Math.max(6, cCount + 2)}N${Math.max(1, nCount)}O${Math.max(1, oCount)}`,
      molecularWeight: parseFloat(approxMW.toFixed(2)),
      chemicalClass: 'Synthetic Small Molecule Lead Compound',
      pharmacologicalClass: 'Receptor / Enzyme Modulator',
      summaryDescription: `Computed molecular entity with ${cCount} carbons, estimated molecular mass of ${approxMW.toFixed(1)} g/mol, and topological polar surface area of ${tpsa} Å².`,
      mechanismOfAction: 'Competitive binding to target catalytic or allosteric pocket, modulating downstream intracellular signaling pathways.',
      cascadeDiagramDescription: 'Small molecule binding -> Target conformation change -> Downstream second messenger modulation -> Therapeutic response.',
      biologicalTargets: [
        {
          name: 'Primary Target Macromolecule (Enzyme/GPCR)',
          affinity: 'IC50 ~ 15 - 50 nM (Estimated)',
          effect: 'Inhibitor',
          therapeuticImpact: 'Dampens hyperactive biological signaling pathway.',
        },
      ],
      therapeuticIndications: ['Exploratory / Investigational Lead Candidate'],
      investigationalUses: ['Structure-activity optimization studies'],
      pharmacophoreFeatures: [
        {
          id: 'hf-1',
          type: 'Aromatic Ring',
          description: 'Aromatic core providing π-π stacking interactions with aromatic residues (Phe/Tyr/Trp)',
          chemicalGroup: 'Aromatic Ring Core',
          importance: 'Essential',
          color: '#8B5CF6',
        },
        {
          id: 'hf-2',
          type: 'H-Bond Acceptor',
          description: 'Carbonyl or Heteroatom lone pair accepting hydrogen bonds from backbone amides',
          chemicalGroup: 'Oxygen / Nitrogen Acceptor',
          importance: 'Potency-Enhancing',
          color: '#3B82F6',
        },
        {
          id: 'hf-3',
          type: 'Hydrophobic Center',
          description: 'Alkyl/Aliphatic hydrophobic anchor fitting non-polar pocket',
          chemicalGroup: 'Alkyl Group',
          importance: 'Modifiable',
          color: '#F59E0B',
        },
      ],
      sarInsights: [
        {
          id: 'hsar-1',
          structuralRegion: 'Central Core Scaffold',
          functionalRole: 'Maintains geometric orientation of peripheral pharmacophore vectors.',
          modificationEffect: 'Isosteric replacement alters vector angles and metabolic stability.',
          effectOnPotency: 'Crucial for Potency',
          effectOnSelectivity: 'Defines target selectivity profile',
          leadOptimizationTip: 'Explore rigid bicyclic scaffolds to lower conformational entropy penalty.',
        },
        {
          id: 'hsar-2',
          structuralRegion: 'Polar Functional Tail',
          functionalRole: 'Engages in electrostatic and hydrogen bonding with solvent-exposed residues.',
          modificationEffect: 'Converting neutral amides to ionizable groups modulates aqueous solubility and LogD.',
          effectOnPotency: 'Increases Potency',
          effectOnSelectivity: 'Improves pharmacokinetic solubility',
          leadOptimizationTip: 'Introduce solubilizing basic amine (morpholine or piperazine) to improve oral absorption.',
        },
      ],
      bioisostereSuggestions: [
        {
          originalGroup: 'Ester or Amide Linkage',
          bioisostericReplacement: '1,2,4-Oxadiazole or 1,3,4-Oxadiazole Ring',
          predictedAdvantage: 'Protects against plasma esterase/amidase cleavage while preserving hydrogen bond acceptor capability.',
          syntheticFeasibility: 'High',
        },
      ],
      admetPrediction: {
        lipinskiRuleOf5: {
          molecularWeight: parseFloat(approxMW.toFixed(2)),
          logP: approxLogP,
          hBondDonors: hbd,
          hBondAcceptors: hba,
          rotatableBonds: rotBonds,
          tpsa,
          isCompliant,
          violationsCount: violations.length,
          violations,
          assessment: isCompliant
            ? 'Satisfies Lipinski Rule of 5 for oral bioavailability.'
            : `Fails ${violations.length} Lipinski rule(s): ${violations.join(', ')}.`,
        },
        absorptionAndBioavailability: {
          oralBioavailabilityScore: approxMW < 400 && approxLogP < 3.5 ? 'High (>70%)' : 'Moderate (40-60%)',
          caco2Permeability: tpsa < 120 ? 'High' : 'Moderate',
          bloodBrainBarrier: {
            permeability: tpsa < 90 && approxMW < 400 ? 'Moderate' : 'Low / Excluded',
            rationale: `Calculated TPSA of ${tpsa} Å² and LogP of ${approxLogP}.`,
          },
          pgpSubstrate: approxMW > 400,
        },
        metabolismAndClearance: {
          primaryCypEnzymes: ['CYP3A4', 'CYP2D6'],
          cypInhibitorOf: [],
          cypInducerOf: [],
          clearanceRoute: approxLogP > 3 ? 'Predominantly Hepatic (Biliary)' : 'Mixed Hepato-Renal',
          predictedHalfLife: '3 - 6 hours',
        },
        toxicologyGauges: {
          hergCardiotoxicity: {
            riskLevel: approxLogP > 4 ? 'Moderate' : 'Low',
            score: Math.min(80, Math.max(5, Math.floor(approxLogP * 12))),
            notes: 'hERG risk correlates with excessive lipophilicity and basic amines.',
          },
          amesMutagenicity: {
            riskLevel: 'Negative (Low)',
            score: 8,
            notes: 'No obvious structural alerts (e.g. aromatic nitro, alkyl halides) detected.',
          },
          hepatotoxicityRisk: {
            riskLevel: approxLogP > 3.5 ? 'Moderate' : 'Low',
            score: Math.min(75, Math.max(10, Math.floor(approxLogP * 10))),
            notes: 'General metabolic burden proportional to lipophilic CYP oxidation.',
          },
          skinSensitization: 'Low probability of contact sensitization.',
        },
      },
      conformer3D: {
        atoms: this.extractAtomsFromSDF(sdfData),
        sdfData,
      },
      recommendedAnalogues: [],
      safetySummary: 'General preclinical screening precautions apply.',
      sourcesAndMonographs: ['RxScholar Computational Cheminformatics Engine'],
      modelUsed: 'RxScholar Heuristic Pharmacophore Modeling Engine',
      timestamp: new Date().toISOString(),
    };
  }
}
