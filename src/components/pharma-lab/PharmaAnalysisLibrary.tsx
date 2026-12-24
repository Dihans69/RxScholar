import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Search,
  Calculator,
  Microscope,
  AlertTriangle,
  Wrench,
  FileText,
} from 'lucide-react';
import type { PharmaLabLevel, PharmaLabTopic } from '../../types/pharmaLab';

interface Props {
  topics: PharmaLabTopic[];
  completedIds: string[];
  bookmarkedIds: string[];
  defaultLevel?: PharmaLabLevel;
  initialTopicId?: string | null;
  onToggleComplete: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onOpenCalculator: (calcId: string) => void;
  onOpenInstrument: (instId: string) => void;
}

export const PharmaAnalysisLibrary: React.FC<Props> = ({
  topics,
  completedIds,
  bookmarkedIds,
  defaultLevel = 'Intermediate',
  initialTopicId,
  onToggleComplete,
  onToggleBookmark,
  onOpenCalculator,
  onOpenInstrument,
}) => {
  const [groupFilter, setGroupFilter] = useState<'all' | 'Classical Analysis' | 'Instrumental Analysis'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [level, setLevel] = useState<PharmaLabLevel>(defaultLevel);
  const [selectedId, setSelectedId] = useState<string>(initialTopicId || topics[0]?.id || '');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return topics.filter((t) => {
      if (groupFilter !== 'all' && t.group !== groupFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.definition.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [topics, groupFilter, searchQuery]);

  const activeTopic = useMemo(
    () => topics.find((t) => t.id === selectedId) || filtered[0] || null,
    [topics, selectedId, filtered]
  );

  const classicalCount = topics.filter((t) => t.group === 'Classical Analysis').length;
  const instrumentalCount = topics.filter((t) => t.group === 'Instrumental Analysis').length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Navigation List */}
      <div className="lg:col-span-4 space-y-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search 24 analysis techniques..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs font-medium">
            {([
              ['all', `All (${topics.length})`],
              ['Classical Analysis', `Classical (${classicalCount})`],
              ['Instrumental Analysis', `Instrumental (${instrumentalCount})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setGroupFilter(key)}
                className={`px-2.5 py-1.5 rounded-lg border transition-colors ${
                  groupFilter === key
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-teal-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-[680px] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No analysis topics match "{searchQuery}".
            </div>
          ) : (
            filtered.map((t) => {
              const isSelected = activeTopic?.id === t.id;
              const isDone = completedIds.includes(t.id);
              const isSaved = bookmarkedIds.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full text-left px-3.5 py-3 flex items-start justify-between gap-2 transition-colors ${
                    isSelected
                      ? 'bg-teal-50 dark:bg-teal-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {t.title}
                      </span>
                      {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                      {isSaved && <Bookmark className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {t.group}
                    </p>
                  </div>
                  <ChevronRight className={`w-4 h-4 shrink-0 mt-0.5 ${isSelected ? 'text-teal-600' : 'text-slate-400'}`} />
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right 12-Part Monograph Viewer */}
      <div className="lg:col-span-8">
        {!activeTopic ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-slate-500">
            Select an analytical technique from the library.
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {/* Header */}
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-teal-600 dark:text-teal-400">
                    {activeTopic.group}
                  </p>
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {activeTopic.title}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(activeTopic.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      bookmarkedIds.includes(activeTopic.id)
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${bookmarkedIds.includes(activeTopic.id) ? 'fill-current' : ''}`} />
                    {bookmarkedIds.includes(activeTopic.id) ? 'Bookmarked' : 'Bookmark'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleComplete(activeTopic.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      completedIds.includes(activeTopic.id)
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {completedIds.includes(activeTopic.id) ? 'Completed' : 'Mark Complete'}
                  </button>
                </div>
              </div>

              {/* Learning Level Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">Level:</span>
                  {(['Basic', 'Intermediate', 'Advanced'] as PharmaLabLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setLevel(lvl)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                        level === lvl
                          ? 'bg-slate-900 dark:bg-teal-600 text-white border-slate-900 dark:border-teal-600'
                          : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeTopic.relatedCalculatorIds.slice(0, 2).map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => onOpenCalculator(cid)}
                      className="inline-flex items-center gap-1 text-xs text-teal-700 dark:text-teal-400 hover:underline font-medium"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      Calc: {cid}
                    </button>
                  ))}
                  {activeTopic.relatedInstrumentIds.slice(0, 2).map((iid) => (
                    <button
                      key={iid}
                      type="button"
                      onClick={() => onOpenInstrument(iid)}
                      className="inline-flex items-center gap-1 text-xs text-indigo-700 dark:text-indigo-400 hover:underline font-medium"
                    >
                      <Microscope className="w-3.5 h-3.5" />
                      {iid.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Level Focus Callout */}
              <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {level} Study Focus — {activeTopic.levels[level].studyFocus}
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 mb-2">
                  {activeTopic.levels[level].summary}
                </p>
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                  {activeTopic.levels[level].keyTakeaways.map((kt, idx) => (
                    <li key={idx}>{kt}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 12 Required Subsections */}
            <div className="p-5 space-y-5 text-sm">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <SectionBlock title="1. Definition" text={activeTopic.definition} />
                <SectionBlock title="2. Principle" text={activeTopic.principle} />
                <SectionBlock title="3. Instrumentation" text={activeTopic.instrumentation} />
                <SectionBlock title="4. Working Mechanism" text={activeTopic.workingMechanism} />
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" /> 5. Procedure
                </h3>
                <ol className="space-y-1.5 list-decimal pl-5 text-slate-700 dark:text-slate-300">
                  {activeTopic.procedure.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4">
                <ListBlock title="6. Applications" items={activeTopic.applications} />
                <div className="space-y-3">
                  <ListBlock title="7a. Advantages" items={activeTopic.advantages} />
                  <ListBlock title="7b. Limitations" items={activeTopic.limitations} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    8. Calculations
                  </h3>
                  <div className="space-y-1.5">
                    {activeTopic.calculations.map((eq, i) => (
                      <div
                        key={i}
                        className="font-mono text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md px-3 py-2 text-slate-800 dark:text-slate-200"
                      >
                        {eq}
                      </div>
                    ))}
                  </div>
                </div>
                <SectionBlock title="9. Interpretation" text={activeTopic.interpretation} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-2 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> 10. Common Errors
                  </h3>
                  <ul className="space-y-1 list-disc pl-4 text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
                    {activeTopic.commonErrors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400 mb-2 flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5" /> 11. Troubleshooting
                  </h3>
                  <ul className="space-y-1 list-disc pl-4 text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
                    {activeTopic.troubleshooting.map((tr, i) => (
                      <li key={i}>{tr}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" /> 12. References
                </h3>
                <ul className="space-y-0.5 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                  {activeTopic.references.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const SectionBlock: React.FC<{ title: string; text: string }> = ({ title, text }) => (
  <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
      {title}
    </h3>
    <p className="text-slate-700 dark:text-slate-300 text-xs leading-relaxed">{text}</p>
  </div>
);

const ListBlock: React.FC<{ title: string; items: string[] }> = ({ title, items }) => (
  <div>
    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
      {title}
    </h3>
    <ul className="space-y-1 list-disc pl-4 text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  </div>
);
