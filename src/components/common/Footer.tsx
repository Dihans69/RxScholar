import React from 'react';
import { BookOpen, Shield, Heart, ExternalLink } from 'lucide-react';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import { useMasterConfig } from '../../context/MasterConfigContext';

interface FooterProps {
  setCurrentTab?: (tab: string) => void;
  onNavigate?: (tab: string) => void;
  onSelectSubject?: (subjectId: string) => void;
}

export const Footer: React.FC<FooterProps> = ({
  setCurrentTab,
  onNavigate,
  onSelectSubject,
}) => {
  const { config: masterConfig } = useMasterConfig();
  const footerCustomPages = masterConfig.pages.filter((p) => p.status === 'published' && p.showInFooter);
  const navigateTo = (tab: string) => {
    const handler = setCurrentTab || onNavigate;
    if (handler) {
      handler(tab);
    }
  };

  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-16">
      {/* Disclaimer Banner */}
      <div className="bg-slate-950 border-b border-slate-800/80 py-4 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>Medical & Educational Disclaimer:</strong>{' '}
              {masterConfig.appIdentity.disclaimerText ||
                'RxScholar content is strictly curated for pharmacy students, educators, and healthcare professionals for educational purposes only. Not intended as direct medical advice.'}
            </span>
          </div>
          <button
            onClick={() => navigateTo('disclaimer')}
            className="text-emerald-400 hover:text-emerald-300 font-semibold underline whitespace-nowrap"
          >
            Read Full Disclaimer
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Col 1: Brand & Mission */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white font-serif font-black text-lg">
                {masterConfig.branding.logoText || 'Rx'}
              </div>
              <span className="text-xl font-bold font-serif text-white tracking-tight">
                {masterConfig.appIdentity.appDisplayName || 'RxScholar'}
                <span className="text-emerald-500">.</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              {masterConfig.appIdentity.description ||
                'The premier peer-reviewed open platform for pharmacy students, residents, and clinical pharmacists.'}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                PWA / Android Ready
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                Firebase Synchronized
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                Peer-Reviewed
              </span>
            </div>
          </div>

          {/* Col 2: Core Platform Modules */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
              Knowledge Hub
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  onClick={() => navigateTo('notes')}
                  className="hover:text-emerald-400 transition"
                >
                  Pharmacy Notes
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('mcqs')}
                  className="hover:text-emerald-400 transition"
                >
                  MCQ Practice & Tests
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('qa')}
                  className="hover:text-emerald-400 transition"
                >
                  Q&A Discussion Forum
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('drugs')}
                  className="hover:text-emerald-400 transition"
                >
                  Clinical Drug Index
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('news')}
                  className="hover:text-emerald-400 transition"
                >
                  Pharma News & Regulatory
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('research')}
                  className="hover:text-emerald-400 transition"
                >
                  Research Highlights
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Pharmacy Subjects */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
              Core Disciplines
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-400">
              {SUBJECT_CATEGORIES.slice(0, 7).map((sub) => (
                <li key={sub.id}>
                  <button
                    onClick={() => {
                      if (onSelectSubject) onSelectSubject(sub.id);
                      navigateTo('notes');
                    }}
                    className="hover:text-emerald-400 transition truncate block text-left"
                  >
                    {sub.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 4: Legal & Institutional */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
              Institutional & Legal
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  onClick={() => navigateTo('about')}
                  className="hover:text-emerald-400 transition"
                >
                  About RxScholar
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('disclaimer')}
                  className="hover:text-emerald-400 transition"
                >
                  Medical Disclaimer
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('privacy')}
                  className="hover:text-emerald-400 transition"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('terms')}
                  className="hover:text-emerald-400 transition"
                >
                  Terms of Service
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('explore')}
                  className="hover:text-emerald-400 transition"
                >
                  Curriculum Directory
                </button>
              </li>
              {footerCustomPages.map((pg) => (
                <li key={pg.id}>
                  <button
                    onClick={() => navigateTo(`custom-page:${pg.slug}`)}
                    className="hover:text-emerald-400 transition text-left"
                  >
                    {pg.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* 14 Subject Pills Grid in Footer */}
        <div className="mt-10 pt-8 border-t border-slate-800">
          <p className="text-[11px] font-semibold text-slate-400 mb-3 uppercase tracking-wider">
            All 14 Pharmacy Disciplines:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SUBJECT_CATEGORIES.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  if (onSelectSubject) onSelectSubject(s.id);
                  navigateTo('explore');
                }}
                className="text-[11px] px-2.5 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-emerald-300 border border-slate-700/60 transition"
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>

        {/* Copyright */}
        <div className="mt-8 pt-6 border-t border-slate-800/60 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>{masterConfig.appIdentity.copyrightText || '© 2026 RxScholar Education Network. All rights reserved.'}</p>
          <p className="flex items-center gap-1">
            Built with rigorous pharmaceutical precision for pharmacy scholars worldwide.
          </p>
        </div>
      </div>
    </footer>
  );
};
