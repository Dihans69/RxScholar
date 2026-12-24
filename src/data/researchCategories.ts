import { ResearchCategory, ResearchStudyType } from '../types';

export interface ResearchCategoryMeta {
  id: ResearchCategory;
  name: string;
  shortDesc: string;
  iconName: string;
  themeColor: string;
  badgeBg: string;
  badgeText: string;
}

export const ALL_RESEARCH_CATEGORIES: ResearchCategoryMeta[] = [
  {
    id: 'Pharmaceutics',
    name: 'Pharmaceutics',
    shortDesc: 'Dosage form design, formulation science, and biopharmaceutics',
    iconName: 'FlaskConical',
    themeColor: 'indigo',
    badgeBg: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    badgeText: 'text-indigo-700',
  },
  {
    id: 'Pharmacology',
    name: 'Pharmacology',
    shortDesc: 'Mechanisms of drug action, pharmacodynamics, and therapeutic targets',
    iconName: 'Activity',
    themeColor: 'emerald',
    badgeBg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    badgeText: 'text-emerald-700',
  },
  {
    id: 'Pharmaceutical Chemistry',
    name: 'Pharmaceutical Chemistry',
    shortDesc: 'Chemical synthesis, SAR studies, and physicochemical properties of APIs',
    iconName: 'Atom',
    themeColor: 'cyan',
    badgeBg: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    badgeText: 'text-cyan-700',
  },
  {
    id: 'Medicinal Chemistry',
    name: 'Medicinal Chemistry',
    shortDesc: 'Rational drug design, lead optimization, and molecular docking',
    iconName: 'Dna',
    themeColor: 'blue',
    badgeBg: 'bg-blue-50 text-blue-800 border-blue-200',
    badgeText: 'text-blue-700',
  },
  {
    id: 'Pharmacognosy',
    name: 'Pharmacognosy',
    shortDesc: 'Natural product chemistry, phytomedicines, and herbal drug standardization',
    iconName: 'Leaf',
    themeColor: 'lime',
    badgeBg: 'bg-lime-50 text-lime-850 border-lime-200',
    badgeText: 'text-lime-700',
  },
  {
    id: 'Pharmaceutical Analysis',
    name: 'Pharmaceutical Analysis',
    shortDesc: 'Chromatography, spectroscopy, mass spectrometry, and quality control',
    iconName: 'SearchCheck',
    themeColor: 'violet',
    badgeBg: 'bg-violet-50 text-violet-800 border-violet-200',
    badgeText: 'text-violet-700',
  },
  {
    id: 'Clinical Pharmacy',
    name: 'Clinical Pharmacy',
    shortDesc: 'Patient pharmacotherapy, TDM, drug interactions, and hospital practice',
    iconName: 'Stethoscope',
    themeColor: 'teal',
    badgeBg: 'bg-teal-50 text-teal-800 border-teal-200',
    badgeText: 'text-teal-700',
  },
  {
    id: 'Drug Discovery',
    name: 'Drug Discovery',
    shortDesc: 'Target identification, high-throughput screening, and hit-to-lead pipelines',
    iconName: 'Sparkles',
    themeColor: 'amber',
    badgeBg: 'bg-amber-50 text-amber-850 border-amber-200',
    badgeText: 'text-amber-700',
  },
  {
    id: 'Drug Delivery',
    name: 'Drug Delivery',
    shortDesc: 'Targeted carriers, liposomes, sustained-release, and implantable systems',
    iconName: 'Layers',
    themeColor: 'purple',
    badgeBg: 'bg-purple-50 text-purple-800 border-purple-200',
    badgeText: 'text-purple-700',
  },
  {
    id: 'Nanotechnology',
    name: 'Nanotechnology',
    shortDesc: 'Nanoparticles, dendrimers, LNPs, and nano-emulsions in biomedicine',
    iconName: 'Cpu',
    themeColor: 'rose',
    badgeBg: 'bg-rose-50 text-rose-800 border-rose-200',
    badgeText: 'text-rose-700',
  },
  {
    id: 'Biotechnology',
    name: 'Biotechnology',
    shortDesc: 'Recombinant therapeutics, gene editing, mRNA platforms, and fermentation',
    iconName: 'GitBranch',
    themeColor: 'fuchsia',
    badgeBg: 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200',
    badgeText: 'text-fuchsia-700',
  },
  {
    id: 'Pharmacovigilance',
    name: 'Pharmacovigilance',
    shortDesc: 'Post-marketing surveillance, ADR signal detection, and risk management',
    iconName: 'ShieldAlert',
    themeColor: 'orange',
    badgeBg: 'bg-orange-50 text-orange-850 border-orange-200',
    badgeText: 'text-orange-700',
  },
  {
    id: 'Clinical Research',
    name: 'Clinical Research',
    shortDesc: 'Phase I-IV trials, protocol design, bioequivalence, and GCP compliance',
    iconName: 'FileCheck',
    themeColor: 'sky',
    badgeBg: 'bg-sky-50 text-sky-800 border-sky-200',
    badgeText: 'text-sky-700',
  },
  {
    id: 'AI in Pharmacy',
    name: 'AI in Pharmacy',
    shortDesc: 'Machine learning for drug design, QSAR modeling, and clinical decision support',
    iconName: 'Bot',
    themeColor: 'indigo',
    badgeBg: 'bg-indigo-50 text-indigo-850 border-indigo-300',
    badgeText: 'text-indigo-700',
  },
  {
    id: 'Pharmaceutical Biotechnology',
    name: 'Pharmaceutical Biotechnology',
    shortDesc: 'Monoclonal antibodies, biosimilars, cell & gene therapies, and vaccine vectors',
    iconName: 'Workflow',
    themeColor: 'emerald',
    badgeBg: 'bg-emerald-50 text-emerald-850 border-emerald-300',
    badgeText: 'text-emerald-700',
  },
  {
    id: 'Regulatory Science',
    name: 'Regulatory Science',
    shortDesc: 'FDA/EMA/ICH guidelines, CTD dossiers, GMP validation, and patent law',
    iconName: 'Scale',
    themeColor: 'slate',
    badgeBg: 'bg-slate-100 text-slate-800 border-slate-300',
    badgeText: 'text-slate-700',
  },
];

export const RESEARCH_STUDY_TYPES: ResearchStudyType[] = [
  'Original Research',
  'Systematic Review',
  'Meta-Analysis',
  'Clinical Trial',
  'Narrative Review',
  'Short Communication',
  'Case Study',
];

export const PUBLICATION_YEARS: number[] = [2026, 2025, 2024, 2023, 2022, 2021, 2020];
