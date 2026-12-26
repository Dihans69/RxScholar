import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  CheckSquare,
  HelpCircle,
  Pill,
  Newspaper,
  Microscope,
  Tags,
  Search,
  PlusCircle,
  Edit,
  Trash2,
  Eye,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Award,
  EyeOff,
  Flame,
  Check,
  X,
  ExternalLink,
  Upload,
  Plus,
  Box,
  Layers,
} from 'lucide-react';
import { AdminEquipmentComponentManager } from './AdminEquipmentComponentManager';
import { equipment3DService } from '../../services/equipment3dService';
import {
  NoteItem,
  MCQItem,
  QuestionItem,
  AnswerItem,
  DrugMonograph,
  PharmaNewsItem,
  PharmaNewsCategory,
  ResearchItem,
  ResearchTopic,
  ResearchCategory,
  ResearchStudyType,
  SubjectId,
  CourseType,
  SemesterType,
  TagItem,
} from '../../types';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import { ALL_RESEARCH_CATEGORIES, RESEARCH_STUDY_TYPES } from '../../data/researchCategories';
import { DbService, DbSectionKey, DbSeedProgress } from '../../services/dbService';

interface AdminContentManagerProps {
  notes?: NoteItem[];
  mcqs?: MCQItem[];
  questions?: QuestionItem[];
  drugs?: DrugMonograph[];
  news?: PharmaNewsItem[];
  research?: ResearchItem[];
  onRefreshData: () => void;
  onSetStatusMessage: (msg: string) => void;
  readOnly?: boolean;
}

const COURSES: CourseType[] = ['B.Pharm', 'M.Pharm', 'Pharm.D', 'D.Pharm'];
const SEMESTERS: SemesterType[] = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
  'Year 1',
  'Year 2',
  'Year 3',
  'Year 4',
  'Year 5',
  'Year 6',
];

const NEWS_CATEGORIES: PharmaNewsCategory[] = [
  'Pharmaceutical Industry',
  'Drug Approvals',
  'Regulatory Updates',
  'Clinical Trials',
  'Research',
  'Biotechnology',
  'Medical Devices',
  'Pharmacy Education',
  'Careers',
  'Pharmacovigilance',
  'Government Updates',
  'Global Pharma',
];

const RESEARCH_TOPICS: ResearchTopic[] = [
  'Drug delivery',
  'Nanotechnology',
  'Drug discovery',
  'AI in pharmacy',
  'Pharmacology',
  'Pharmaceutics',
  'Clinical research',
  'Biotechnology',
  'Formulation development',
  'Pharmaceutical analysis',
];

