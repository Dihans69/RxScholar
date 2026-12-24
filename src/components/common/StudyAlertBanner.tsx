import React from 'react';
import { Bell, Clock, X, ArrowRight, BookOpen, Pill, Layers } from 'lucide-react';
import { useNotifications } from '../../context/NotificationContext';

interface StudyAlertBannerProps {
  onNavigateTab: (tabId: string) => void;
}

export const StudyAlertBanner: React.FC<StudyAlertBannerProps> = ({ onNavigateTab }) => {
  const { activeStudyAlert, dismissActiveAlert } = useNotifications();

  if (!activeStudyAlert) return null;

  const handleAction = () => {
    if (activeStudyAlert.targetType === 'drug') {
      onNavigateTab('drugs');
    } else if (activeStudyAlert.targetType === 'flashcard') {
      onNavigateTab('flashcards');
    } else {
      onNavigateTab('notes');
    }
    dismissActiveAlert();
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-md w-full animate-bounce-in shadow-2xl">
      <div className="bg-slate-900 dark:bg-slate-800 text-white rounded-2xl p-4 sm:p-5 border-2 border-emerald-500 shadow-emerald-900/30 flex items-start gap-4">
        <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
          <Clock className="w-5 h-5 animate-pulse" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/30 text-emerald-300">
              Study Interval Alert
            </span>
            <span className="text-xs text-slate-400">Scheduled Recall</span>
          </div>

          <h4 className="text-sm font-bold text-white mt-1 font-serif">
            {activeStudyAlert.title}
          </h4>

          <p className="text-xs text-slate-300 mt-0.5 line-clamp-2 leading-relaxed">
            {activeStudyAlert.description || 'Time for your scheduled pharmacy active recall interval session.'}
          </p>

          <div className="flex items-center gap-2 mt-3">
            <button
              onClick={handleAction}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
            >
              <span>Start Review</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={dismissActiveAlert}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
            >
              Dismiss
            </button>
          </div>
        </div>

        <button
          onClick={dismissActiveAlert}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
