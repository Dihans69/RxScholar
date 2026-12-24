import { PharmaNewsItem } from '../../types';

export const EXPANDED_NEWS: PharmaNewsItem[] = [
  {
    id: 'news-fda-approves-triple-incretin-retatrutide',
    title: 'FDA Grants Breakthrough Therapy Designation for Triple Incretin Agonist Retatrutide in MASH and High-Risk Obesity',
    summary: 'The US FDA has granted Breakthrough Therapy Designation to the once-weekly unimolecular GLP-1/GIP/glucagon receptor agonist following Phase 2 trial results demonstrating over 24% mean body weight reduction and 82% hepatic fat reduction in metabolic dysfunction-associated steatohepatitis.',
    content: `The United States Food and Drug Administration (FDA) has granted Breakthrough Therapy Designation to retatrutide (LY3437943), a first-in-class single-peptide triple hormone receptor agonist activating GLP-1, GIP, and glucagon receptors.

The regulatory decision was grounded in rigorous data from the Phase 2 trial published in the New England Journal of Medicine, which evaluated 338 patients with obesity and metabolic dysfunction-associated steatohepatitis (MASH). At the highest 12 mg dose, patients achieved a mean total body weight loss of 24.2% (approximately 58 lbs) at 48 weeks, without hitting a weight loss plateau.

Crucially for the Breakthrough designation, magnetic resonance imaging proton density fat fraction (MRI-PDFF) demonstrated an average 82% reduction in liver fat content, with 86% of patients with steatohepatitis achieving complete normalization of hepatic fat to under 5%.

Global Phase 3 clinical trials (the TRIUMPH clinical program) are actively enrolling over 9,000 patients across 45 countries to evaluate cardiovascular outcomes, renal protection, and long-term resolution of MASH fibrosis. Commercial availability is projected for late 2026 pending review of initial Phase 3 readouts.`,
    category: 'Drug Approvals',
    publishedAt: '2026-03-12T08:00:00.000Z',
    source: 'FDA Medical News & Regulatory Bulletin',
    sourceUrl: 'https://www.fda.gov/drugs/news-events-human-drugs',
    tags: ['FDA', 'Breakthrough Therapy', 'Incretins', 'Retatrutide', 'Obesity', 'MASH'],
    views: 4520,
    isFeatured: true,
  },
  {
    id: 'news-ema-approves-first-crispr-exa-cel-sickle-cell',
    title: 'European Medicines Agency Approves First CRISPR-Cas9 Gene-Editing Therapy for Severe Sickle Cell Disease and Beta-Thalassemia',
    summary: 'The European Commission has granted conditional marketing authorization to exagamglogene autotemcel (Casgevy), the first gene-editing medicine using CRISPR-Cas9 to edit a patient\'s own hematopoietic stem cells to reactivate fetal hemoglobin production.',
    content: `In a landmark milestone for genetic medicine, the European Commission, acting upon the positive opinion of the European Medicines Agency (EMA) Committee for Medicinal Products for Human Use (CHMP), has approved exagamglogene autotemcel (Casgevy).

Casgevy is indicated for patients aged 12 years and older with severe sickle cell disease (SCD) characterized by recurrent vaso-occlusive crises (VOCs) or transfusion-dependent beta-thalassemia (TDT) for whom hematopoietic stem cell transplantation is appropriate and no human leukocyte antigen (HLA)-matched donor is available.

The therapy utilizes Nobel-prize-winning CRISPR-Cas9 technology to genetically edit the erythroid enhancer region of the BCL11A gene in autologous CD34+ hematopoietic stem cells. By disrupting this repressor element, the cells reactivate production of fetal hemoglobin (HbF), which prevents erythrocyte sickling in sickle cell disease and compensates for absent adult beta-globin in beta-thalassemia.

In pivotal clinical trials, 97% of evaluable sickle cell patients remained completely free of severe vaso-occlusive crises for at least 12 consecutive months, and 93% of beta-thalassemia patients achieved full transfusion independence.`,
    category: 'Regulatory Updates',
    publishedAt: '2026-02-28T10:30:00.000Z',
    source: 'European Medicines Agency (EMA) Press Office',
    sourceUrl: 'https://www.ema.europa.eu/en/news',
    tags: ['EMA', 'CRISPR', 'Gene Editing', 'Sickle Cell', 'Thalassemia', 'Casgevy'],
    views: 3890,
    isFeatured: true,
  },
  {
    id: 'news-who-global-antibiotic-shortage-alert',
    title: 'WHO Issues Global Action Framework to Counter Critical Shortages of Pediatric Amoxicillin and First-Line Injectable Antibiotics',
    summary: 'The World Health Organization has released an urgent global procurement and regulatory framework to address widespread supply chain disruptions and manufacturing bottlenecks affecting basic pediatric antibiotics.',
    content: `The World Health Organization (WHO) has issued a Global Action Framework urging national regulatory authorities, pharmaceutical manufacturers, and health ministries to coordinate strategic buffer reserves and fast-track regulatory variations for critical antibiotics.

Over the past three winter respiratory viral seasons, more than 80 countries experienced severe shortages of oral amoxicillin suspensions and first-line cephalosporins, driven by unexpected post-pandemic infection surges, limited active pharmaceutical ingredient (API) manufacturing redundancy, and packaging component supply delays.

The WHO initiative establishes three emergency pillars:
1. **API Manufacturing Diversification**: Financial incentives and technology-transfer partnerships to establish fermentation facilities across multiple geographic regions, reducing overreliance on single-source suppliers.
2. **Standardized Pediatric Formulations**: Regulatory harmonization of dispersible tablet strengths (250 mg and 500 mg) that offer superior ambient shelf stability and lower transport volume compared to bulky reconstituted liquid suspensions.
3. **Global Shortage Sentinel Network**: A digital early-warning reporting portal tracking regional inventory depletions in real time to prevent regional hoarding.`,
    category: 'Global Pharma',
    publishedAt: '2026-01-18T14:15:00.000Z',
    source: 'World Health Organization (WHO) Media Centre',
    sourceUrl: 'https://www.who.int/news',
    tags: ['WHO', 'Antibiotics', 'Drug Shortages', 'Amoxicillin', 'Global Health', 'Supply Chain'],
    views: 2980,
    isFeatured: false,
  },
  {
    id: 'news-ai-de-novo-drug-discovery-clinical-readout',
    title: 'First Generative AI-Designed Small Molecule Enters Global Phase 2 Trials for Idiopathic Pulmonary Fibrosis with Novel Target',
    summary: 'A fully de novo AI-generated small-molecule inhibitor discovered and optimized via end-to-end generative chemistry platforms has advanced into global Phase 2 clinical trials, achieving complete target engagement and favorable lung safety.',
    content: `Biotechnology pioneer Insilico Medicine announced that ISM001-055 (Rentraxil), a small-molecule inhibitor of a novel biological target discovered entirely by generative artificial intelligence, has successfully dosed its 100th patient in an international multi-center Phase 2 trial for idiopathic pulmonary fibrosis (IPF).

Unlike traditional drug discovery programs that require 4.5 to 6 years and millions of synthesized screening compounds to reach candidate nomination, the molecule was generated, validated, and synthesized in under 18 months at a fraction of conventional R&D expenditure.

The AI platform utilized deep generative neural networks (Generative Adversarial Networks and Transformer architectures) to simultaneously predict novel druggable biological targets associated with lung aging/fibrosis and design de novo small molecules with optimized Lipinski physicochemical properties, sub-nanomolar target potency, and favorable pharmacokinetic metabolic stability.

Early Phase 2 clinical data demonstrated significant, dose-dependent preservation of forced vital capacity (FVC) in treated patients over 12 weeks, with no drug-related grade 3/4 hepatotoxicity or cardiac repolarization abnormalities observed.`,
    category: 'Research',
    publishedAt: '2026-03-04T09:00:00.000Z',
    source: 'Nature Biotechnology / BioCentury Intelligence',
    sourceUrl: 'https://www.nature.com/nbt',
    tags: ['AI in Pharma', 'Drug Discovery', 'Generative Chemistry', 'Pulmonary Fibrosis', 'Biotechnology'],
    views: 5120,
    isFeatured: true,
  },
];
