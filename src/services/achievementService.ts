import { ScholarBadge, AchievementCategory, AchievementRarity, UserProfile } from '../types';

export interface ScholarActivityStats {
  mcqsSolved: number;
  mcqsCorrect: number;
  notesRead: number;
  compoundsResearched: number;
  drugsReviewed: number;
  labSimulationsCompleted: number;
  ddiChecksPerformed: number;
  researchPapersExplored: number;
  formulationsDesigned: number;
  studyStreakDays: number;
  examAttempts: number;
  pvReportsReviewed: number;
  structuresAnalyzed: number;
  lastActiveDate: string;
}

const STORAGE_KEY = 'rxscholar_activity_stats';
const UNLOCKED_BADGES_KEY = 'rxscholar_unlocked_badges';

export const DEFAULT_ACTIVITY_STATS: ScholarActivityStats = {
  mcqsSolved: 42,
  mcqsCorrect: 36,
  notesRead: 16,
  compoundsResearched: 18,
  drugsReviewed: 28,
  labSimulationsCompleted: 6,
  ddiChecksPerformed: 12,
  researchPapersExplored: 14,
  formulationsDesigned: 4,
  studyStreakDays: 12,
  examAttempts: 3,
  pvReportsReviewed: 8,
  structuresAnalyzed: 15,
  lastActiveDate: new Date().toISOString(),
};

export const SCHOLAR_BADGE_DEFINITIONS: Omit<ScholarBadge, 'currentCount' | 'isUnlocked' | 'unlockedAt'>[] = [
  {
    id: 'drug-master',
    title: 'Drug Master',
    category: 'drugs',
    description: 'Mastered pharmacology mechanisms, therapeutic classifications, and monographs for 25+ essential and investigational drugs.',
    iconName: 'Pill',
    rarity: 'Gold',
    xpReward: 350,
    requirementDescription: 'Review 25+ drug monographs & pharmacology profiles',
    targetCount: 25,
    syllabusArea: 'Pharmacology & Therapeutics',
  },
  {
    id: 'lab-veteran',
    title: 'Lab Veteran',
    category: 'lab',
    description: 'Executed 5+ wet-lab or analytical protocols, chromatography SST metrology tests, and formulation runs.',
    iconName: 'TestTubes',
    rarity: 'Silver',
    xpReward: 250,
    requirementDescription: 'Complete 5+ virtual lab simulations and analytical validations',
    targetCount: 5,
    syllabusArea: 'Pharmaceutical Analysis & Pharmaceutics',
  },
  {
    id: 'exam-ace',
    title: 'Exam Ace',
    category: 'mcq',
    description: 'Conquered 50+ GPAT, NIPER & Board licensure MCQs with superior clinical rationale mastery.',
    iconName: 'CheckSquare',
    rarity: 'Gold',
    xpReward: 400,
    requirementDescription: 'Solve 50+ MCQs across syllabus domains',
    targetCount: 50,
    syllabusArea: 'High-Yield Board Licensure',
  },
  {
    id: 'compound-detective',
    title: 'Structure Visionary',
    category: 'drugs',
    description: 'Researched 15+ 2D/3D chemical structures, molecular SMILES, Lipinski Rule of 5 properties, and SAR matrices.',
    iconName: 'Atom',
    rarity: 'Silver',
    xpReward: 200,
    requirementDescription: 'Analyze 15+ chemical compounds and bioactivity profiles',
    targetCount: 15,
    syllabusArea: 'Medicinal Chemistry',
  },
  {
    id: 'notes-scholar',
    title: 'Curriculum Scholar',
    category: 'notes',
    description: 'Reviewed and studied 15+ verified peer-reviewed pharmacy curriculum notes across semesters.',
    iconName: 'BookOpen',
    rarity: 'Bronze',
    xpReward: 150,
    requirementDescription: 'Review 15+ academic syllabus lecture notes',
    targetCount: 15,
    syllabusArea: 'Core B.Pharm / Pharm.D Curriculum',
  },
  {
    id: 'research-fellow',
    title: 'Research Fellow',
    category: 'research',
    description: 'Appraised 10+ peer-reviewed pharmaceutical research papers and formulated evidence-based hypotheses.',
    iconName: 'FileText',
    rarity: 'Platinum',
    xpReward: 500,
    requirementDescription: 'Explore 10+ research roadmaps, papers & journal case studies',
    targetCount: 10,
    syllabusArea: 'Pharmaceutical Research & Methodology',
  },
  {
    id: 'formulation-architect',
    title: 'Formulation Architect',
    category: 'lab',
    description: 'Designed 3+ innovative dosage delivery systems including nanoparticles, SMEDDS, and sustained-release matrices.',
    iconName: 'Layers',
    rarity: 'Gold',
    xpReward: 300,
    requirementDescription: 'Design or simulate 3+ novel pharmaceutical formulations',
    targetCount: 3,
    syllabusArea: 'Novel Drug Delivery Systems (NDDS)',
  },
  {
    id: 'clinical-sentinel',
    title: 'Safety Sentinel',
    category: 'clinical',
    description: 'Screened 10+ clinical drug-drug interactions and evaluated FDA MedWatch/EudraVigilance safety signals.',
    iconName: 'ShieldCheck',
    rarity: 'Silver',
    xpReward: 220,
    requirementDescription: 'Perform 10+ DDI checks & pharmacovigilance safety assessments',
    targetCount: 10,
    syllabusArea: 'Clinical Pharmacy & Pharmacovigilance',
  },
  {
    id: 'streak-prodigy',
    title: 'Scholar Prodigy',
    category: 'streak',
    description: 'Demonstrated exceptional dedication by maintaining a 7+ consecutive day study streak.',
    iconName: 'Flame',
    rarity: 'Platinum',
    xpReward: 450,
    requirementDescription: 'Maintain a 7-day continuous pharmacy study streak',
    targetCount: 7,
    syllabusArea: 'Academic Discipline & Persistence',
  },
  {
    id: 'grandmaster-scholar',
    title: 'GPAT Grandmaster',
    category: 'mcq',
    description: 'Solved 100+ multi-disciplinary questions across all 14 PCI pharmacy disciplines.',
    iconName: 'Award',
    rarity: 'Diamond',
    xpReward: 750,
    requirementDescription: 'Solve 100+ MCQs in practice and timed exam modes',
    targetCount: 100,
    syllabusArea: 'National Licensure Excellence',
  },
];