export const AdminContentManager: React.FC<AdminContentManagerProps> = ({
  notes = [],
  mcqs = [],
  questions = [],
  drugs = [],
  news = [],
  research = [],
  onRefreshData,
  onSetStatusMessage,
  readOnly = false,
}) => {
  const [contentSubTab, setContentSubTab] = useState<
    '3d-equipment' | 'notes' | 'mcqs' | 'qa' | 'news' | 'research' | 'drugs' | 'tags'
  >('3d-equipment');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const safeNotes = notes || [];
  const safeMcqs = mcqs || [];
  const safeQuestions = questions || [];
  const safeDrugs = drugs || [];
  const safeNews = news || [];
  const safeResearch = research || [];

  // Tags state
  const [tagsList, setTagsList] = useState<TagItem[]>([]);
  const [newTagName, setNewTagName] = useState('');

  // Per-section database reset state
  const [sectionResetConfirm, setSectionResetConfirm] = useState(false);
  const [sectionResetBusy, setSectionResetBusy] = useState(false);
  const [sectionResetProgress, setSectionResetProgress] = useState<DbSeedProgress | null>(null);

  const subTabToDbKey: Partial<Record<typeof contentSubTab, DbSectionKey>> = {
    notes: 'notes',
    mcqs: 'mcqs',
    qa: 'qa',
    news: 'news',
    research: 'research',
    drugs: 'drugs',
    tags: 'tags',
  };

  const handleResetActiveSection = async () => {
    const dbKey = subTabToDbKey[contentSubTab];
    if (!dbKey || sectionResetBusy) return;
    setSectionResetConfirm(false);
    setSectionResetBusy(true);
    try {
      const res = await DbService.resetSection(dbKey, {
        syncFirestore: true,
        clearExistingFirestore: false,
        onProgress: (p) => setSectionResetProgress({ ...p }),
      });
      const r = res.results[dbKey];
      if (dbKey === 'tags') {
        const updatedTags = await DbService.getTags();
        setTagsList(updatedTags);
      }
      onRefreshData();
      onSetStatusMessage(`${r.label}: 100% — ${r.message}`);
    } finally {
      setSectionResetBusy(false);
    }
  };

  // Note Modal State
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteShortDesc, setNoteShortDesc] = useState('');
  const [noteSubject, setNoteSubject] = useState<SubjectId>('pharmacology');
  const [noteTopic, setNoteTopic] = useState('');
  const [noteCourse, setNoteCourse] = useState<CourseType>('B.Pharm');
  const [noteSemester, setNoteSemester] = useState<SemesterType>('Semester 5');
  const [noteAuthorName, setNoteAuthorName] = useState('Faculty Editorial Board');
  const [noteAuthorRole, setNoteAuthorRole] = useState('Professor of Pharmacology');
  const [noteCoverImage, setNoteCoverImage] = useState('');
  const [notePdfUrl, setNotePdfUrl] = useState('');
  const [noteTags, setNoteTags] = useState('');
  const [noteKeyTakeaways, setNoteKeyTakeaways] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteIsPublished, setNoteIsPublished] = useState(true);
  const [noteIsFeatured, setNoteIsFeatured] = useState(false);

  // MCQ Modal State
  const [mcqModalOpen, setMcqModalOpen] = useState(false);
  const [editingMcq, setEditingMcq] = useState<MCQItem | null>(null);
  const [mcqSubject, setMcqSubject] = useState<SubjectId>('pharmacology');
  const [mcqTopic, setMcqTopic] = useState('');
  const [mcqDifficulty, setMcqDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [mcqQuestion, setMcqQuestion] = useState('');
  const [mcqOptA, setMcqOptA] = useState('');
  const [mcqOptB, setMcqOptB] = useState('');
  const [mcqOptC, setMcqOptC] = useState('');
  const [mcqOptD, setMcqOptD] = useState('');
  const [mcqCorrectOpt, setMcqCorrectOpt] = useState<'a' | 'b' | 'c' | 'd'>('a');
  const [mcqExplanation, setMcqExplanation] = useState('');
  const [mcqReference, setMcqReference] = useState('');
  const [mcqIsPYQ, setMcqIsPYQ] = useState(false);
  const [mcqPYQExam, setMcqPYQExam] = useState('GPAT 2024');
  const [mcqIsDaily, setMcqIsDaily] = useState(false);
  const [mcqIsPublished, setMcqIsPublished] = useState(true);

  // Drug Modal State
  const [drugModalOpen, setDrugModalOpen] = useState(false);
  const [editingDrug, setEditingDrug] = useState<DrugMonograph | null>(null);
  const [drugGenericName, setDrugGenericName] = useState('');
  const [drugBrandNames, setDrugBrandNames] = useState('');
  const [drugTherapeuticClass, setDrugTherapeuticClass] = useState('Cardiovascular');
  const [drugPharmacologicalClass, setDrugPharmacologicalClass] = useState('');
  const [drugMechanismOfAction, setDrugMechanismOfAction] = useState('');
  const [drugIndications, setDrugIndications] = useState('');
  const [drugDosage, setDrugDosage] = useState('');
  const [drugAdverseEffects, setDrugAdverseEffects] = useState('');
  const [drugContraindications, setDrugContraindications] = useState('');
  const [drugBlackBoxWarning, setDrugBlackBoxWarning] = useState('');
  const [drugPregnancyCategory, setDrugPregnancyCategory] = useState<'A' | 'B' | 'C' | 'D' | 'X'>('B');
  const [drugInteractions, setDrugInteractions] = useState('');
  const [drugCounselingPoints, setDrugCounselingPoints] = useState('');
  const [drugPkAbsorption, setDrugPkAbsorption] = useState('');
  const [drugPkDistribution, setDrugPkDistribution] = useState('');
  const [drugPkMetabolism, setDrugPkMetabolism] = useState('');
  const [drugPkElimination, setDrugPkElimination] = useState('');
  const [drugPkHalfLife, setDrugPkHalfLife] = useState('');
  const [drugIsPublished, setDrugIsPublished] = useState(true);
  const [drugIsFeatured, setDrugIsFeatured] = useState(false);

  // News Modal State
  const [newsModalOpen, setNewsModalOpen] = useState(false);
  const [editingNews, setEditingNews] = useState<PharmaNewsItem | null>(null);
  const [newsHeadline, setNewsHeadline] = useState('');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsFullArticle, setNewsFullArticle] = useState('');
  const [newsFeaturedImage, setNewsFeaturedImage] = useState('');
  const [newsCategory, setNewsCategory] = useState<PharmaNewsCategory>('Drug Approvals');
  const [newsTags, setNewsTags] = useState('');
  const [newsAuthor, setNewsAuthor] = useState('RxScholar Editorial Bureau');
  const [newsSource, setNewsSource] = useState('FDA Press Center');
  const [newsSourceUrl, setNewsSourceUrl] = useState('');
  const [newsIsPublished, setNewsIsPublished] = useState(true);
  const [newsIsFeatured, setNewsIsFeatured] = useState(false);
  const [newsReadTime, setNewsReadTime] = useState(4);

  // Research Modal State
  const [researchModalOpen, setResearchModalOpen] = useState(false);
  const [editingResearch, setEditingResearch] = useState<ResearchItem | null>(null);
  const [resTitle, setResTitle] = useState('');
  const [resAbstract, setResAbstract] = useState('');
  const [resFullSummary, setResFullSummary] = useState('');
  const [resClinicalImplications, setResClinicalImplications] = useState('');
  const [resTopic, setResTopic] = useState<string>('Pharmaceutics');
  const [resStudyType, setResStudyType] = useState<ResearchStudyType>('Original Research');
  const [resAuthors, setResAuthors] = useState('');
  const [resJournal, setResJournal] = useState('');
  const [resDoi, setResDoi] = useState('');
  const [resOriginalUrl, setResOriginalUrl] = useState('');
  const [resYear, setResYear] = useState<number>(new Date().getFullYear());
  const [resObjective, setResObjective] = useState('');
  const [resMethodology, setResMethodology] = useState('');
  const [resResults, setResResults] = useState('');
  const [resConclusion, setResConclusion] = useState('');
  const [resTags, setResTags] = useState('');
  const [resKeyFindings, setResKeyFindings] = useState('');
  const [resIsPublished, setResIsPublished] = useState(true);
  const [resIsFeatured, setResIsFeatured] = useState(false);
  const [resIsVerified, setResIsVerified] = useState(true);

  // Load tags
  useEffect(() => {
    DbService.getTags().then((t) => setTagsList(t));
  }, []);

  // --- Handlers for Notes ---
  const handleOpenAddNote = () => {
    setEditingNote(null);
    setNoteTitle('');
    setNoteShortDesc('');
    setNoteSubject('pharmacology');
    setNoteTopic('');
    setNoteCourse('B.Pharm');
    setNoteSemester('Semester 5');
    setNoteAuthorName('Faculty Editorial Board');
    setNoteAuthorRole('Professor of Pharmacology');
    setNoteCoverImage('');
    setNotePdfUrl('');
    setNoteTags('');
    setNoteKeyTakeaways('');
    setNoteContent('');
    setNoteIsPublished(true);
    setNoteIsFeatured(false);
    setNoteModalOpen(true);
  };

  const handleOpenEditNote = (n: NoteItem) => {
    setEditingNote(n);
    setNoteTitle(n.title);
    setNoteShortDesc(n.shortDescription || n.summary);
    setNoteSubject(n.subjectId);
    setNoteTopic(n.topic);
    setNoteCourse(n.course || 'B.Pharm');
    setNoteSemester(n.semester || 'Semester 5');
    setNoteAuthorName(n.author.name);
    setNoteAuthorRole(n.author.role);
    setNoteCoverImage(n.coverImage || '');
    setNotePdfUrl(n.pdfUrl || '');
    setNoteTags(n.tags.join(', '));
    setNoteKeyTakeaways(n.keyTakeaways.join('\n'));
    setNoteContent(n.content);
    setNoteIsPublished(n.isPublished ?? true);
    setNoteIsFeatured(n.isFeatured || false);
    setNoteModalOpen(true);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const tagArray = noteTags.split(',').map((t) => t.trim()).filter(Boolean);
    const takeawayArray = noteKeyTakeaways.split('\n').map((t) => t.trim()).filter(Boolean);

    const notePayload: NoteItem = {
      id: editingNote ? editingNote.id : `note_${Date.now()}`,
      title: noteTitle,
      shortDescription: noteShortDesc,
      summary: noteShortDesc || noteTitle,
      subjectId: noteSubject,
      topic: noteTopic || noteTitle,
      course: noteCourse,
      semester: noteSemester,
      level: 'Undergraduate',
      author: {
        uid: editingNote?.author.uid || 'fac_admin',
        name: noteAuthorName,
        role: noteAuthorRole,
        institution: 'RxScholar Faculty Board',
      },
      coverImage: noteCoverImage || undefined,
      pdfUrl: notePdfUrl || undefined,
      tags: tagArray.length ? tagArray : [noteSubject],
      keyTakeaways: takeawayArray.length ? takeawayArray : ['Key clinical pearl'],
      content: noteContent,
      readingTimeMinutes: Math.max(3, Math.round(noteContent.length / 500)),
      upvotes: editingNote?.upvotes || 0,
      views: editingNote?.views || 1,
      isPublished: noteIsPublished,
      isFeatured: noteIsFeatured,
      createdAt: editingNote?.createdAt || new Date().toISOString(),
    };

    try {
      if (editingNote) {
        await DbService.updateNote(notePayload);
        onSetStatusMessage(`Note "${noteTitle}" updated successfully!`);
      } else {
        await DbService.addNote(notePayload);
        onSetStatusMessage(`Note "${noteTitle}" added to curriculum repository!`);
      }
      setNoteModalOpen(false);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to save note');
    }
  };

  const handleDeleteNote = async (id: string, title: string) => {
    if (!window.confirm(`Delete note "${title}"?`)) return;
    try {
      await DbService.deleteNote(id);
      onSetStatusMessage(`Note "${title}" deleted.`);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete note');
    }
  };

  const handleToggleNotePublish = async (n: NoteItem) => {
    try {
      await DbService.updateNote({ ...n, isPublished: !n.isPublished });
      onSetStatusMessage(`Note visibility updated.`);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to update note status');
    }
  };

  // --- Handlers for MCQs ---
  const handleOpenAddMcq = () => {
    setEditingMcq(null);
    setMcqSubject('pharmacology');
    setMcqTopic('');
    setMcqDifficulty('Medium');
    setMcqQuestion('');
    setMcqOptA('');
    setMcqOptB('');
    setMcqOptC('');
    setMcqOptD('');
    setMcqCorrectOpt('a');
    setMcqExplanation('');
    setMcqReference('');
    setMcqIsPYQ(false);
    setMcqPYQExam('GPAT 2024');
    setMcqIsDaily(false);
    setMcqIsPublished(true);
    setMcqModalOpen(true);
  };

  const handleOpenEditMcq = (m: MCQItem) => {
    setEditingMcq(m);
    setMcqSubject(m.subjectId);
    setMcqTopic(m.topic);
    setMcqDifficulty(m.difficulty);
    setMcqQuestion(m.question);
    setMcqOptA(m.options.find((o) => o.id === 'a')?.text || '');
    setMcqOptB(m.options.find((o) => o.id === 'b')?.text || '');
    setMcqOptC(m.options.find((o) => o.id === 'c')?.text || '');
    setMcqOptD(m.options.find((o) => o.id === 'd')?.text || '');
    setMcqCorrectOpt((m.correctOptionId as any) || 'a');
    setMcqExplanation(m.explanation);
    setMcqReference(m.reference || '');
    setMcqIsPYQ(m.isPYQ || false);
    setMcqPYQExam(m.pyqExamYear || 'GPAT 2024');
    setMcqIsDaily(m.isDaily || false);
    setMcqIsPublished(m.isPublished ?? true);
    setMcqModalOpen(true);
  };

  const handleSaveMcq = async (e: React.FormEvent) => {
    e.preventDefault();
    const mcqPayload: MCQItem = {
      id: editingMcq ? editingMcq.id : `mcq_${Date.now()}`,
      subjectId: mcqSubject,
      topic: mcqTopic || mcqSubject,
      difficulty: mcqDifficulty,
      question: mcqQuestion,
      options: [
        { id: 'a', text: mcqOptA },
        { id: 'b', text: mcqOptB },
        { id: 'c', text: mcqOptC },
        { id: 'd', text: mcqOptD },
      ],
      correctOptionId: mcqCorrectOpt,
      explanation: mcqExplanation,
      reference: mcqReference || undefined,
      isPYQ: mcqIsPYQ,
      pyqExamYear: mcqIsPYQ ? mcqPYQExam : undefined,
      isDaily: mcqIsDaily,
      isPublished: mcqIsPublished,
      tags: [mcqSubject, mcqDifficulty.toLowerCase()],
      createdAt: editingMcq?.createdAt || new Date().toISOString(),
    };

    try {
      if (editingMcq) {
        await DbService.updateMCQ(mcqPayload);
        onSetStatusMessage('MCQ updated successfully!');
      } else {
        await DbService.addMCQ(mcqPayload);
        onSetStatusMessage('MCQ added to Question Bank!');
      }
      setMcqModalOpen(false);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to save MCQ');
    }
  };

  const handleDeleteMcq = async (id: string) => {
    if (!window.confirm('Delete this MCQ?')) return;
    try {
      await DbService.deleteMCQ(id);
      onSetStatusMessage('MCQ deleted from bank.');
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete MCQ');
    }
  };

  // --- Handlers for News ---
  const handleOpenAddNews = () => {
    setEditingNews(null);
    setNewsHeadline('');
    setNewsSummary('');
    setNewsFullArticle('');
    setNewsFeaturedImage('');
    setNewsCategory('Drug Approvals');
    setNewsTags('');
    setNewsAuthor('RxScholar Editorial Bureau');
    setNewsSource('FDA Press Center');
    setNewsSourceUrl('');
    setNewsIsPublished(true);
    setNewsIsFeatured(false);
    setNewsReadTime(4);
    setNewsModalOpen(true);
  };

  const handleOpenEditNews = (n: PharmaNewsItem) => {
    setEditingNews(n);
    setNewsHeadline(n.title);
    setNewsSummary(n.summary);
    setNewsFullArticle(n.content);
    setNewsFeaturedImage(n.imageUrl || '');
    setNewsCategory(n.category);
    setNewsTags(n.tags.join(', '));
    setNewsAuthor(n.author || 'Editorial');
    setNewsSource(n.source);
    setNewsSourceUrl(n.sourceUrl || '');
    setNewsIsPublished(n.isPublished ?? true);
    setNewsIsFeatured(n.isFeatured || false);
    setNewsReadTime(4);
    setNewsModalOpen(true);
  };

  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault();
    const tagArray = newsTags.split(',').map((t) => t.trim()).filter(Boolean);

    const newsPayload: PharmaNewsItem = {
      id: editingNews ? editingNews.id : `news_${Date.now()}`,
      title: newsHeadline,
      summary: newsSummary,
      content: newsFullArticle,
      imageUrl: newsFeaturedImage || undefined,
      category: newsCategory,
      tags: tagArray.length ? tagArray : [newsCategory],
      author: newsAuthor,
      source: newsSource,
      sourceUrl: newsSourceUrl || undefined,
      isPublished: newsIsPublished,
      isFeatured: newsIsFeatured,
      publishedAt: editingNews?.publishedAt || new Date().toISOString(),
      views: editingNews?.views || 1,
    };

    try {
      if (editingNews) {
        await DbService.updateNews(newsPayload);
        onSetStatusMessage(`News article "${newsHeadline}" updated!`);
      } else {
        await DbService.addNews(newsPayload);
        onSetStatusMessage(`News article "${newsHeadline}" published!`);
      }
      setNewsModalOpen(false);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to save news article');
    }
  };

  const handleDeleteNews = async (id: string, headline: string) => {
    if (!window.confirm(`Delete news article "${headline}"?`)) return;
    try {
      await DbService.deleteNews(id);
      onSetStatusMessage(`News article deleted.`);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete news');
    }
  };

  // --- Handlers for Research ---
  const handleOpenAddResearch = () => {
    setEditingResearch(null);
    setResTitle('');
    setResAbstract('');
    setResFullSummary('');
    setResClinicalImplications('');
    setResTopic('Pharmaceutics');
    setResStudyType('Original Research');
    setResAuthors('');
    setResJournal('');
    setResDoi('');
    setResOriginalUrl('');
    setResYear(new Date().getFullYear());
    setResObjective('');
    setResMethodology('');
    setResResults('');
    setResConclusion('');
    setResTags('');
    setResKeyFindings('');
    setResIsPublished(true);
    setResIsFeatured(false);
    setResIsVerified(true);
    setResearchModalOpen(true);
  };

  const handleOpenEditResearch = (r: ResearchItem) => {
    setEditingResearch(r);
    setResTitle(r.title);
    setResAbstract(r.abstract);
    setResFullSummary(r.researchSummary || r.abstract);
    setResClinicalImplications(r.whyItMatters || '');
    setResTopic(r.category || 'Pharmaceutics');
    setResStudyType((r.researchType as ResearchStudyType) || 'Original Research');
    setResAuthors(r.authors.join(', '));
    setResJournal(r.journal);
    setResDoi(r.doi || '');
    setResOriginalUrl(r.sourceUrl || '');
    setResYear(r.publicationYear || (r.publicationDate ? new Date(r.publicationDate).getFullYear() : 2026));
    setResObjective(r.objective || '');
    setResMethodology(r.methodology || '');
    setResResults(r.results || '');
    setResConclusion(r.conclusion || '');
    setResTags(r.tags.join(', '));
    setResKeyFindings((r.keyFindings || []).join('\n'));
    setResIsPublished(r.isPublished ?? true);
    setResIsFeatured(r.isFeatured || false);
    setResIsVerified(r.isVerified ?? true);
    setResearchModalOpen(true);
  };

  const handleSaveResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const tagArray = resTags.split(',').map((t) => t.trim()).filter(Boolean);
    const authorArray = resAuthors.split(',').map((a) => a.trim()).filter(Boolean);
    const findingsArray = resKeyFindings.split('\n').map((f) => f.trim()).filter(Boolean);

    const resPayload: ResearchItem = {
      id: editingResearch ? editingResearch.id : `res_${Date.now()}`,
      title: resTitle.trim(),
      abstract: resAbstract.trim(),
      researchSummary: resFullSummary.trim() || resAbstract.trim().slice(0, 180) + '...',
      whyItMatters: resClinicalImplications.trim() || 'Translational therapeutic and pharmaceutical relevance.',
      category: resTopic as any,
      subjectId: resTopic.toLowerCase().replace(/\s+/g, '-') as ResearchItem['subjectId'],
      researchType: resStudyType,
      authors: authorArray.length ? authorArray : ['Lead Research Investigator'],
      journal: resJournal.trim() || 'Journal of Pharmaceutical Sciences',
      doi: resDoi.trim() || undefined,
      sourceUrl: resOriginalUrl.trim() || (resDoi ? `https://doi.org/${resDoi.trim()}` : undefined),
      publicationYear: resYear,
      objective: resObjective.trim() || undefined,
      methodology: resMethodology.trim() || undefined,
      results: resResults.trim() || undefined,
      conclusion: resConclusion.trim() || undefined,
      tags: tagArray.length ? tagArray : [resTopic, 'Research'],
      keyFindings: findingsArray.length ? findingsArray : ['Statistically significant pharmacokinetic outcome observed'],
      isPublished: resIsPublished,
      isFeatured: resIsFeatured,
      isVerified: resIsVerified,
      publicationDate: editingResearch?.publicationDate || new Date().toISOString(),
      views: editingResearch?.views || 1,
    };

    try {
      if (editingResearch) {
        await DbService.updateResearch(resPayload);
        onSetStatusMessage(`Research item "${resTitle}" updated!`);
      } else {
        await DbService.addResearch(resPayload);
        onSetStatusMessage(`Research paper "${resTitle}" added!`);
      }
      setResearchModalOpen(false);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to save research');
    }
  };

  const handleDeleteResearch = async (id: string, title: string) => {
    if (!window.confirm(`Delete research paper "${title}"?`)) return;
    try {
      await DbService.deleteResearch(id);
      onSetStatusMessage(`Research paper deleted.`);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete research');
    }
  };

  // --- Handlers for Drugs ---
  const handleOpenAddDrug = () => {
    setEditingDrug(null);
    setDrugGenericName('');
    setDrugBrandNames('');
    setDrugTherapeuticClass('Cardiovascular');
    setDrugPharmacologicalClass('');
    setDrugMechanismOfAction('');
    setDrugIndications('');
    setDrugDosage('');
    setDrugAdverseEffects('');
    setDrugContraindications('');
    setDrugBlackBoxWarning('');
    setDrugPregnancyCategory('B');
    setDrugInteractions('');
    setDrugCounselingPoints('');
    setDrugPkAbsorption('');
    setDrugPkDistribution('');
    setDrugPkMetabolism('');
    setDrugPkElimination('');
    setDrugPkHalfLife('');
    setDrugIsPublished(true);
    setDrugIsFeatured(false);
    setDrugModalOpen(true);
  };

  const handleOpenEditDrug = (d: DrugMonograph) => {
    setEditingDrug(d);
    setDrugGenericName(d.genericName);
    setDrugBrandNames(d.brandNames.join(', '));
    setDrugTherapeuticClass(d.therapeuticClass);
    setDrugPharmacologicalClass(d.pharmacologicalClass);
    setDrugMechanismOfAction(d.mechanismOfAction);
    setDrugIndications(d.indications.join('\n'));
    setDrugDosage(d.dosageAndAdministration);
    setDrugAdverseEffects(d.adverseEffects.join('\n'));
    setDrugContraindications(d.contraindications.join('\n'));
    setDrugBlackBoxWarning(d.blackBoxWarning || '');
    setDrugPregnancyCategory(d.pregnancyCategory as any);
    setDrugInteractions(d.drugInteractions.join('\n'));
    setDrugCounselingPoints(d.counselingPoints.join('\n'));
    setDrugPkAbsorption(d.pharmacokinetics.absorption || '');
    setDrugPkDistribution(d.pharmacokinetics.distribution || '');
    setDrugPkMetabolism(d.pharmacokinetics.metabolism || '');
    setDrugPkElimination(d.pharmacokinetics.elimination || '');
    setDrugPkHalfLife(d.pharmacokinetics.halfLife || '');
    setDrugIsPublished(d.isPublished ?? true);
    setDrugIsFeatured(d.isFeatured || false);
    setDrugModalOpen(true);
  };

  const handleSaveDrug = async (e: React.FormEvent) => {
    e.preventDefault();
    const brands = drugBrandNames.split(',').map((b) => b.trim()).filter(Boolean);
    const indics = drugIndications.split('\n').map((i) => i.trim()).filter(Boolean);
    const adverse = drugAdverseEffects.split('\n').map((a) => a.trim()).filter(Boolean);
    const contras = drugContraindications.split('\n').map((c) => c.trim()).filter(Boolean);
    const inters = drugInteractions.split('\n').map((i) => i.trim()).filter(Boolean);
    const counsel = drugCounselingPoints.split('\n').map((c) => c.trim()).filter(Boolean);

    const drugPayload: DrugMonograph = {
      id: editingDrug ? editingDrug.id : `drug_${Date.now()}`,
      genericName: drugGenericName,
      brandNames: brands.length ? brands : [drugGenericName],
      therapeuticClass: drugTherapeuticClass,
      pharmacologicalClass: drugPharmacologicalClass || drugTherapeuticClass,
      mechanismOfAction: drugMechanismOfAction || 'Receptor modulation',
      indications: indics.length ? indics : ['Clinical indication'],
      dosageAndAdministration: drugDosage || 'As directed',
      adverseEffects: adverse.length ? adverse : ['Common ADRs'],
      contraindications: contras.length ? contras : ['Hypersensitivity'],
      blackBoxWarning: drugBlackBoxWarning || undefined,
      pregnancyCategory: drugPregnancyCategory,
      drugInteractions: inters.length ? inters : ['See full monograph'],
      counselingPoints: counsel.length ? counsel : ['Take as directed'],
      pharmacokinetics: {
        absorption: drugPkAbsorption || 'Rapid absorption',
        distribution: drugPkDistribution || 'Extensive',
        metabolism: drugPkMetabolism || 'Hepatic',
        elimination: drugPkElimination || 'Renal',
        halfLife: drugPkHalfLife || 'Variable',
      },
      isPublished: drugIsPublished,
      isFeatured: drugIsFeatured,
      views: editingDrug?.views || 1,
    };

    try {
      if (editingDrug) {
        await DbService.updateDrug(drugPayload);
        onSetStatusMessage(`Drug monograph "${drugGenericName}" updated!`);
      } else {
        await DbService.addDrug(drugPayload);
        onSetStatusMessage(`Drug monograph "${drugGenericName}" added!`);
      }
      setDrugModalOpen(false);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to save drug monograph');
    }
  };

  const handleDeleteDrug = async (id: string, name: string) => {
    if (!window.confirm(`Delete drug monograph "${name}"?`)) return;
    try {
      await DbService.deleteDrug(id);
      onSetStatusMessage(`Drug monograph "${name}" deleted.`);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete drug');
    }
  };

  // --- Tag Management Handlers ---
  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    try {
      const newTag: TagItem = {
        id: `tag_${Date.now()}`,
        name: newTagName.trim(),
        category: 'general',
        count: 0,
      };
      await DbService.addTag(newTag);
      onSetStatusMessage(`Tag "${newTagName}" added.`);
      setNewTagName('');
      const updated = await DbService.getTags();
      setTagsList(updated);
    } catch (err: any) {
      alert(err.message || 'Failed to add tag');
    }
  };

  const handleDeleteTag = async (tagId: string, tagName: string) => {
    if (!window.confirm(`Delete tag "${tagName}"?`)) return;
    try {
      await DbService.deleteTag(tagId);
      onSetStatusMessage(`Tag "${tagName}" deleted.`);
      const updated = await DbService.getTags();
      setTagsList(updated);
    } catch (err: any) {
      alert(err.message || 'Failed to delete tag');
    }
  };

  // Delete Q&A Question
  const handleDeleteQuestion = async (qid: string, qTitle: string) => {
    if (!window.confirm(`Delete question "${qTitle}"?`)) return;
    try {
      await DbService.deleteQuestion(qid);
      onSetStatusMessage(`Question deleted.`);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete question');
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-tab Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
        {[
          {
            id: '3d-equipment',
            label: '3D Equipment & Components (CRUD)',
            icon: Box,
            count: equipment3DService.getAll().length,
            badge: '82% Benchmark',
          },
          { id: 'notes', label: 'Study Notes', icon: BookOpen, count: safeNotes.length },
          { id: 'mcqs', label: 'MCQs Bank', icon: CheckSquare, count: safeMcqs.length },
          { id: 'qa', label: 'Q&A Forum', icon: HelpCircle, count: safeQuestions.length },
          { id: 'news', label: 'Pharma News', icon: Newspaper, count: safeNews.length },
          { id: 'research', label: 'Research', icon: Microscope, count: safeResearch.length },
          { id: 'drugs', label: 'Monographs', icon: Pill, count: safeDrugs.length },
          { id: 'tags', label: 'Categories & Tags', icon: Tags, count: tagsList.length },
        ].map((tab) => {
          const Icon = tab.icon;
          const isSel = contentSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setContentSubTab(tab.id as any);
                setSearchTerm('');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                isSel
                  ? 'bg-slate-900 dark:bg-slate-800 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <Icon className={`w-4 h-4 ${isSel ? 'text-amber-400' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="text-[9px] px-1.5 py-0.2 rounded-full font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  {tab.badge}
                </span>
              )}
              {tab.count !== undefined && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    isSel
                      ? 'bg-slate-800 dark:bg-slate-700 text-slate-200'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Per-Section Reset Database Bar with Live Percentage */}
      {!readOnly && subTabToDbKey[contentSubTab] && (
        <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex flex-col gap-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-slate-300 font-medium">
              Reset only the <strong className="text-white uppercase">{contentSubTab}</strong> database section to default catalog values:
            </span>
            <div className="flex items-center gap-2">
              {sectionResetConfirm ? (
                <>
                  <button
                    type="button"
                    disabled={sectionResetBusy}
                    onClick={handleResetActiveSection}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                  >
                    Confirm Reset ({contentSubTab})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSectionResetConfirm(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={sectionResetBusy}
                  onClick={() => setSectionResetConfirm(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 font-semibold cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${sectionResetBusy ? 'animate-spin' : ''}`} />
                  <span>
                    {sectionResetBusy
                      ? `Resetting ${sectionResetProgress?.overallPercent ?? 0}%`
                      : `Reset ${contentSubTab.toUpperCase()} DB`}
                  </span>
                </button>
              )}
            </div>
          </div>
          {sectionResetProgress && sectionResetProgress.currentSectionKey === null && (
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-emerald-300">
                <span>
                  {sectionResetProgress.results[subTabToDbKey[contentSubTab]!]?.message || sectionResetProgress.currentTask}
                </span>
                <span className="font-bold">{sectionResetProgress.overallPercent}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-150"
                  style={{ width: `${sectionResetProgress.overallPercent}%` }}
                />
              </div>
            </div>
          )}
          {sectionResetBusy && sectionResetProgress && (
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-sky-300">
                <span>{sectionResetProgress.currentTask}</span>
                <span className="font-bold">{sectionResetProgress.overallPercent}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-150"
                  style={{ width: `${sectionResetProgress.overallPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------------- 0. 3D EQUIPMENT & COMPONENTS CRUD TAB ---------------- */}
      {contentSubTab === '3d-equipment' && (
        <AdminEquipmentComponentManager
          onSetStatusMessage={onSetStatusMessage}
          onRefreshData={onRefreshData}
          readOnly={readOnly}
        />
      )}

      {/* ---------------- 1. NOTES TAB ---------------- */}
      {contentSubTab === 'notes' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search notes by title, topic, author..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
              <select
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              >
                <option value="all">All Subjects</option>
                {SUBJECT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            {!readOnly && (
              <button
                onClick={handleOpenAddNote}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-1.5"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add New Note</span>
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-3">Note Title & Topic</th>
                    <th className="px-4 py-3">Discipline</th>
                    <th className="px-4 py-3">Course / Semester</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-center">Views / Saves</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {safeNotes
                    .filter((n) => {
                      const matchSearch =
                        n.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        n.topic.toLowerCase().includes(searchTerm.toLowerCase());
                      const matchSub = filterSubject === 'all' || n.subjectId === filterSubject;
                      return matchSearch && matchSub;
                    })
                    .map((n) => (
                      <tr key={n.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3 max-w-sm">
                          <div className="flex items-center gap-2">
                            {n.isFeatured && (
                              <span className="p-1 rounded-md bg-amber-100 text-amber-800" title="Featured on Homepage">
                                <Sparkles className="w-3 h-3" />
                              </span>
                            )}
                            <p className="font-bold text-slate-900 truncate">{n.title}</p>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">{n.topic}</p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap capitalize font-medium text-slate-800">
                          {n.subjectId}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                          {n.course} · {n.semester}
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          {readOnly ? (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                n.isPublished
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {n.isPublished ? 'Published' : 'Draft / Hidden'}
                            </span>
                          ) : (
                            <button
                              onClick={() => handleToggleNotePublish(n)}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                n.isPublished
                                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                              }`}
                            >
                              {n.isPublished ? 'Published' : 'Draft / Hidden'}
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap text-slate-500 font-mono">
                          {n.views || 0} / {n.upvotes || 0}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {readOnly ? (
                            <span className="text-[10px] font-mono text-slate-400">Read-Only</span>
                          ) : (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleOpenEditNote(n)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                                title="Edit Note"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteNote(n.id, n.title)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                title="Delete Note"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 2. MCQS TAB ---------------- */}
      {contentSubTab === 'mcqs' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search MCQs by stem prompt, topic..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>
              <select
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              >
                <option value="all">All Subjects</option>
                {SUBJECT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            {!readOnly && (
              <button
                onClick={handleOpenAddMcq}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-1.5"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add New MCQ</span>
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-3">Question Prompt</th>
                    <th className="px-4 py-3">Subject & Topic</th>
                    <th className="px-4 py-3 text-center">Difficulty</th>
                    <th className="px-4 py-3 text-center">Correct Ans</th>
                    <th className="px-4 py-3 text-center">Type</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {safeMcqs
                    .filter((m) => {
                      const matchSearch =
                        m.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        m.topic.toLowerCase().includes(searchTerm.toLowerCase());
                      const matchSub = filterSubject === 'all' || m.subjectId === filterSubject;
                      return matchSearch && matchSub;
                    })
                    .map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3 max-w-sm">
                          <p className="font-bold text-slate-900 line-clamp-1">{m.question}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">
                            Expl: {m.explanation}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800 capitalize">{m.subjectId}</p>
                          <p className="text-[10px] text-slate-500">{m.topic}</p>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              m.difficulty === 'Hard'
                                ? 'bg-rose-100 text-rose-800'
                                : m.difficulty === 'Medium'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {m.difficulty}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 font-bold uppercase inline-flex items-center justify-center text-xs">
                            {m.correctOptionId}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          {m.isPYQ && (
                            <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold mr-1">
                              {m.pyqExamYear || 'PYQ'}
                            </span>
                          )}
                          {m.isDaily && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Daily
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {readOnly ? (
                            <span className="text-[10px] font-mono text-slate-400">Read-Only</span>
                          ) : (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleOpenEditMcq(m)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                                title="Edit MCQ"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteMcq(m.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                title="Delete MCQ"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 3. Q&A FORUM TAB ---------------- */}
      {contentSubTab === 'qa' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-800 font-serif">Community Inquiry Threads</h4>
              <span className="text-xs text-slate-500">{safeQuestions.length} Total Questions</span>
            </div>
            <div className="divide-y divide-slate-100">
              {safeQuestions.length === 0 ? (
                <p className="p-8 text-center text-slate-400 text-xs">No questions posted yet.</p>
              ) : (
                safeQuestions.map((q) => (
                  <div key={q.id} className="p-4 hover:bg-slate-50 transition flex items-start justify-between gap-4 text-xs">
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{q.title}</span>
                        {q.isSolved && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Solved
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600 line-clamp-2">{q.body}</p>
                      <div className="flex items-center gap-3 text-[10px] text-slate-400">
                        <span>By {q.authorName}</span>
                        <span>·</span>
                        <span>{new Date(q.createdAt).toLocaleDateString()}</span>
                        <span>·</span>
                        <span className="font-semibold text-blue-600 capitalize">{q.subjectId}</span>
                      </div>
                    </div>
                    {!readOnly && (
                      <button
                        onClick={() => handleDeleteQuestion(q.id, q.title)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                        title="Delete Question"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 4. PHARMA NEWS TAB ---------------- */}
      {contentSubTab === 'news' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search pharma news headlines..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>
            {!readOnly && (
              <button
                onClick={handleOpenAddNews}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-1.5"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add News Article</span>
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-3">Headline</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Source & Author</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {safeNews
                    .filter((n) => n.title.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map((n) => (
                      <tr key={n.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3 max-w-sm">
                          <p className="font-bold text-slate-900 line-clamp-1">{n.title}</p>
                          <p className="text-[11px] text-slate-500 line-clamp-1">{n.summary}</p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-medium text-slate-800">
                          {n.category}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800 truncate">{n.source}</p>
                          <p className="text-[10px] text-slate-400 truncate">{n.author}</p>
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              n.isPublished ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {n.isPublished ? 'Published' : 'Draft'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {readOnly ? (
                            <span className="text-[10px] font-mono text-slate-400">Read-Only</span>
                          ) : (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleOpenEditNews(n)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                                title="Edit News"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteNews(n.id, n.title)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                title="Delete News"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 5. PHARMA RESEARCH TAB ---------------- */}
      {contentSubTab === 'research' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search research titles, topics..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>
            </div>
            {!readOnly && (
              <button
                onClick={handleOpenAddResearch}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-1.5"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add Research Paper</span>
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-3">Paper Title</th>
                    <th className="px-4 py-3">Topic / Domain</th>
                    <th className="px-4 py-3">Journal & DOI</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {safeResearch
                    .filter((r) => r.title.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3 max-w-sm">
                          <p className="font-bold text-slate-900 line-clamp-1">{r.title}</p>
                          <p className="text-[11px] text-slate-500 line-clamp-1">{r.abstract}</p>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">{r.category}</td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800 truncate">{r.journal}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{r.doi || 'No DOI'}</p>
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.isPublished ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {r.isPublished ? 'Published' : 'Draft'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {readOnly ? (
                            <span className="text-[10px] font-mono text-slate-400">Read-Only</span>
                          ) : (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleOpenEditResearch(r)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                                title="Edit Research"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteResearch(r.id, r.title)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                title="Delete Research"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 6. DRUG MONOGRAPHS TAB ---------------- */}
      {contentSubTab === 'drugs' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search monographs by generic name, brand, class..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-purple-500 focus:outline-none"
                />
              </div>
            </div>
            {!readOnly && (
              <button
                onClick={handleOpenAddDrug}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-1.5"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add Drug Monograph</span>
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-3">Generic Name</th>
                    <th className="px-4 py-3">Therapeutic Class</th>
                    <th className="px-4 py-3">Brand Names</th>
                    <th className="px-4 py-3 text-center">Preg. Cat</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {safeDrugs
                    .filter((d) => d.genericName.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3 font-bold text-slate-900">{d.genericName}</td>
                        <td className="px-4 py-3 font-medium text-slate-800">{d.therapeuticClass}</td>
                        <td className="px-4 py-3 text-slate-600">{(d.brandNames || []).join(', ')}</td>
                        <td className="px-4 py-3 text-center font-bold font-mono text-purple-700">
                          {d.pregnancyCategory}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {readOnly ? (
                            <span className="text-[10px] font-mono text-slate-400">Read-Only</span>
                          ) : (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleOpenEditDrug(d)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                                title="Edit Drug"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteDrug(d.id, d.genericName)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                title="Delete Drug"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 7. CATEGORIES & TAGS TAB ---------------- */}
      {contentSubTab === 'tags' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Disciplines Overview */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <h4 className="text-sm font-bold text-slate-800 font-serif">Academic Disciplines (8)</h4>
            <div className="space-y-2">
              {SUBJECT_CATEGORIES.map((cat) => (
                <div
                  key={cat.id}
                  className="p-3 rounded-xl border border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs"
                >
                  <span className="font-bold text-slate-800">{cat.name}</span>
                  <span className="font-mono text-[11px] text-slate-500 uppercase">{cat.id}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Tags Manager */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-800 font-serif">Taxonomy Tags ({tagsList.length})</h4>
            </div>

            {!readOnly && (
              <form onSubmit={handleAddTag} className="flex gap-2 text-xs">
                <input
                  type="text"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  placeholder="Enter new tag name (e.g. pharmacovigilance)..."
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl transition flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Tag</span>
                </button>
              </form>
            )}

            <div className="space-y-1.5 max-h-96 overflow-y-auto pr-1 custom-scrollbar">
              {tagsList.map((tag) => (
                <div
                  key={tag.id}
                  className="p-2.5 rounded-xl border border-slate-100 hover:bg-slate-50 transition flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-800">#{tag.name}</span>
                  </div>
                  {!readOnly && (
                    <button
                      onClick={() => handleDeleteTag(tag.id, tag.name)}
                      className="p-1 text-slate-300 hover:text-rose-600 transition"
                      title="Delete Tag"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- EDIT NOTE MODAL ---------------- */}
      {noteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col my-6">
            <div className="p-5 bg-gradient-to-r from-emerald-900 to-slate-900 text-white flex items-center justify-between shrink-0">
              <h3 className="font-bold text-base font-serif">
                {editingNote ? 'Edit Study Note' : 'Add New High-Yield Study Note'}
              </h3>
              <button onClick={() => setNoteModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNote} className="p-6 space-y-4 overflow-y-auto flex-1 custom-scrollbar text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Discipline</label>
                  <select
                    value={noteSubject}
                    onChange={(e) => setNoteSubject(e.target.value as SubjectId)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {SUBJECT_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Topic</label>
                  <input
                    type="text"
                    value={noteTopic}
                    onChange={(e) => setNoteTopic(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Course</label>
                  <select
                    value={noteCourse}
                    onChange={(e) => setNoteCourse(e.target.value as CourseType)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {COURSES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester / Year</label>
                  <select
                    value={noteSemester}
                    onChange={(e) => setNoteSemester(e.target.value as SemesterType)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {SEMESTERS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Short Description</label>
                <input
                  type="text"
                  required
                  value={noteShortDesc}
                  onChange={(e) => setNoteShortDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Content (Markdown)</label>
                <textarea
                  rows={6}
                  required
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={noteIsPublished}
                    onChange={(e) => setNoteIsPublished(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                  <span>Published to live site</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={noteIsFeatured}
                    onChange={(e) => setNoteIsFeatured(e.target.checked)}
                    className="w-4 h-4 text-amber-600 rounded"
                  />
                  <span>Feature on homepage</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setNoteModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs transition"
                >
                  Save Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- EDIT MCQ MODAL ---------------- */}
      {mcqModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col my-6">
            <div className="p-5 bg-gradient-to-r from-amber-900 to-slate-900 text-white flex items-center justify-between shrink-0">
              <h3 className="font-bold text-base font-serif">
                {editingMcq ? 'Edit MCQ Question' : 'Add New Board Practice MCQ'}
              </h3>
              <button onClick={() => setMcqModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMcq} className="p-6 space-y-4 overflow-y-auto flex-1 custom-scrollbar text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Discipline</label>
                  <select
                    value={mcqSubject}
                    onChange={(e) => setMcqSubject(e.target.value as SubjectId)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {SUBJECT_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Difficulty</label>
                  <select
                    value={mcqDifficulty}
                    onChange={(e) => setMcqDifficulty(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Question Prompt</label>
                <textarea
                  rows={2}
                  required
                  value={mcqQuestion}
                  onChange={(e) => setMcqQuestion(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              {/* Options */}
              <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="font-bold text-slate-700 block">Multiple Choice Options:</span>
                {[
                  { id: 'a', val: mcqOptA, set: setMcqOptA },
                  { id: 'b', val: mcqOptB, set: setMcqOptB },
                  { id: 'c', val: mcqOptC, set: setMcqOptC },
                  { id: 'd', val: mcqOptD, set: setMcqOptD },
                ].map((opt) => (
                  <div key={opt.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMcqCorrectOpt(opt.id as any)}
                      className={`w-6 h-6 rounded-md font-bold text-xs flex items-center justify-center uppercase transition ${
                        mcqCorrectOpt === opt.id
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                      }`}
                    >
                      {opt.id}
                    </button>
                    <input
                      type="text"
                      required
                      value={opt.val}
                      onChange={(e) => opt.set(e.target.value)}
                      placeholder={`Option ${opt.id.toUpperCase()}`}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Detailed Explanation</label>
                <textarea
                  rows={3}
                  required
                  value={mcqExplanation}
                  onChange={(e) => setMcqExplanation(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={mcqIsPYQ}
                    onChange={(e) => setMcqIsPYQ(e.target.checked)}
                    className="w-4 h-4 text-purple-600 rounded"
                  />
                  <span>Previous Year Question (PYQ)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={mcqIsDaily}
                    onChange={(e) => setMcqIsDaily(e.target.checked)}
                    className="w-4 h-4 text-amber-600 rounded"
                  />
                  <span>Daily Challenge Candidate</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setMcqModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-xs transition"
                >
                  Save MCQ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- EDIT NEWS MODAL ---------------- */}
      {newsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col my-6">
            <div className="p-5 bg-gradient-to-r from-blue-900 to-slate-900 text-white flex items-center justify-between shrink-0">
              <h3 className="font-bold text-base font-serif">
                {editingNews ? 'Edit News Article' : 'Publish Pharma News Article'}
              </h3>
              <button onClick={() => setNewsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNews} className="p-6 space-y-4 overflow-y-auto flex-1 custom-scrollbar text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Headline</label>
                <input
                  type="text"
                  required
                  value={newsHeadline}
                  onChange={(e) => setNewsHeadline(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={newsCategory}
                    onChange={(e) => setNewsCategory(e.target.value as PharmaNewsCategory)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {NEWS_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Source Name</label>
                  <input
                    type="text"
                    required
                    value={newsSource}
                    onChange={(e) => setNewsSource(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Original Source URL</label>
                <input
                  type="url"
                  required
                  value={newsSourceUrl}
                  onChange={(e) => setNewsSourceUrl(e.target.value)}
                  placeholder="https://fda.gov/news/..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Short Summary</label>
                <textarea
                  rows={2}
                  required
                  value={newsSummary}
                  onChange={(e) => setNewsSummary(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Article (Markdown)</label>
                <textarea
                  rows={6}
                  required
                  value={newsFullArticle}
                  onChange={(e) => setNewsFullArticle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={newsIsPublished}
                    onChange={(e) => setNewsIsPublished(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <span>Published Live</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={newsIsFeatured}
                    onChange={(e) => setNewsIsFeatured(e.target.checked)}
                    className="w-4 h-4 text-amber-600 rounded"
                  />
                  <span>Feature as Homepage Headline</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setNewsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-xs transition"
                >
                  Save News
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- EDIT RESEARCH MODAL ---------------- */}
      {researchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col my-6">
            <div className="p-5 bg-gradient-to-r from-teal-900 to-slate-900 text-white flex items-center justify-between shrink-0">
              <h3 className="font-bold text-base font-serif">
                {editingResearch ? 'Edit Research Paper' : 'Publish Research Paper'}
              </h3>
              <button onClick={() => setResearchModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveResearch} className="p-6 space-y-4 overflow-y-auto flex-1 custom-scrollbar text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Paper Title *</label>
                <input
                  type="text"
                  required
                  value={resTitle}
                  onChange={(e) => setResTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Research Discipline *</label>
                  <select
                    value={resTopic}
                    onChange={(e) => setResTopic(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:outline-none"
                  >
                    {ALL_RESEARCH_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Study Type *</label>
                  <select
                    value={resStudyType}
                    onChange={(e) => setResStudyType(e.target.value as ResearchStudyType)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:outline-none"
                  >
                    {RESEARCH_STUDY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Journal Name *</label>
                  <input
                    type="text"
                    required
                    value={resJournal}
                    onChange={(e) => setResJournal(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Publication Year</label>
                  <input
                    type="number"
                    value={resYear}
                    onChange={(e) => setResYear(parseInt(e.target.value) || 2026)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Authors (comma separated)</label>
                  <input
                    type="text"
                    value={resAuthors}
                    onChange={(e) => setResAuthors(e.target.value)}
                    placeholder="e.g. Dr. Sarah Jenkins, Prof. David Chen"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">DOI Identifier</label>
                  <input
                    type="text"
                    value={resDoi}
                    onChange={(e) => setResDoi(e.target.value)}
                    placeholder="e.g. 10.1038/s41565-026-01892-x"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-[11px]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Original Publisher / Source URL</label>
                <input
                  type="url"
                  value={resOriginalUrl}
                  onChange={(e) => setResOriginalUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Abstract *</label>
                <textarea
                  rows={3}
                  required
                  value={resAbstract}
                  onChange={(e) => setResAbstract(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl leading-relaxed"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Research Objective</label>
                <input
                  type="text"
                  value={resObjective}
                  onChange={(e) => setResObjective(e.target.value)}
                  placeholder="Primary objective and hypothesis"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Methodology & Assay Protocol</label>
                <textarea
                  rows={2}
                  value={resMethodology}
                  onChange={(e) => setResMethodology(e.target.value)}
                  placeholder="Experimental design, in vitro / in vivo parameters..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Key Findings (one bullet per line)</label>
                <textarea
                  rows={3}
                  value={resKeyFindings}
                  onChange={(e) => setResKeyFindings(e.target.value)}
                  placeholder="e.g. Achieved 94% encapsulation efficiency"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Results & Quantitative Data</label>
                  <textarea
                    rows={2}
                    value={resResults}
                    onChange={(e) => setResResults(e.target.value)}
                    placeholder="Numerical metrics, p-values..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Conclusion & Significance</label>
                  <textarea
                    rows={2}
                    value={resConclusion}
                    onChange={(e) => setResConclusion(e.target.value)}
                    placeholder="Translational clinical takeaway..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tags (comma separated)</label>
                <input
                  type="text"
                  value={resTags}
                  onChange={(e) => setResTags(e.target.value)}
                  placeholder="e.g. Nanoparticles, Drug Delivery"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex items-center gap-4 pt-2">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={resIsPublished}
                    onChange={(e) => setResIsPublished(e.target.checked)}
                    className="rounded text-teal-600"
                  />
                  <span>Published Live</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={resIsVerified}
                    onChange={(e) => setResIsVerified(e.target.checked)}
                    className="rounded text-teal-600"
                  />
                  <span>Verified Peer-Reviewed</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setResearchModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl shadow-xs transition"
                >
                  Save Research
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- EDIT DRUG MODAL ---------------- */}
      {drugModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col my-6">
            <div className="p-5 bg-gradient-to-r from-purple-900 to-slate-900 text-white flex items-center justify-between shrink-0">
              <h3 className="font-bold text-base font-serif">
                {editingDrug ? 'Edit Drug Monograph' : 'Add Clinical Drug Monograph'}
              </h3>
              <button onClick={() => setDrugModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDrug} className="p-6 space-y-4 overflow-y-auto flex-1 custom-scrollbar text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Generic Name</label>
                  <input
                    type="text"
                    required
                    value={drugGenericName}
                    onChange={(e) => setDrugGenericName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Therapeutic Class</label>
                  <input
                    type="text"
                    required
                    value={drugTherapeuticClass}
                    onChange={(e) => setDrugTherapeuticClass(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mechanism of Action</label>
                <textarea
                  rows={3}
                  required
                  value={drugMechanismOfAction}
                  onChange={(e) => setDrugMechanismOfAction(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Dosage & Administration</label>
                <input
                  type="text"
                  required
                  value={drugDosage}
                  onChange={(e) => setDrugDosage(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDrugModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl shadow-xs transition"
                >
                  Save Monograph
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
