import React, { useState } from 'react';
import {
  Info,
  ShieldCheck,
  FileText,
  AlertTriangle,
  BookOpen,
  Award,
  CheckCircle2,
  HeartPulse,
} from 'lucide-react';

interface LegalPagesProps {
  initialTab?: 'about' | 'disclaimer' | 'privacy' | 'terms';
}

export const LegalPages: React.FC<LegalPagesProps> = ({ initialTab = 'about' }) => {
  const [activeTab, setActiveTab] = useState<'about' | 'disclaimer' | 'privacy' | 'terms'>(
    initialTab
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Tab Switcher Bar */}
      <div className="flex items-center gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
        <button
          onClick={() => setActiveTab('about')}
          className={`flex-1 min-w-[120px] py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            activeTab === 'about'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Info className="w-3.5 h-3.5" />
          <span>About RxScholar</span>
        </button>

        <button
          onClick={() => setActiveTab('disclaimer')}
          className={`flex-1 min-w-[120px] py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            activeTab === 'disclaimer'
              ? 'bg-rose-800 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Medical Disclaimer</span>
        </button>

        <button
          onClick={() => setActiveTab('privacy')}
          className={`flex-1 min-w-[120px] py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            activeTab === 'privacy'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Privacy Policy</span>
        </button>

        <button
          onClick={() => setActiveTab('terms')}
          className={`flex-1 min-w-[120px] py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            activeTab === 'terms'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Terms of Service</span>
        </button>
      </div>

      {/* 1. About RxScholar */}
      {activeTab === 'about' && (
        <div className="bg-white rounded-2xl p-6 sm:p-10 border border-slate-200 shadow-xs space-y-6 animate-fade-in text-slate-800">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
              <Award className="w-3.5 h-3.5 text-emerald-700" />
              <span>Pharmaceutical Education Initiative</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-serif text-slate-900">
              About RxScholar
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              Empowering pharmacy undergraduates, postgraduate researchers, and clinical healthcare practitioners with structured pharmaceutical knowledge.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
              <h3 className="text-sm font-bold font-serif text-slate-900">Our Academic Mission</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                To democratize access to high-yield pharmacy curriculum content, standardized question banks, and clinical drug monographs across all 14 recognized pharmacy disciplines.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
              <h3 className="text-sm font-bold font-serif text-slate-900">Curriculum Compliance</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                All syllabus outlines, notes, and MCQs are benchmarked against the Pharmacy Council of India (PCI), ACPE, and global pharmacy licensure standards (GPAT, NAPLEX, PEBC).
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-bold font-serif text-slate-900">Editorial & Peer Review Standard</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Submissions undergo validation by faculty and verified pharmacists referencing standard medical literature, including Goodman & Gilman's Pharmacological Basis of Therapeutics, Remington: The Science and Practice of Pharmacy, Martin's Physical Pharmacy, and Wilson & Gisvold's Textbook of Organic Medicinal and Pharmaceutical Chemistry.
            </p>
          </div>
        </div>
      )}

      {/* 2. Medical & Clinical Disclaimer */}
      {activeTab === 'disclaimer' && (
        <div className="bg-white rounded-2xl p-6 sm:p-10 border-2 border-rose-200 shadow-xs space-y-6 animate-fade-in text-slate-800">
          <div className="flex items-center gap-3 p-4 rounded-xl bg-rose-50 text-rose-900 border border-rose-200">
            <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0" />
            <div>
              <h2 className="text-sm font-bold font-serif">Important Medical & Educational Notice</h2>
              <p className="text-xs text-rose-800">Please read this disclaimer carefully before using RxScholar.</p>
            </div>
          </div>

          <div className="space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
            <h3 className="text-base font-bold font-serif text-slate-900">1. For Educational Purposes Only</h3>
            <p>
              RxScholar is designed exclusively as an academic educational platform for pharmacy students, researchers, and healthcare candidates. The content—including drug monographs, mechanisms of action, dosages, and pharmacokinetics—is intended strictly for didactic reference, exam preparation, and curriculum study.
            </p>

            <h3 className="text-base font-bold font-serif text-slate-900">2. No Patient Treatment Advice</h3>
            <p>
              Content provided on this application does not constitute professional medical advice, diagnosis, or clinical prescribing recommendations. Patients or caregivers must always seek the advice of a qualified physician, licensed clinical pharmacist, or healthcare provider with any questions regarding personal medical conditions or drug regimens.
            </p>

            <h3 className="text-base font-bold font-serif text-slate-900">3. Verification of Clinical Data</h3>
            <p>
              While RxScholar strives to maintain updated information regarding FDA approvals and drug monographs, pharmacology is an evolving science. Practitioners must verify drug dosages, contraindications, and black box warnings with manufacturer package inserts and authoritative clinical databases before administering medication.
            </p>
          </div>
        </div>
      )}

      {/* 3. Privacy Policy */}
      {activeTab === 'privacy' && (
        <div className="bg-white rounded-2xl p-6 sm:p-10 border border-slate-200 shadow-xs space-y-5 animate-fade-in text-slate-800 text-xs sm:text-sm leading-relaxed">
          <h1 className="text-2xl font-bold font-serif text-slate-900">Privacy Policy</h1>
          <p className="text-xs text-slate-400">Last updated: August 2026</p>

          <h3 className="text-sm font-bold font-serif text-slate-900">1. Information We Collect</h3>
          <p>
            RxScholar stores your user profile information (name, role, institution, learning target), study bookmarks, and MCQ performance metrics to provide personalized academic insights.
          </p>

          <h3 className="text-sm font-bold font-serif text-slate-900">2. Data Security & Storage</h3>
          <p>
            User data is securely synced with Firebase Cloud Firestore. We employ end-to-end HTTPS encryption and industry-standard access rules. We do not sell or monetize personal academic information.
          </p>
        </div>
      )}

      {/* 4. Terms of Service */}
      {activeTab === 'terms' && (
        <div className="bg-white rounded-2xl p-6 sm:p-10 border border-slate-200 shadow-xs space-y-5 animate-fade-in text-slate-800 text-xs sm:text-sm leading-relaxed">
          <h1 className="text-2xl font-bold font-serif text-slate-900">Terms of Service</h1>
          <p className="text-xs text-slate-400">Last updated: August 2026</p>

          <h3 className="text-sm font-bold font-serif text-slate-900">1. User Guidelines & Contributions</h3>
          <p>
            When contributing study notes, MCQ explanations, or forum answers, users must provide accurate, ethical citations and respect copyright laws. Any plagiarized or harmful medical misinformation will be removed by moderators.
          </p>

          <h3 className="text-sm font-bold font-serif text-slate-900">2. Platform Availability</h3>
          <p>
            RxScholar is provided "as is" for academic empowerment. We work to ensure 99.9% uptime, reliable offline persistence, and seamless mobile responsiveness across web and Android devices.
          </p>
        </div>
      )}
    </div>
  );
};
