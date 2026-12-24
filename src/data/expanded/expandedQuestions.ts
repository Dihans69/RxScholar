import { QuestionItem, AnswerItem } from '../../types';

export const EXPANDED_QUESTIONS: QuestionItem[] = [
  {
    id: 'q-clopidogrel-omeprazole-cyp2c19',
    title: 'Why is Pantoprazole preferred over Omeprazole when co-administered with Clopidogrel post-PCI?',
    body: 'I frequently see cardiologists switch patients from omeprazole to pantoprazole following percutaneous coronary intervention (PCI) with drug-eluting stents. What is the exact enzymatic mechanism of the interaction with clopidogrel, and what clinical evidence supports the preference for pantoprazole?',
    subjectId: 'pharmacology',
    topic: 'Cardiovascular Pharmacology & Drug Interactions',
    authorId: 'user-resident-01',
    authorName: 'Dr. Priya Sharma, MD',
    authorRole: 'student',
    tags: ['Clopidogrel', 'Omeprazole', 'Pantoprazole', 'CYP2C19', 'Drug Interactions', 'PCI', 'Stents'],
    upvotes: 42,
    answersCount: 2,
    isAnswered: true,
    isSolved: true,
    views: 1820,
    createdAt: '2026-02-10T11:00:00.000Z',
    updatedAt: '2026-02-12T14:30:00.000Z',
  },
  {
    id: 'q-lyophilization-collapse-temperature',
    title: 'How to determine and prevent formulation collapse during freeze-drying (lyophilization) of monoclonal antibodies?',
    body: 'During primary drying of our high-concentration mAb formulation, we observed cake shrinkage and micro-collapse. How do glass transition temperature (Tg\') and collapse temperature (Tc) dictate the shelf temperature and chamber pressure settings in primary drying?',
    subjectId: 'pharmaceutics',
    topic: 'Sterile Products & Biologics Formulation',
    authorId: 'user-formulation-scientist',
    authorName: 'Ethan Wright, MPharm',
    authorRole: 'faculty',
    tags: ['Lyophilization', 'Monoclonal Antibodies', 'Biopharmaceutics', 'Freeze Drying', 'Formulation'],
    upvotes: 35,
    answersCount: 2,
    isAnswered: true,
    isSolved: true,
    views: 1410,
    createdAt: '2026-01-28T09:30:00.000Z',
    updatedAt: '2026-01-30T16:00:00.000Z',
  },
];

