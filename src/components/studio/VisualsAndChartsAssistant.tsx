import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, GitBranch, Loader2, Plus, Sparkles, Table as TableIcon, Trash2 } from 'lucide-react';
import type { RxDocument, VisualItemData } from '../../types/writingStudioTypes';
import { WritingStudioClientService } from '../../services/writingStudioFirestoreService';

interface VisualsAndChartsAssistantProps {
  document: RxDocument;
  activeSectionId?: string;
  onUpdateDocument: (updated: RxDocument) => void;
}

export const VisualsAndChartsAssistant: React.FC<VisualsAndChartsAssistantProps> = ({
  document,
  activeSectionId,
  onUpdateDocument,
}) => {
  const [targetSecId, setTargetSecId] = useState(activeSectionId || document.sections[0]?.id || '');
  const [mode, setMode] = useState<'table' | 'chart' | 'diagram'>('table');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');

  // Editable Table state
  const [headers, setHeaders] = useState<string[]>(['Group / Batch', 'Measured Parameter', 'Mean ± SD']);
  const [rows, setRows] = useState<string[][]>([
    ['Control Formulation', 'Drug Release (%)', ''],
    ['Optimized Batch', 'Drug Release (%)', ''],
  ]);

  // Empirical Chart Data state
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');
  const [chartPointsText, setChartPointsText] = useState('Baseline: 0\n2h: 34\n4h: 62\n8h: 89');

  // Conceptual Diagram state
  const [mermaidSyntax, setMermaidSyntax] = useState(
    'flowchart TD\n  A[Pre-formulation Screening] --> B[Box-Behnken DoE]\n  B --> C[In Vitro Dissolution & Kinetics]\n  C --> D[Stability Assessment]'
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const targetSec = document.sections.find((s) => s.id === targetSecId) || document.sections[0];
  const allVisuals = document.sections.flatMap((s) => (s.visuals || []).map((v) => ({ secId: s.id, secTitle: s.title, v })));

  const parseChartPoints = () =>
    chartPointsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const [label, valRaw] = line.split(':');
        return { label: (label || 'Item').trim(), value: Number(valRaw) || 0 };
      });

  const handleAttachVisual = () => {
    if (!targetSec) return;
    const nextNum = allVisuals.filter((x) => (mode === 'table' ? x.v.type === 'table' : x.v.type !== 'table')).length + 1;
    const prefix = mode === 'table' ? `Table ${nextNum}` : `Figure ${nextNum}`;

    let item: VisualItemData;
    if (mode === 'table') {
      item = {
        id: `vis_${Date.now()}`,
        type: 'table',
        title: title.trim() || 'Empirical Comparison Table',
        caption: caption.trim() || 'User-entered dataset values.',
        figureNumber: prefix,
        origin: 'original-data-visualization',
        tableHeaders: headers,
        tableRows: rows,
      };
    } else if (mode === 'chart') {
      const pts = parseChartPoints();
      item = {
        id: `vis_${Date.now()}`,
        type: 'chart',
        title: title.trim() || 'Empirical Data Plot',
        caption: caption.trim() || 'Generated directly from investigator-entered data points.',
        figureNumber: prefix,
        origin: 'original-data-visualization',
        chartType,
        chartLabels: pts.map((p) => p.label),
        chartValues: pts.map((p) => p.value),
      };
    } else {
      item = {
        id: `vis_${Date.now()}`,
        type: 'flowchart',
        title: title.trim() || 'Conceptual Workflow Diagram',
        caption: `${caption.trim() ? `${caption.trim()} — ` : ''}Illustrative Conceptual Diagram (Not Empirical Data).`,
        figureNumber: prefix,
        origin: 'ai-generated-illustration',
        isIllustrativeOnly: true,
        mermaidSyntax,
      };
    }

    const updatedSections = document.sections.map((s) =>
      s.id === targetSec.id ? { ...s, visuals: [...(s.visuals || []), item] } : s
    );
    onUpdateDocument({ ...document, sections: updatedSections, updatedAt: new Date().toISOString() });
    setStatusMsg(`Attached ${prefix} ("${item.title}") to "${targetSec.title}".`);
    setTitle('');
    setCaption('');
  };

  const handleGenerateWithAI = async (kind: 'table-assist' | 'flowchart-spec') => {
    setAiLoading(true);
    setStatusMsg(null);
    try {
      const res = await WritingStudioClientService.runAIAction({
        action: kind,
        documentId: document.id,
        title: title || document.title,
        sectionTitle: targetSec?.title,
      });
      if (kind === 'table-assist' && Array.isArray(res.result?.headers) && Array.isArray(res.result?.rows)) {
        setHeaders(res.result.headers);
        setRows(res.result.rows);
        if (res.result.title) setTitle(res.result.title);
        if (res.result.caption) setCaption(res.result.caption);
      } else if (kind === 'flowchart-spec' && res.result?.mermaidSyntax) {
        setMermaidSyntax(String(res.result.mermaidSyntax));
        if (res.result.title) setTitle(res.result.title);
        if (res.result.caption) setCaption(res.result.caption);
      }
    } catch (err: any) {
      setStatusMsg(err?.message || 'AI visual assist unavailable.');
    } finally {
      setAiLoading(false);
    }
  };

  const chartData = parseChartPoints();

  return (
    <div className="space-y-5 pb-12">
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 font-serif flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <span>Tables, Data Charts & Conceptual Diagrams</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Build editable tables, plot your measured numerical data with Recharts, or design illustrative workflow diagrams.
          </p>
        </div>

        <select
          aria-label="Target section for visual"
          value={targetSecId}
          onChange={(e) => setTargetSecId(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white font-semibold"
        >
          {document.sections.map((s) => (
            <option key={s.id} value={s.id}>
              Attach to: {s.title}
            </option>
          ))}
        </select>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900">{statusMsg}</div>
      )}

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'table', label: 'Editable Scientific Table', icon: TableIcon },
          { id: 'chart', label: 'Empirical Data Chart', icon: BarChart3 },
          { id: 'diagram', label: 'Workflow / Mechanism Diagram', icon: GitBranch },
        ].map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer ${
                mode === m.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {m.label}
            </button>
          );
        })}
      </div>

      <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Table / Figure Title"
            className="px-3 py-2 border border-slate-200 rounded-xl"
          />
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Caption / Explanatory Legend"
            className="px-3 py-2 border border-slate-200 rounded-xl"
          />
        </div>

        {mode === 'table' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">Editable Cells (Real Data Only)</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => handleGenerateWithAI('table-assist')}
                  className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  AI Table Structure
                </button>
                <button
                  type="button"
                  onClick={() => setRows([...rows, headers.map(() => '')])}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Row
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs">
                <thead className="bg-slate-100">
                  <tr>
                    {headers.map((h, cIdx) => (
                      <th key={cIdx} className="p-2 border-b border-r border-slate-200 last:border-r-0">
                        <input
                          type="text"
                          value={h}
                          onChange={(e) => {
                            const next = [...headers];
                            next[cIdx] = e.target.value;
                            setHeaders(next);
                          }}
                          className="w-full bg-transparent font-bold text-slate-800 focus:outline-hidden"
                        />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, rIdx) => (
                    <tr key={rIdx} className="border-b border-slate-200 last:border-b-0">
                      {r.map((cell, cIdx) => (
                        <td key={cIdx} className="p-2 border-r border-slate-200 last:border-r-0">
                          <input
                            type="text"
                            value={cell}
                            onChange={(e) => {
                              const next = rows.map((row, ri) =>
                                ri === rIdx ? row.map((v, ci) => (ci === cIdx ? e.target.value : v)) : row
                              );
                              setRows(next);
                            }}
                            placeholder="Enter value"
                            className="w-full bg-transparent focus:outline-hidden"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'chart' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">Enter Real Measurements (Label: Number)</span>
                <select
                  value={chartType}
                  onChange={(e) => setChartType(e.target.value as any)}
                  className="px-2 py-1 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="bar">Bar Chart</option>
                  <option value="line">Line / Kinetic Curve</option>
                </select>
              </div>
              <textarea
                rows={7}
                value={chartPointsText}
                onChange={(e) => setChartPointsText(e.target.value)}
                className="w-full p-3 font-mono border border-slate-200 rounded-xl"
              />
            </div>
            <div className="h-60 border border-slate-200 rounded-xl p-3 bg-slate-50">
              <ResponsiveContainer width="100%" height="100%">
                {chartType === 'bar' ? (
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                ) : (
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="value" stroke="#2563eb" strokeWidth={2} />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {mode === 'diagram' && (
          <div className="space-y-3 text-xs">
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-medium">
              Illustrative Conceptual Diagram (Not Empirical Data) — automatically watermarked in captions.
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => handleGenerateWithAI('flowchart-spec')}
                className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                Draft Workflow with AI
              </button>
            </div>
            <textarea
              rows={6}
              value={mermaidSyntax}
              onChange={(e) => setMermaidSyntax(e.target.value)}
              className="w-full p-3 font-mono border border-slate-200 rounded-xl"
            />
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleAttachVisual}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            Attach Visual to Selected Section
          </button>
        </div>
      </div>

      {/* Attached Visuals List */}
      {allVisuals.length > 0 && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Attached Figures & Tables ({allVisuals.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {allVisuals.map(({ secId, secTitle, v }) => (
              <div key={v.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900">
                    {v.figureNumber}: {v.title}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Section: {secTitle}</div>
                  {v.caption && <p className="text-[11px] text-slate-600 mt-1 italic">{v.caption}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const updated = document.sections.map((s) =>
                      s.id === secId ? { ...s, visuals: (s.visuals || []).filter((x) => x.id !== v.id) } : s
                    );
                    onUpdateDocument({ ...document, sections: updated });
                  }}
                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
