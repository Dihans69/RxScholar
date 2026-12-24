import React, { useState } from 'react';
import {
  Search,
  Filter,
  SlidersHorizontal,
  X,
  Calendar,
  Layers,
  BookOpen,
  FileText,
  Sparkles,
  ArrowUpDown,
  RotateCcw,
} from 'lucide-react';
import { ResearchCategory, ResearchStudyType } from '../../types';
import { ALL_RESEARCH_CATEGORIES, RESEARCH_STUDY_TYPES, PUBLICATION_YEARS } from '../../data/researchCategories';

export interface ResearchFilterState {
  searchQuery: string;
  searchField: 'all' | 'title' | 'keyword' | 'author' | 'journal' | 'doi' | 'subject' | 'topic' | 'year';
  category: string; // 'all' or specific ResearchCategory
  studyType: string; // 'all' or ResearchStudyType
  publicationYear: string; // 'all' or specific year string
  journal: string; // 'all' or specific journal string
  sortBy: 'recent' | 'views' | 'citations' | 'title';
  onlyVerified: boolean;
  onlyAiSummarized: boolean;
}

interface ResearchSearchFilterBarProps {
  filters: ResearchFilterState;
  onFilterChange: (filters: ResearchFilterState) => void;
  availableJournals: string[];
  totalResults: number;
}

