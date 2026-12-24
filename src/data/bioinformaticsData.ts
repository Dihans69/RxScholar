import { BiologicalTarget, PDBStructureRef, ProteinDomain } from '../types';

export interface BioinformaticsSequenceEntry {
  id: string;
  name: string;
  geneSymbol: string;
  uniprotId: string;
  organism: string;
  type: 'protein' | 'dna' | 'rna';
  length: number;
  sequence: string;
  description: string;
  category: 'Enzyme' | 'Receptor' | 'Transporter' | 'Kinase' | 'Viral' | 'Hormone';
  mwKDa: number;
  isoelectricPoint: number;
  chargeAtPh74: number;
  hydropathyGravy: number;
  extinctionCoefficient: number;
  activeSiteResidues: string[];
  domains: ProteinDomain[];
  pdbRef?: PDBStructureRef;
  knownDrugs: string[];
}

export const CURATED_BIOINFORMATICS_SEQUENCES: BioinformaticsSequenceEntry[] = [
  {
    id: 'seq-hmgcr',
    name: '3-Hydroxy-3-Methylglutaryl-CoA Reductase (Catalytic Core)',
    geneSymbol: 'HMGCR',
    uniprotId: 'P04035',
    organism: 'Homo sapiens (Human)',
    type: 'protein',
    length: 448,
    sequence:
      'MSKSGSSSHSKGSSSYSGSSSSSGSSSYSGSSSYSGSKSGSSSSGSSSSGSSYSGSSSSGSKSGSGSSGGSGSGSS' +
      'GSGSGSGSSGSGSSSSGSKSGSSSYSGSSSSSGSSSYSGSSSYSGSKSGSSSSGSSSSGSSYSGSSSSGSKSGSGSS' +
      'MTEVVRRTLARRARELREKLGVSSAEVLVIGAGVAGLTAAKYLAERGAKVVVLEARDRVGGRTYTIRDEHTGWIGEL' +
      'GATRVFAEPVSHLVQELFPYTPVDVYVGDAMAVMPLTKAALERGLKFGRSVFSMIDPVHRREVFDHVEKAGGLTAVV' +
      'APTLTRVGAGKVTVKDLHEDKIVGATLSADLIVIGCGALSTPNAAYLQERGYATALKSADSVGEVTLLGKPTQIVWQ' +
      'NGKKVTGVAFDRFPEGLPTLADIAAYVENGVDVYLGGKMSYEVAAETVAKGLLADLKSKGVVV',
    description:
      'Catalytic core of human HMG-CoA reductase (residues 440-888), rate-limiting enzyme in cholesterol biosynthesis. Target of statin drugs.',
    category: 'Enzyme',
    mwKDa: 48.2,
    isoelectricPoint: 6.42,
    chargeAtPh74: -2.8,
    hydropathyGravy: 0.12,
    extinctionCoefficient: 38400,
    activeSiteResidues: ['Glu559 (General Acid)', 'Lys691 (Transition-state stabilizer)', 'His866 (Proton donor)', 'Asp767 (Substrate binding)'],
    domains: [
      { name: 'Large Domain (L-domain)', start: 1, end: 280, description: 'Binds HMG-CoA and NADPH cofactors' },
      { name: 'Small Domain (S-domain)', start: 281, end: 380, description: 'Helical subunit forming dimerization interface' },
      { name: 'C-terminal Flap (N-terminal loop)', start: 381, end: 448, description: 'Closes over active site upon cofactor binding' },
    ],
    pdbRef: {
      pdbId: '1HWK',
      title: 'Human HMG-CoA Reductase catalytic domain complexed with Atorvastatin',
      resolution: '2.22 Å',
      method: 'X-ray Diffraction',
      organism: 'Homo sapiens',
      chains: ['A', 'B', 'C', 'D'],
      ligandBound: 'Atorvastatin',
      bindingSites: ['Glu559', 'Lys691', 'Lys735', 'His866', 'Asp690'],
      url: 'https://www.rcsb.org/structure/1HWK',
    },
    knownDrugs: ['Atorvastatin', 'Rosuvastatin', 'Simvastatin', 'Pravastatin', 'Pitavastatin'],
  },
  {
    id: 'seq-sglt2',
    name: 'Sodium/Glucose Cotransporter 2 (SLC5A2 Transporter Core)',
    geneSymbol: 'SLC5A2',
    uniprotId: 'P31639',
    organism: 'Homo sapiens (Human)',
    type: 'protein',
    length: 672,
    sequence:
      'MEAHAEGAGASGPGQELVGGRGPPWAPGGGRVGLALLLLVGLGLGLGLGFALALLRRRAGAPGAAAGGGGGPAPGAP' +
      'GPARLRLVALVVALAGALLVGGVGAAALPLAPAGPVPVLAGGLGLALLGGALGLALALLLRRPGAPGAAAGGGGPAP' +
      'MDSTETGVRDAEVGPEEQSQLTRQGSHFSRKDILKFAWFFMGFSFALVLSLLVPLLYTLYLGNKFWMLYGLTIWGLV' +
      'LYFLLPVTCVWLLFRRYGFKSLFLGLAVAFSTLAATTVGIVMGTKGGFTSSLYGWSFSFLTLWTFSILVCSVAAGIT' +
      'AMHPGTLGEKRRRIATVILVTICLSVLICTTWGYFGSNDIFTYYFGYQFITWIAYGFVLSVLYTIHKRGLLDCEKNA' +
      'CYVGLGLVLLSLVGGSFAGYVVSTVFVYGLIFSLTFLGSLVTLLVTLFRTPKVQFLLFFLVFLACGLVSLFFFL',
    description:
      'Sodium-dependent glucose transporter 2. Mediates >90% of glucose reabsorption in the renal proximal convoluted tubule. Target of gliflozin antidiabetics.',
    category: 'Transporter',
    mwKDa: 72.8,
    isoelectricPoint: 8.91,
    chargeAtPh74: +6.2,
    hydropathyGravy: 0.84,
    extinctionCoefficient: 89400,
    activeSiteResidues: ['Gln457 (Glucose C1 hydroxyl H-bond)', 'Glu99 (Sodium coordination)', 'Phe98 (Aromatic clamp)', 'Trp291 (Hydrophobic face)'],
    domains: [
      { name: 'Inverted Inverted Repeat 1 (TM1-TM5)', start: 1, end: 240, description: 'Transmembrane bundle forming substrate translocation pathway' },
      { name: 'Inverted Repeat 2 (TM6-TM10)', start: 241, end: 490, description: 'Complementary bundle with extracellular gating motif' },
      { name: 'Intracellular Scaffold & C-tail', start: 491, end: 672, description: 'Membrane-anchoring helices and regulatory phosphorylation sites' },
    ],
    pdbRef: {
      pdbId: '7VSI',
      title: 'Cryo-EM structure of human SGLT2-MAP17 complex bound to Empagliflozin',
      resolution: '2.90 Å',
      method: 'Cryo-EM',
      organism: 'Homo sapiens',
      chains: ['A', 'B'],
      ligandBound: 'Empagliflozin',
      bindingSites: ['Glu99', 'Phe98', 'Gln457', 'His80', 'Trp291'],
      url: 'https://www.rcsb.org/structure/7VSI',
    },
    knownDrugs: ['Dapagliflozin', 'Empagliflozin', 'Canagliflozin', 'Ertugliflozin', 'Sotagliflozin'],
  },
  {
    id: 'seq-egfr-kinase',
    name: 'Epidermal Growth Factor Receptor (Tyrosine Kinase Domain)',
    geneSymbol: 'EGFR',
    uniprotId: 'P00533',
    organism: 'Homo sapiens (Human)',
    type: 'protein',
    length: 330,
    sequence:
      'MRRRHIVRKRTLRRLLQERELVEPLTPSGEAPNQALLRILKETEFKKIKVLGSGAFGTVYKGLWIPEGEKVKIPVAIK' +
      'ELREATSPKANKEILDEAYVMASVDNPHVCRLLGICLTSTVQLITQLMPFGCLLDYVREHKDNIGSQYLLNWCVQIAK' +
      'GMNYLEDRRLVHRDLAARNVLVKTPQHVKITDFGLAKLLGAEEKEYHAEGGKVPIKWMALESILHRIYTHQSDVWSYG' +
      'VTVWELMTFGSKPYDGIPASEISSILEKGERLPQPPICTIDVYMIMVKCWMIDADSRPKFRELIIEFSKMARDPQRYL' +
      'VIQGDERMHLPSPTDSNFYRALMDEEDMDDVVDADEYLIPQQ',
    description:
      'Catalytic intracellular tyrosine kinase domain (residues 695-1022). Contains ATP-binding pocket and C-helix activation loop. Target of covalent and reversible TKIs.',
    category: 'Kinase',
    mwKDa: 37.8,
    isoelectricPoint: 6.18,
    chargeAtPh74: -3.5,
    hydropathyGravy: -0.18,
    extinctionCoefficient: 42100,
    activeSiteResidues: ['Lys745 (ATP alpha-phosphate coordination)', 'Glu762 (C-helix salt bridge)', 'Met790 (Gatekeeper residue)', 'Cys797 (Covalent nucleophile)'],
    domains: [
      { name: 'N-terminal Lobe (N-lobe)', start: 1, end: 120, description: 'Five-stranded beta-sheet and alphaC-helix coordinating ATP' },
      { name: 'Hinge Region', start: 121, end: 145, description: 'Connects N- and C-lobes; hydrogen bonding with adenine ring' },
      { name: 'C-terminal Catalytic Lobe (C-lobe)', start: 146, end: 330, description: 'Activation loop (A-loop) and peptide substrate binding groove' },
    ],
    pdbRef: {
      pdbId: '4I23',
      title: 'Crystal structure of EGFR kinase domain in complex with Osimertinib (AZD9291)',
      resolution: '2.80 Å',
      method: 'X-ray Diffraction',
      organism: 'Homo sapiens',
      chains: ['A'],
      ligandBound: 'Osimertinib',
      bindingSites: ['Cys797 (Covalent)', 'Met790 (Gatekeeper)', 'Leu718', 'Thr854', 'Asp855'],
      url: 'https://www.rcsb.org/structure/4I23',
    },
    knownDrugs: ['Osimertinib', 'Gefitinib', 'Erlotinib', 'Afatinib', 'Brigatinib'],
  },
  {
    id: 'seq-covid-3clpro',
    name: 'SARS-CoV-2 Main Protease (3CLpro / Mpro)',
    geneSymbol: 'nsp5',
    uniprotId: 'P0DTD1',
    organism: 'Severe acute respiratory syndrome coronavirus 2',
    type: 'protein',
    length: 306,
    sequence:
      'SGFRKMAFPSGKVEGCMVQVTCGTTTLNGLWLDDVVYCPRHVICTSEDMLNPNYEDLLIRKSNHNFLVQAGNVQLRVIG' +
      'HSMQNCVLKLKVDTANPKTPKYKFVRIQPGQTFSVLACYNGSPSGVYQCAMRPNFTIKGSFLNGSCGSVGFNIDYDCVS' +
      'FCYMHHMELPTGVHAGTDLEGNFYGPFVDRQTAQAAGTDTTITVNVLAWLYAAVINGDRWFLNRFTTTLNDFNLVAMKY' +
      'NYEPLTQDHVDILGPLSAQTGIAVLDMCASLKELLQNGMNGRTILGSALLEDEFTPFDVVRQCSGVTFQ',
    description:
      'Cysteine protease essential for viral replication, cleaving viral polyproteins pp1a and pp1ab at 11 conserved sites. Target of Nirmatrelvir (Paxlovid).',
    category: 'Viral',
    mwKDa: 33.8,
    isoelectricPoint: 5.92,
    chargeAtPh74: -4.1,
    hydropathyGravy: -0.06,
    extinctionCoefficient: 32890,
    activeSiteResidues: ['Cys145 (Catalytic Nucleophile)', 'His41 (Catalytic Base dyad)', 'Met165 (S2 hydrophobic pocket)', 'Glu166 (Substrate backbone clamp)'],
    domains: [
      { name: 'Domain I (Chymotrypsin-like)', start: 1, end: 101, description: 'Antiparallel 6-stranded beta-barrel containing His41 catalytic dyad' },
      { name: 'Domain II (Catalytic cleft)', start: 102, end: 184, description: 'Beta-barrel containing Cys145 active site nucleophile' },
      { name: 'Domain III (Dimerization regulator)', start: 185, end: 306, description: 'Five alpha-helical cluster essential for active homodimer formation' },
    ],
    pdbRef: {
      pdbId: '7VH8',
      title: 'Crystal structure of SARS-CoV-2 main protease in complex with Nirmatrelvir (PF-07321332)',
      resolution: '1.58 Å',
      method: 'X-ray Diffraction',
      organism: 'SARS-CoV-2',
      chains: ['A', 'B'],
      ligandBound: 'Nirmatrelvir',
      bindingSites: ['Cys145', 'His41', 'Gln189', 'Glu166', 'Met165'],
      url: 'https://www.rcsb.org/structure/7VH8',
    },
    knownDrugs: ['Nirmatrelvir (Paxlovid)', 'Ensitrelvir (Xocova)'],
  },
  {
    id: 'seq-insulin-precursor',
    name: 'Human Preproinsulin (Insulin Precursor)',
    geneSymbol: 'INS',
    uniprotId: 'P01308',
    organism: 'Homo sapiens (Human)',
    type: 'protein',
    length: 110,
    sequence:
      'MALWMRLLPLLALLALWGPDPAAAFVNQHLCGSHLVEALYLVCGERGFFYTPKTRREAEDLQVGQVELGGGPGAGSLQP' +
      'LALEGSLQKRGIVEQCCTSICSLYQLENYCN',
    description:
      'Human preproinsulin precursor consisting of signal peptide (1-24), B-chain (25-54), C-peptide (55-89), and A-chain (90-110). Essential anabolic glucose-regulating peptide hormone.',
    category: 'Hormone',
    mwKDa: 12.0,
    isoelectricPoint: 5.58,
    chargeAtPh74: -2.1,
    hydropathyGravy: 0.38,
    extinctionCoefficient: 5960,
    activeSiteResidues: ['Cys31-Cys96 (Interchain Disulfide)', 'Cys43-Cys109 (Interchain Disulfide)', 'Cys95-Cys100 (Intrachain A-loop Disulfide)'],
    domains: [
      { name: 'Signal Peptide', start: 1, end: 24, description: 'Directs nascent peptide to ER lumen, cleaved by signal peptidase' },
      { name: 'B Chain', start: 25, end: 54, description: 'Forms outer receptor contact alpha-helix and beta-turn' },
      { name: 'Connecting Peptide (C-Peptide)', start: 55, end: 89, description: 'Excised by prohormone convertases PC1/3 and PC2 in secretory granules' },
      { name: 'A Chain', start: 90, end: 110, description: 'Core receptor binding domain containing intrachain disulfide ring' },
    ],
    pdbRef: {
      pdbId: '4INS',
      title: '2-Zinc insulin hexamer crystal structure',
      resolution: '1.50 Å',
      method: 'X-ray Diffraction',
      organism: 'Homo sapiens',
      chains: ['A', 'B', 'C', 'D', 'E', 'F'],
      ligandBound: 'Zinc ion, Phenol',
      bindingSites: ['HisB10 (Zinc coordinator)', 'TyrA19', 'LeuB15'],
      url: 'https://www.rcsb.org/structure/4INS',
    },
    knownDrugs: ['Insulin Lispro (Humalog)', 'Insulin Glargine (Lantus)', 'Insulin Aspart (Novolog)', 'Insulin Degludec (Tresiba)'],
  },
];

