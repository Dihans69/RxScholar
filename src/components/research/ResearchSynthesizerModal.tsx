import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Microscope,
  BookOpen,
  Send,
  AlertCircle,
  CheckCircle2,
  Atom,
  Layers,
  Activity,
  FileText,
} from 'lucide-react';
import { ResearchItem, ResearchCategory } from '../../types';
import { ResearchSyncService } from '../../services/researchSyncService';

interface ResearchSynthesizerModalProps {
  onClose: () => void;
  onSynthesized: (newStudy: ResearchItem) => void;
}

const POPULAR_SUGGESTIONS = [
  'Inhaled Dry Powder Formulation for ARDS Surfactant Delivery',
  'CRISPR Base Editing for Sickle Cell Disease BCL11A Enhancer',
  'Dual Amylin-Calcitonin Receptor Agonists for Non-Incretin Weight Loss',
  'PROTAC Degraders Targeting Undruggable KRAS G12D in Pancreatic Cancer',
  'Solid Lipid Nanoparticles Crossing Human Blood-Brain Barrier via Transferrin Transcytosis',
  'Vancomycin AUC/MIC Bayesian Dosing vs Nephrotoxicity in Sepsis',
];

const CATEGORIES: ResearchCategory[] = [
  'Pharmaceutics',
  'Pharmacology',
  'Medicinal Chemistry',
  'Clinical Pharmacy',
  'Biotechnology',
  'Nanotechnology',
  'Drug Delivery',
  'Clinical Research',
  'Pharmaceutical Analysis',
  'Pharmacovigilance',
  'AI in Pharmacy',
  'Regulatory Science',
];

export const ResearchSynthesizerModal: React.FC<ResearchSynthesizerModalProps> = ({
  onClose,
  onSynthesized,
}) => {
  const [topic, setTopic] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ResearchCategory>('Pharmacology');
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSynthesize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;

    setIsSynthesizing(true);
    setError(null);

    try {
      const study = await ResearchSyncService.synthesizeBreakthrough(
        topic.trim(),
        selectedCategory
      );

      if (study) {
        onSynthesized(study);
        onClose();
      } else {
        setError('Failed to synthesize study monograph. Please try a more specific topic.');
      }
    } catch (err: any) {
      setError(err?.message || 'Synthesis encountered an unexpected error.');
    } finally {
      setIsSynthesizing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/70 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Synthesize Peer-Reviewed Study Monograph
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Generate full structured scientific research with rigorous clinical & formulation parameters
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSynthesize} className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Research Topic */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Research Title or Therapeutic Mechanism
            </label>
            <textarea
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., In vivo CRISPR base editing targeting PCSK9 in familial hypercholesterolemia..."
              rows={3}
              required
              className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-purple-500 dark:text-white placeholder-slate-400 resize-none"
            />
          </div>

          {/* Category Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Primary Academic Category
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as ResearchCategory)}
              className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-purple-500 dark:text-white"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Quick Suggestions */}
          <div className="space-y-1.5 pt-1">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Popular High-Yield Breakthrough Topics
            </span>
            <div className="flex flex-wrap gap-1.5">
              {POPULAR_SUGGESTIONS.map((sug) => (
                <button
                  type="button"
                  key={sug}
                  onClick={() => setTopic(sug)}
                  className="px-2.5 py-1 text-[11px] bg-slate-100 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/60 hover:text-purple-600 dark:hover:text-purple-300 rounded-lg text-slate-600 dark:text-slate-300 transition text-left"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-600 dark:text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Modal Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSynthesizing}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSynthesizing || !topic.trim()}
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 active:bg-purple-800 disabled:opacity-50 rounded-xl shadow-xs transition"
            >
              {isSynthesizing ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Synthesizing Monograph...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Synthesize & Add to Hub</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