export class AchievementService {
  public static getActivityStats(): ScholarActivityStats {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_ACTIVITY_STATS, ...JSON.parse(saved) };
      }
    } catch {
      // fallback
    }
    return { ...DEFAULT_ACTIVITY_STATS };
  }

  public static saveActivityStats(stats: ScholarActivityStats): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // ignore
    }
  }

  public static getUnlockedBadgeMap(): Record<string, string> {
    try {
      const saved = localStorage.getItem(UNLOCKED_BADGES_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // fallback
    }
    // Default unlocked for starter account
    return {
      'drug-master': new Date(Date.now() - 86400000 * 3).toISOString(),
      'lab-veteran': new Date(Date.now() - 86400000 * 2).toISOString(),
      'compound-detective': new Date(Date.now() - 86400000 * 4).toISOString(),
      'notes-scholar': new Date(Date.now() - 86400000 * 5).toISOString(),
      'streak-prodigy': new Date(Date.now() - 86400000 * 1).toISOString(),
    };
  }

  public static saveUnlockedBadgeMap(map: Record<string, string>): void {
    try {
      localStorage.setItem(UNLOCKED_BADGES_KEY, JSON.stringify(map));
    } catch {
      // ignore
    }
  }

  public static getAllBadges(currentUser?: UserProfile | null): ScholarBadge[] {
    const stats = this.getActivityStats();
    const unlockedMap = this.getUnlockedBadgeMap();

    // Incorporate currentUser values if available
    const effectiveMCQsSolved = Math.max(stats.mcqsSolved, currentUser?.mcqsCompletedCount || 0);
    const effectiveStreak = Math.max(stats.studyStreakDays, currentUser?.studyStreak || 0);

    return SCHOLAR_BADGE_DEFINITIONS.map((def) => {
      let currentVal = 0;
      switch (def.id) {
        case 'drug-master':
          currentVal = stats.drugsReviewed;
          break;
        case 'lab-veteran':
          currentVal = stats.labSimulationsCompleted;
          break;
        case 'exam-ace':
        case 'grandmaster-scholar':
          currentVal = effectiveMCQsSolved;
          break;
        case 'compound-detective':
          currentVal = stats.compoundsResearched;
          break;
        case 'notes-scholar':
          currentVal = stats.notesRead;
          break;
        case 'research-fellow':
          currentVal = stats.researchPapersExplored;
          break;
        case 'formulation-architect':
          currentVal = stats.formulationsDesigned;
          break;
        case 'clinical-sentinel':
          currentVal = stats.ddiChecksPerformed + stats.pvReportsReviewed;
          break;
        case 'streak-prodigy':
          currentVal = effectiveStreak;
          break;
        default:
          currentVal = 0;
      }

      const isUnlocked = currentVal >= def.targetCount || !!unlockedMap[def.id];
      const unlockedAt = unlockedMap[def.id] || (isUnlocked ? new Date().toISOString() : undefined);

      return {
        ...def,
        currentCount: currentVal,
        isUnlocked,
        unlockedAt,
      };
    });
  }

  public static recordAction(
    actionType:
      | 'complete_mcq'
      | 'review_note'
      | 'research_compound'
      | 'review_drug'
      | 'run_lab_simulation'
      | 'check_ddi'
      | 'explore_research'
      | 'design_formulation'
      | 'take_exam'
      | 'review_pv',
    count: number = 1
  ): { newlyUnlockedBadges: ScholarBadge[] } {
    const stats = this.getActivityStats();
    const unlockedMap = this.getUnlockedBadgeMap();

    switch (actionType) {
      case 'complete_mcq':
        stats.mcqsSolved += count;
        break;
      case 'review_note':
        stats.notesRead += count;
        break;
      case 'research_compound':
        stats.compoundsResearched += count;
        break;
      case 'review_drug':
        stats.drugsReviewed += count;
        break;
      case 'run_lab_simulation':
        stats.labSimulationsCompleted += count;
        break;
      case 'check_ddi':
        stats.ddiChecksPerformed += count;
        break;
      case 'explore_research':
        stats.researchPapersExplored += count;
        break;
      case 'design_formulation':
        stats.formulationsDesigned += count;
        break;
      case 'take_exam':
        stats.examAttempts += count;
        break;
      case 'review_pv':
        stats.pvReportsReviewed += count;
        break;
    }

    stats.lastActiveDate = new Date().toISOString();
    this.saveActivityStats(stats);

    // Check if any badges are newly unlocked
    const allBadges = this.getAllBadges();
    const newlyUnlocked: ScholarBadge[] = [];

    allBadges.forEach((b) => {
      if (b.isUnlocked && !unlockedMap[b.id]) {
        unlockedMap[b.id] = new Date().toISOString();
        newlyUnlocked.push(b);
      }
    });

    if (newlyUnlocked.length > 0) {
      this.saveUnlockedBadgeMap(unlockedMap);
    }

    return { newlyUnlockedBadges: newlyUnlocked };
  }
}