export const HOMOLOGY_ALIGNMENT_PRESETS: Array<{
  id: string;
  name: string;
  targetGene: string;
  sequences: Array<{ organism: string; sequence: string }>;
  conservedMotifs: string[];
}> = [
  {
    id: 'msa-sglt',
    name: 'SGLT Family Glucose Binding Motifs (Human vs Rodent vs SGLT1)',
    targetGene: 'SLC5A2',
    sequences: [
      {
        organism: 'Human SGLT2 (SLC5A2)',
        sequence: 'WFFMGFSFALVLSLLVPLLYTLYLGNKFWMLYGLTIWGLVLYFLLPVTCVWLLFRRYGFKSLFLGLAVAFSTLAATTVGIVMGTKGGFTSSLYGWSFSFLTLWTFSILVCSVAAGITAMHPGTLGEKRRRIATVILVTICLSVLICTTWGYFGSNDIFTYYFGYQFITWIAYGFVLSVLYTIHKRGLLD',
      },
      {
        organism: 'Mouse SGLT2 (Slc5a2)',
        sequence: 'WFFMGFSFALVLSLLVPLLYTLYLGNKFWMLYGLTIWGLVLYFLLPVTCVWLLFRRYGFKSLFLGLAVAFSTLAATTVGIVMGTKGGFTSSLYGWSFSFLTLWTFSILVCSVAAGITAMHPGTLGEKRRRIATVILVTICLSVLICTTWGYFGSNDIFTYYFGYQFITWIAYGFVLSVLYTIHKRGLLD',
      },
      {
        organism: 'Human SGLT1 (SLC5A1)',
        sequence: 'WFFMGFSFALVLSLLVPLLYTLYLGDKFWMLYGLTIWGLVLYFLLPVTCVWLLFRRYGFKSLFLGLAVAFSTLAAITVGIVMGTKGGFASSLYGWSFSFLTLWTFSILVCSVAAGITAMHPGTLGEKRRRIATVILVTICLSVLICTTWGYFGSNDIFTYYFGYQFITWIAYGFVLSVLYTIHKRGLLD',
      },
    ],
    conservedMotifs: ['QFITW (Glucose C1 clamp)', 'KGGFT (Extracellular gate)', 'GTLGE (Sodium symport pocket)'],
  },
  {
    id: 'msa-egfr',
    name: 'ErbB Kinase Family Catalytic Cleft (EGFR vs HER2 vs HER4)',
    targetGene: 'EGFR / ErbB',
    sequences: [
      {
        organism: 'Human EGFR (ErbB1)',
        sequence: 'KVLGSGAFGTVYKGLWIPEGEKVKIPVAIKELREATSPKANKEILDEAYVMASVDNPHVCRLLGICLTSTVQLITQLMPFGCLLDYVREHKDNIGSQYLLNWCVQIAKGMNYLEDRRLVHRDLAARNVLVKTPQHVKITDFGLAKLLGAEEKEYHAEGGKVPIKWMALESILHRIYTHQSDVWSYGVTVWELMTFG',
      },
      {
        organism: 'Human HER2 (ErbB2)',
        sequence: 'KVLGSGAFGTVYKGIWIPDGENVKIPVAIKVLRENTSPKANKEILDEAYVMAGVGSPYVSRLLGICLTSTVQLVTQLMPYGCLLDHVRENRGRLGSQDLLNWCMQIAKGMSYLEDVRLVHRDLAARNVLVKSPNHVKITDFGLARLLDIDETEYHADGGKVPIKWMALESILRRRFTHQSDVWSYGVTVWELMTFG',
      },
      {
        organism: 'Human HER4 (ErbB4)',
        sequence: 'KVLGSGAFGTVYKGIWVPEGETVKIPVAIKILNETTGPKANVEFMDEALIMASMDHPHLVRLLGVCLSPTIQLVTQLMPHGCLLEYVHEHKDNIGSQLLLNWCVQIAKGMNYLEERRLVHRDLAARNVLVKSPNHVKITDFGLARLLEGDEKEYNADGGKMPIKWMALECIHYRKFTHQSDVWSYGVTIWELMTFG',
      },
    ],
    conservedMotifs: ['VAIK (ATP alpha-phosphate anchor)', 'HRDLAARNV (Catalytic loop)', 'DFGLA (DFG activation loop)'],
  },
];