export const ResearchSearchFilterBar: React.FC<ResearchSearchFilterBarProps> = ({
  filters,
  onFilterChange,
  availableJournals,
  totalResults,
}) => {
  const [showAdvancedDrawer, setShowAdvancedDrawer] = useState(false);

  const handleSearchTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFilterChange({ ...filters, searchQuery: e.target.value });
  };

  const handleSearchFieldChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onFilterChange({ ...filters, searchField: e.target.value as any });
  };

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onFilterChange({ ...filters, sortBy: e.target.value as any });
  };

  const handleResetFilters = () => {
    onFilterChange({
      searchQuery: '',
      searchField: 'all',
      category: 'all',
      studyType: 'all',
      publicationYear: 'all',
      journal: 'all',
      sortBy: 'recent',
      onlyVerified: false,
      onlyAiSummarized: false,
    });
  };

  const hasActiveFilters =
    filters.searchQuery.trim() !== '' ||
    filters.searchField !== 'all' ||
    filters.category !== 'all' ||
    filters.studyType !== 'all' ||
    filters.publicationYear !== 'all' ||
    filters.journal !== 'all' ||
    filters.onlyVerified ||
    filters.onlyAiSummarized ||
    filters.sortBy !== 'recent';

  return (
    <div className="space-y-3 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
      {/* Top Main Search Line */}
      <div className="flex flex-col md:flex-row gap-3">
        {/* Search Field Dropdown */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            id="research-search-field-select"
            value={filters.searchField}
            onChange={handleSearchFieldChange}
            className="px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 focus:outline-none shrink-0"
          >
            <option value="all">Search All Fields</option>
            <option value="title">By Title</option>
            <option value="keyword">By Keyword / Tag</option>
            <option value="author">By Author</option>
            <option value="journal">By Journal</option>
            <option value="doi">By DOI</option>
            <option value="subject">By Subject</option>
            <option value="topic">By Topic</option>
            <option value="year">By Year</option>
          </select>
        </div>

        {/* Input Box */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="research-search-input"
            type="text"
            value={filters.searchQuery}
            onChange={handleSearchTextChange}
            placeholder={
              filters.searchField === 'doi'
                ? 'Enter DOI (e.g. 10.1038/s41565-026-01892-x)...'
                : filters.searchField === 'author'
                ? 'Search author name or affiliation...'
                : filters.searchField === 'journal'
                ? 'Search journal (Nature, Lancet, ACS...)...'
                : filters.searchField === 'keyword'
                ? 'Search keywords (LNPs, Kinases, HPLC, GLP-1...)...'
                : 'Search title, keyword, author, journal, DOI, or subject...'
            }
            className="w-full pl-9 pr-9 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-purple-500 focus:outline-none"
          />
          {filters.searchQuery && (
            <button
              onClick={() => onFilterChange({ ...filters, searchQuery: '' })}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Sort Dropdown */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-300">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              id="research-sort-select"
              value={filters.sortBy}
              onChange={handleSortChange}
              className="bg-transparent border-none focus:outline-none text-xs font-semibold cursor-pointer"
            >
              <option value="recent">Most Recent</option>
              <option value="views">Most Viewed</option>
              <option value="citations">Most Cited</option>
              <option value="title">Title (A-Z)</option>
            </select>
          </div>

          {/* Toggle Filter Drawer */}
          <button
            id="toggle-filter-drawer-btn"
            onClick={() => setShowAdvancedDrawer(!showAdvancedDrawer)}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition shrink-0 ${
              showAdvancedDrawer || hasActiveFilters
                ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {hasActiveFilters && (
              <span className="w-2 h-2 rounded-full bg-purple-600 dark:bg-purple-400" />
            )}
          </button>
        </div>
      </div>

      {/* Advanced Filter Drawer */}
      {showAdvancedDrawer && (
        <div
          id="research-advanced-filters"
          className="pt-4 mt-3 border-t border-slate-100 dark:border-slate-800 space-y-4 animate-fade-in"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Subject / Category Filter */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-purple-600" />
                <span>Discipline / Subject</span>
              </label>
              <select
                value={filters.category}
                onChange={(e) => onFilterChange({ ...filters, category: e.target.value })}
                className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
              >
                <option value="all">All 16 Disciplines</option>
                {ALL_RESEARCH_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Research Type Filter */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-indigo-600" />
                <span>Study Type</span>
              </label>
              <select
                value={filters.studyType}
                onChange={(e) => onFilterChange({ ...filters, studyType: e.target.value })}
                className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
              >
                <option value="all">All Study Types</option>
                {RESEARCH_STUDY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            {/* Publication Year Filter */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                <span>Publication Year</span>
              </label>
              <select
                value={filters.publicationYear}
                onChange={(e) => onFilterChange({ ...filters, publicationYear: e.target.value })}
                className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
              >
                <option value="all">All Publication Years</option>
                {PUBLICATION_YEARS.map((y) => (
                  <option key={y} value={y.toString()}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Journal Filter */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5 text-teal-600" />
                <span>Journal</span>
              </label>
              <select
                value={filters.journal}
                onChange={(e) => onFilterChange({ ...filters, journal: e.target.value })}
                className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
              >
                <option value="all">All Indexed Journals</option>
                {availableJournals.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Checkboxes & Reset */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={filters.onlyVerified}
                  onChange={(e) => onFilterChange({ ...filters, onlyVerified: e.target.checked })}
                  className="rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                />
                <span>Verified Peer-Reviewed Only</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={filters.onlyAiSummarized}
                  onChange={(e) =>
                    onFilterChange({ ...filters, onlyAiSummarized: e.target.checked })
                  }
                  className="rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                />
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-purple-600" />
                  <span>Has AI Structured Digest</span>
                </span>
              </label>
            </div>

            {hasActiveFilters && (
              <button
                id="reset-filters-btn"
                onClick={handleResetFilters}
                className="flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset All Filters</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Active Filter Badges Bar */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
          <span className="text-[11px] text-slate-400 font-medium">Active:</span>

          {filters.searchQuery && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-[11px]">
              <span>Search ({filters.searchField}): "{filters.searchQuery}"</span>
              <button
                onClick={() => onFilterChange({ ...filters, searchQuery: '' })}
                className="hover:text-purple-900"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {filters.category !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px]">
              <span>Category: {filters.category}</span>
              <button
                onClick={() => onFilterChange({ ...filters, category: 'all' })}
                className="hover:text-slate-900"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {filters.studyType !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px]">
              <span>Type: {filters.studyType}</span>
              <button
                onClick={() => onFilterChange({ ...filters, studyType: 'all' })}
                className="hover:text-slate-900"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {filters.publicationYear !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px]">
              <span>Year: {filters.publicationYear}</span>
              <button
                onClick={() => onFilterChange({ ...filters, publicationYear: 'all' })}
                className="hover:text-slate-900"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {filters.journal !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px]">
              <span>Journal: {filters.journal}</span>
              <button
                onClick={() => onFilterChange({ ...filters, journal: 'all' })}
                className="hover:text-slate-900"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-auto font-medium">
            Found <strong>{totalResults}</strong> matching results
          </span>
        </div>
      )}
    </div>
  );
};