export const EXPANDED_ANSWERS: AnswerItem[] = [
  {
    id: 'ans-clopidogrel-omeprazole-01',
    questionId: 'q-clopidogrel-omeprazole-cyp2c19',
    authorId: 'faculty-clinical-01',
    authorName: 'Dr. Sarah Jenkins, PharmD, BCPS',
    authorRole: 'faculty',
    authorInstitution: 'Division of Hospital & Clinical Pharmacy',
    content: `Clopidogrel is an inactive thienopyridine prodrug that requires a two-step hepatic bioactivation process. In the first step, CYP1A2, CYP2B6, and CYP2C19 convert clopidogrel to 2-oxo-clopidogrel. In the second, critical rate-limiting step, **hepatic Cytochrome P450 2C19 (CYP2C19)** converts 2-oxo-clopidogrel into the active thiol metabolite that irreversibly inhibits platelet P2Y12 receptors.

**1. Omeprazole Mechanism**:
Omeprazole is both a substrate and a **potent, irreversible mechanism-based inhibitor of CYP2C19**. Concomitant omeprazole reduces circulating concentrations of clopidogrel's active thiol metabolite by **approximately 45%**, leading to significantly impaired platelet inhibition (higher Platelet Reactivity Units / residual platelet aggregation) and increased risk of catastrophic stent thrombosis and recurrent myocardial infarction.

**2. Why Pantoprazole is Preferred**:
Unlike omeprazole and esomeprazole, pantoprazole is predominantly metabolized via cytosolic sulfotransferase (SULT1A1) pathways rather than CYP2C19, and exhibits negligible competitive or mechanism-based inhibition of CYP2C19. In clinical pharmacodynamic studies, co-administration of pantoprazole produces no statistically significant or clinically relevant attenuation of clopidogrel's antiplatelet efficacy.

**Clinical Guideline Takeaway**:
The FDA Black Box Warning on clopidogrel and ACC/AHA guidelines explicitly advise against the concomitant use of omeprazole or esomeprazole. When gastroprotection is indicated in patients receiving dual antiplatelet therapy (DAPT), **pantoprazole or rabeprazole** should be selected.`,
    upvotes: 38,
    isAccepted: true,
    isVerified: true,
    verifiedBy: 'Dr. Rebecca Chen, MD, PhD',
    verifiedAt: '2026-02-11T10:00:00.000Z',
    references: [
      'FDA Drug Safety Communication: Concomitant use of Clopidogrel and Omeprazole',
      'Circulation 2010; 122:2619-2634 (COGENT Trial)',
    ],
    createdAt: '2026-02-10T14:15:00.000Z',
  },
  {
    id: 'ans-lyophilization-collapse-01',
    questionId: 'q-lyophilization-collapse-temperature',
    authorId: 'faculty-pharmaceutics-01',
    authorName: 'Dr. Alistair Vance, PhD',
    authorRole: 'faculty',
    authorInstitution: 'Center for Nanomedicine & Drug Delivery',
    content: `Cake collapse occurs when the temperature of the frozen product ($T_p$) during primary drying sublimation exceeds the formulation's **collapse temperature ($T_c$)**.

### 1. Thermodynamic Definitions
- **$T_g'$ (Glass Transition Temperature of the Maximally Freeze-Concentrated Solute)**: Measured via Differential Scanning Calorimetry (DSC). For typical antibody formulations containing non-crystallizing disaccharides (sucrose or trehalose), $T_g'$ is typically between **-32°C and -28°C**.
- **$T_c$ (Collapse Temperature)**: Measured directly via Freeze-Drying Microscopy (FDM). For amorphous disaccharide systems, $T_c$ is typically **1°C to 2°C higher than $T_g'$**.

### 2. Physical Mechanism of Collapse
During sublimation, ice crystals leave behind an open, porous interstitial matrix. If $T_p > T_c$, the viscosity of the amorphous freeze-concentrated solute matrix drops below $10^7$ Pa·s. Unable to support its own weight under gravity, the microscopic pore structure flows and collapses, sealing the sublimation front, massively increasing mass transfer resistance, prolonging drying times, causing high residual moisture (> 3%), and triggering protein unfolding / aggregation.

### 3. Optimization Protocol to Prevent Collapse
1. **Maintain Sublimation Front Margin**: Set shelf temperature ($T_s$) and chamber pressure ($P_c$) such that product temperature at the sublimation front ($T_p$) remains at least **2°C to 3°C below $T_c$** throughout primary drying:
   $$T_p \\le T_c - 2^\\circ\\text{C}$$
2. **Chamber Pressure Optimization**: Maintain chamber pressure at approximately 10% to 30% of the vapor pressure of ice at the target $T_p$ (typically 50 to 120 mTorr).
3. **Incorporate Bulking Agents**: If higher drying temperatures are required, incorporate crystallizing bulking agents (mannitol or glycine) at a 4:1 ratio with lyoprotectant sucrose, combined with an annealing step (-20°C for 2–4 hours) to crystallize mannitol into a rigid scaffold that supports the cake even if the amorphous sucrose-protein phase softens.`,
    upvotes: 29,
    isAccepted: true,
    isVerified: true,
    verifiedBy: 'Prof. Meenakshi Sundaram',
    verifiedAt: '2026-01-29T12:00:00.000Z',
    references: [
      'PDA Technical Report No. 39: Guidance for Temperature-Controlled Medicinal Products',
      'Journal of Pharmaceutical Sciences 2018; 107:12-32',
    ],
    createdAt: '2026-01-28T18:00:00.000Z',
  },
];
