import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  Search,
  Filter,
  Volume2,
  ExternalLink,
  Plus,
  X,
  Bookmark,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  Tag,
  Layers,
} from 'lucide-react';
import {
  GlossaryTerm,
  UserProfile,
} from '../../types';
import { PHARMA_GLOSSARY_DATABASE } from '../../data/pharmaGlossaryData';

interface PharmaGlossaryViewProps {
  currentUser?: UserProfile | null;
  onNavigateToTab?: (tab: string, targetId?: string) => void;
}

export const PharmaGlossaryView: React.FC<PharmaGlossaryViewProps> = ({
  currentUser,
  onNavigateToTab,
}) => {
  const [terms, setTerms] = useState<GlossaryTerm[]>(() => {
    try {
      const saved = localStorage.getItem('rxscholar_custom_glossary');
      if (saved) {
        return [...PHARMA_GLOSSARY_DATABASE, ...JSON.parse(saved)];
      }
    } catch {}
    return PHARMA_GLOSSARY_DATABASE;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedLetter, setSelectedLetter] = useState<string>('All');
  const [selectedTerm, setSelectedTerm] = useState<GlossaryTerm | null>(null);

  // Admin Modal
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [newTerm, setNewTerm] = useState('');
  const [newPhonetic, setNewPhonetic] = useState('');
  const [newCategory, setNewCategory] = useState<any>('pharmacology');
  const [newDef, setNewDef] = useState('');
  const [newDeepExp, setNewDeepExp] = useState('');
  const [newExample, setNewExample] = useState('');
  const [newRefs, setNewRefs] = useState('USP-NF, Goodman & Gilman');

  const alphabet = ['All', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];

  const categories = [
    { id: 'All', label: 'All Disciplines' },
    { id: 'pharmacology', label: 'Pharmacology' },
    { id: 'pharmaceutics', label: 'Pharmaceutics' },
    { id: 'pharmaceutical-chemistry', label: 'Medicinal Chemistry' },
    { id: 'pharmacognosy', label: 'Pharmacognosy' },
    { id: 'clinical-pharmacy', label: 'Clinical Pharmacy' },
    { id: 'pharmacovigilance', label: 'Pharmacovigilance' },
    { id: 'industrial-pharmacy', label: 'Industrial Pharmacy' },
    { id: 'regulatory-affairs', label: 'Regulatory Affairs' },
    { id: 'biotechnology', label: 'Biotechnology' },
  ];

  const filteredTerms = useMemo(() => {
    return terms.filter((t) => {
      const matchesCat = selectedCategory === 'All' || t.subjectCategory === selectedCategory;
      const matchesLetter =
        selectedLetter === 'All' || t.term.toUpperCase().startsWith(selectedLetter);
      const matchesSearch =
        searchQuery === '' ||
        t.term.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.simpleDefinition.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.detailedExplanation.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.references && t.references.some((r) => r.toLowerCase().includes(searchQuery.toLowerCase())));
      return matchesCat && matchesLetter && matchesSearch;
    });
  }, [terms, selectedCategory, selectedLetter, searchQuery]);

  // Pronounce audio using browser SpeechSynthesis
  const handlePronounce = (word: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.rate = 0.85;
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <div id="pharma-glossary-dictionary-container" className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-950 via-slate-900 to-amber-950 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden border border-amber-900/40">
        <div className="absolute right-0 top-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-semibold uppercase tracking-wider border border-amber-500/30">
              <BookOpen className="w-3.5 h-3.5" />
              Compendial Pharmaceutical Lexicon
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Pharmaceutical Science & Clinical Glossary
            </h1>
            <p className="text-sm sm:text-base text-amber-100/80 max-w-2xl">
              Authoritative terminology spanning Pharmacokinetics, Formulation Science, cGMP Validation, Pharmacovigilance, and Medicinal Chemistry with phonetic guides and mechanistic explanations.
            </p>
          </div>

          {currentUser?.role === 'admin' && (
            <button
              onClick={() => setAdminModalOpen(true)}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-amber-600 hover:bg-amber-500 text-white transition-all shadow-md flex items-center gap-2 whitespace-nowrap self-start sm:self-center"
            >
              <Plus className="w-4 h-4" />
              Add Term
            </button>
          )}
        </div>
      </div>

      {/* Search & Alphabet Filter */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-center gap-4">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search terminology, mechanism, definitions, or references..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-700 dark:text-slate-200"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Alphabet Bar */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-2 border-t border-slate-100 dark:border-slate-800">
          {alphabet.map((letter) => (
            <button
              key={letter}
              onClick={() => setSelectedLetter(letter)}
              className={`w-7 h-7 rounded-lg text-xs font-bold transition-all flex items-center justify-center flex-shrink-0 ${
                selectedLetter === letter
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {letter}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Glossary Cards & Detailed Drawer */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredTerms.map((term) => (
          <div
            key={term.id}
            onClick={() => setSelectedTerm(term)}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between shadow-xs hover:shadow-md transition-all hover:border-amber-500/50 cursor-pointer group"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/50">
                    {term.subjectCategory}
                  </span>
                  <h3 className="font-bold text-lg text-slate-900 dark:text-white mt-1.5 group-hover:text-amber-600 transition-colors">
                    {term.term}
                  </h3>
                  {term.phonetic && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono mt-0.5">
                      <span>{term.phonetic}</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePronounce(term.term.split('(')[0]);
                        }}
                        className="hover:text-amber-600"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {term.verified && (
                  <ShieldCheck className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                )}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                {term.simpleDefinition}
              </p>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-amber-600 dark:text-amber-400">
              <span>View In-Depth Analysis</span>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        ))}
      </div>

      {filteredTerms.length === 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-slate-200 dark:border-slate-800 space-y-3">
          <BookOpen className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="font-bold text-slate-800 dark:text-slate-200 text-sm">No glossary terms matched</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Try resetting your letter filter or searching for generalized concepts like "Bioavailability", "pKa", or "AUC".
          </p>
        </div>
      )}

      {/* Term Detail Modal */}
      {selectedTerm && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full p-6 space-y-6 max-h-[90vh] overflow-y-auto border border-slate-200 dark:border-slate-800 shadow-2xl animate-fade-in">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                  {selectedTerm.subjectCategory}
                </span>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                  {selectedTerm.term}
                </h2>
                {selectedTerm.phonetic && (
                  <div className="flex items-center gap-2 text-sm text-slate-500 font-mono mt-1">
                    <span>{selectedTerm.phonetic}</span>
                    <button
                      onClick={() => handlePronounce(selectedTerm.term.split('(')[0])}
                      className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <button
                onClick={() => setSelectedTerm(null)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 space-y-1">
                <span className="font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider text-[10px]">
                  Concise Definition
                </span>
                <p className="text-slate-800 dark:text-slate-200 text-sm leading-relaxed font-medium">
                  {selectedTerm.simpleDefinition}
                </p>
              </div>

              <div className="space-y-1">
                <span className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">
                  Deep Mechanistic & Pharmaceutical Explanation
                </span>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-xs">
                  {selectedTerm.detailedExplanation}
                </p>
              </div>

              {selectedTerm.example && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
                  <span className="font-bold text-slate-700 dark:text-slate-300 text-[11px]">
                    Clinical & Compendial Example:
                  </span>
                  <p className="text-slate-600 dark:text-slate-400 text-xs">
                    {selectedTerm.example}
                  </p>
                </div>
              )}

              {selectedTerm.references && selectedTerm.references.length > 0 && (
                <div className="pt-2">
                  <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px] block mb-1">
                    Compendial & Literature References
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedTerm.references.map((ref, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      >
                        {ref}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setSelectedTerm(null)}
                className="px-5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-bold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Add Term Modal */}
      {adminModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                Add Pharmaceutical Glossary Term
              </h3>
              <button onClick={() => setAdminModalOpen(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Term Name</label>
                  <input
                    type="text"
                    value={newTerm}
                    onChange={(e) => setNewTerm(e.target.value)}
                    placeholder="e.g. Bioavailability (F)"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Phonetic Guide</label>
                  <input
                    type="text"
                    value={newPhonetic}
                    onChange={(e) => setNewPhonetic(e.target.value)}
                    placeholder="/baɪ.oʊ.../"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1">Subject Discipline</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                >
                  {categories.filter((c) => c.id !== 'All').map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold block mb-1">Concise Definition</label>
                <textarea
                  rows={2}
                  value={newDef}
                  onChange={(e) => setNewDef(e.target.value)}
                  placeholder="Primary definition..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                />
              </div>

              <div>
                <label className="font-bold block mb-1">Deep Mechanistic Explanation</label>
                <textarea
                  rows={4}
                  value={newDeepExp}
                  onChange={(e) => setNewDeepExp(e.target.value)}
                  placeholder="Pharmacokinetic formulas, regulatory criteria, and biochemical context..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                />
              </div>

              <div>
                <label className="font-bold block mb-1">Example Application</label>
                <input
                  type="text"
                  value={newExample}
                  onChange={(e) => setNewExample(e.target.value)}
                  placeholder="e.g. Amoxicillin oral F is ~80% vs Ampicillin ~40%"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                />
              </div>

              <div>
                <label className="font-bold block mb-1">References (comma-separated)</label>
                <input
                  type="text"
                  value={newRefs}
                  onChange={(e) => setNewRefs(e.target.value)}
                  placeholder="USP <1090>, FDA BE Guidance"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setAdminModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (!newTerm || !newDef) return;
                  const newItem: GlossaryTerm = {
                    id: `term-${Date.now()}`,
                    term: newTerm,
                    phonetic: newPhonetic || undefined,
                    subjectCategory: newCategory,
                    simpleDefinition: newDef,
                    detailedExplanation: newDeepExp || newDef,
                    example: newExample || 'Compendial reference standard',
                    relatedTermIds: [],
                    references: newRefs.split(',').map((r) => r.trim()).filter(Boolean),
                    verified: true,
                  };
                  const updated = [newItem, ...terms];
                  setTerms(updated);
                  try {
                    localStorage.setItem('rxscholar_custom_glossary', JSON.stringify([newItem]));
                  } catch {}
                  setAdminModalOpen(false);
                }}
                className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-bold"
              >
                Publish Term
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
