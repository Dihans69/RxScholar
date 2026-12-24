import React, { useState, useMemo } from 'react';
import {
  Briefcase,
  Search,
  Filter,
  MapPin,
  Calendar,
  Building2,
  Bookmark,
  ExternalLink,
  GraduationCap,
  Award,
  ChevronRight,
  ShieldCheck,
  DollarSign,
  BookOpen,
  Sparkles,
  Users,
  CheckCircle2,
  HelpCircle,
  TrendingUp,
} from 'lucide-react';
import {
  CareerOpportunity,
  CareerOpportunityCategory,
  CareerRoleTrack,
  CareerGuideTrack,
  UserProfile,
} from '../../types';
import {
  CAREER_OPPORTUNITIES_DATABASE,
  CAREER_GUIDE_TRACKS,
} from '../../data/careerCenterData';

interface PharmaCareerCenterViewProps {
  currentUser?: UserProfile | null;
}

export const PharmaCareerCenterView: React.FC<PharmaCareerCenterViewProps> = ({
  currentUser,
}) => {
  const [activeTab, setActiveTab] = useState<'opportunities' | 'guides' | 'bookmarked'>('opportunities');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedRoleType, setSelectedRoleType] = useState<string>('All');
  const [selectedExperience, setSelectedExperience] = useState<string>('All');
  const [activeGuideTrack, setActiveGuideTrack] = useState<CareerGuideTrack>(CAREER_GUIDE_TRACKS[0]);

  // Bookmarks State in localStorage
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('rxscholar_bookmarked_careers');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const toggleBookmark = (id: string) => {
    const updated = bookmarkedIds.includes(id)
      ? bookmarkedIds.filter((b) => b !== id)
      : [...bookmarkedIds, id];
    setBookmarkedIds(updated);
    try {
      localStorage.setItem('rxscholar_bookmarked_careers', JSON.stringify(updated));
    } catch {}
  };

  const categories: Array<CareerOpportunityCategory | 'All'> = [
    'All',
    'Job',
    'Internship',
    'Research Opportunity',
    'Fellowship',
    'M.Pharm Opportunity',
    'PhD Opportunity',
    'Government Vacancy',
    'Industry Career',
    'Academic Career',
  ];

  const roleTracks: Array<CareerRoleTrack | 'All'> = [
    'All',
    'Production',
    'QA',
    'QC',
    'R&D',
    'Regulatory Affairs',
    'Pharmacovigilance',
    'Clinical Research',
    'Hospital Pharmacy',
    'Community Pharmacy',
    'Academia',
  ];

  // Filtered Opportunities
  const filteredOpportunities = useMemo(() => {
    return CAREER_OPPORTUNITIES_DATABASE.filter((opp) => {
      const matchesCat = selectedCategory === 'All' || opp.category === selectedCategory;
      const matchesRole = selectedRoleType === 'All' || opp.roleType === selectedRoleType;
      const matchesExp = selectedExperience === 'All' || opp.experienceLevel === selectedExperience;
      const matchesSearch =
        searchQuery === '' ||
        opp.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        opp.organization.toLowerCase().includes(searchQuery.toLowerCase()) ||
        opp.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        opp.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesRole && matchesExp && matchesSearch;
    });
  }, [searchQuery, selectedCategory, selectedRoleType, selectedExperience]);

  const bookmarkedOpportunities = useMemo(() => {
    return CAREER_OPPORTUNITIES_DATABASE.filter((opp) => bookmarkedIds.includes(opp.id));
  }, [bookmarkedIds]);

  return (
    <div id="pharma-career-center-container" className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Hero Header */}
      <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden border border-blue-900/40">
        <div className="absolute right-0 top-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold uppercase tracking-wider border border-blue-500/30">
            <Briefcase className="w-3.5 h-3.5" />
            Verified Opportunities & Career Guides
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Pharmaceutical Career & Fellowship Center
          </h1>
          <p className="text-sm sm:text-base text-blue-100/80 max-w-2xl">
            Explore verified industrial vacancies, CSIR/ICMR fellowships, clinical pharmacy residencies, and government inspector openings with authoritative career pathway blueprints.
          </p>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="flex items-center gap-2 sm:gap-4 border-b border-slate-200 dark:border-slate-800 pb-3 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('opportunities')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'opportunities'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          Opportunities Explorer ({CAREER_OPPORTUNITIES_DATABASE.length})
        </button>
        <button
          onClick={() => setActiveTab('guides')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'guides'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Role Career Guides (10 Tracks)
        </button>
        <button
          onClick={() => setActiveTab('bookmarked')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'bookmarked'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Bookmark className="w-4 h-4" />
          Saved Jobs ({bookmarkedIds.length})
        </button>
      </div>

      {/* 1. OPPORTUNITIES EXPLORER */}
      {activeTab === 'opportunities' && (
        <div className="space-y-6">
          {/* Filters Bar */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row items-center gap-4">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by position, company (Novartis, IQVIA, CDRI), location, or keyword..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-2 w-full md:w-auto">
                <select
                  value={selectedRoleType}
                  onChange={(e) => setSelectedRoleType(e.target.value)}
                  className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  {roleTracks.map((role) => (
                    <option key={role} value={role}>
                      {role === 'All' ? 'All Roles' : role}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                    selectedCategory === cat
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Opportunities Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredOpportunities.map((opp) => {
              const isSaved = bookmarkedIds.includes(opp.id);
              return (
                <div
                  key={opp.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between shadow-sm hover:shadow-md transition-all hover:border-blue-500/50"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300">
                            {opp.category}
                          </span>
                          <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {opp.roleType}
                          </span>
                          {opp.verified && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                              <ShieldCheck className="w-3.5 h-3.5" /> Verified
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-lg text-slate-900 dark:text-white mt-2">
                          {opp.title}
                        </h3>
                        <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-blue-600" />
                          {opp.organization}
                        </div>
                      </div>

                      <button
                        onClick={() => toggleBookmark(opp.id)}
                        className={`p-2 rounded-xl border transition-all ${
                          isSaved
                            ? 'bg-blue-50 dark:bg-blue-950 border-blue-300 text-blue-600'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                      {opp.description}
                    </p>

                    {/* Eligibility & Salary */}
                    <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-2">
                      <div className="flex items-start gap-1.5 text-slate-700 dark:text-slate-300">
                        <GraduationCap className="w-3.5 h-3.5 text-blue-600 flex-shrink-0 mt-0.5" />
                        <div>
                          <strong>Eligibility:</strong> {opp.eligibility.join(' | ')}
                        </div>
                      </div>
                      {opp.stipendOrSalary && (
                        <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <DollarSign className="w-3.5 h-3.5 flex-shrink-0" />
                          <span>Compensation: {opp.stipendOrSalary}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div className="space-y-0.5 text-[11px] text-slate-500">
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {opp.location}
                      </div>
                      <div className="flex items-center gap-1 text-rose-600 font-medium">
                        <Calendar className="w-3 h-3" />
                        Deadline: {opp.applicationDeadline}
                      </div>
                    </div>

                    <a
                      href={opp.officialLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-all shadow-sm flex items-center gap-1.5"
                    >
                      Official Apply <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. CAREER GUIDES (10 TRACKS) */}
      {activeTab === 'guides' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Left Column: Track Selector */}
          <div className="lg:col-span-1 space-y-2">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              Career Role Tracks
            </h4>
            {CAREER_GUIDE_TRACKS.map((track) => (
              <button
                key={track.id}
                onClick={() => setActiveGuideTrack(track)}
                className={`w-full p-3.5 rounded-xl text-left text-xs font-bold transition-all flex items-center justify-between border ${
                  activeGuideTrack.id === track.id
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50'
                }`}
              >
                <span>{track.track}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>

          {/* Right Column: Track Deep Dive Dossier */}
          <div className="lg:col-span-3 space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
              <div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300">
                  {activeGuideTrack.track} Pathway Blueprint
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-2">
                  {activeGuideTrack.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  {activeGuideTrack.description}
                </p>
              </div>

              {/* Day in the Life */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <h4 className="font-bold text-xs text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-blue-600" />
                  Typical Day-to-Day Responsibilities
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {activeGuideTrack.typicalDay.map((d, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0 mt-0.5" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Core Skills & Certifications */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    Essential Core Skills
                  </h4>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {activeGuideTrack.coreSkills.map((s, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                    <Award className="w-3.5 h-3.5 text-emerald-600" />
                    Industry Standard Certifications
                  </h4>
                  <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300 pt-1">
                    {activeGuideTrack.certifications.map((c, i) => (
                      <div key={i} className="font-semibold text-slate-800 dark:text-slate-200">
                        • {c}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Career Ladder & Compensation */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
                  Career Progression Ladder & Industry Compensation
                </h4>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  {activeGuideTrack.careerLadder.map((level, i) => (
                    <React.Fragment key={i}>
                      <span className="px-3 py-1 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        {level}
                      </span>
                      {i < activeGuideTrack.careerLadder.length - 1 && (
                        <ChevronRight className="w-3 h-3 text-slate-400" />
                      )}
                    </React.Fragment>
                  ))}
                </div>
                <div className="text-xs text-emerald-600 dark:text-emerald-400 font-bold pt-2">
                  Salary Benchmark: {activeGuideTrack.averageSalaryRange}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. BOOKMARKED OPPORTUNITIES */}
      {activeTab === 'bookmarked' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-blue-600" />
            Bookmarked Opportunities ({bookmarkedOpportunities.length})
          </h3>

          {bookmarkedOpportunities.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bookmarkedOpportunities.map((opp) => (
                <div key={opp.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex flex-col justify-between">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">{opp.title}</h4>
                    <div className="text-xs text-slate-500">{opp.organization} • {opp.location}</div>
                  </div>
                  <div className="mt-3 flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                    <span className="text-[11px] text-rose-500 font-semibold">Deadline: {opp.applicationDeadline}</span>
                    <a href={opp.officialLink} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 font-bold hover:underline flex items-center gap-1">
                      Apply <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-400">
              No saved opportunities yet. Click the bookmark icon on any job card to save it.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
