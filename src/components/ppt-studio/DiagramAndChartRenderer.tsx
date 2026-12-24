import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { ArrowRight, FlaskConical, ShieldAlert } from 'lucide-react';
import type { ChartSpec, DiagramSpec } from '../../types/presentationTypes';

const DEFAULT_COLORS = ['#0D9488', '#2563EB', '#D97706', '#BE123C', '#7C3AED'];

export const ScientificChartRenderer: React.FC<{ spec: ChartSpec }> = ({ spec }) => {
  const data = (spec.labels || []).map((label, idx) => {
    const row: Record<string, string | number> = { name: label };
    (spec.series || []).forEach((s) => {
      row[s.name] = s.values?.[idx] ?? 0;
    });
    return row;
  });

  const pieData = (spec.labels || []).map((label, idx) => ({
    name: label,
    value: spec.series?.[0]?.values?.[idx] ?? 0,
  }));

  return (
    <div className="w-full h-full flex flex-col justify-between p-2.5 bg-white/95 dark:bg-slate-900/95 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="min-w-0">
          <div className="text-xs font-bold truncate">{spec.title}</div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">
            {spec.sourceLabel}
            {spec.unit ? ` · Unit: ${spec.unit}` : ''}
          </div>
        </div>
        {spec.isIllustrativePlaceholder && (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 dark:text-amber-300 shrink-0">
            <ShieldAlert className="w-3 h-3" /> Illustrative Template
          </span>
        )}
      </div>

      <div className="flex-1 min-h-[120px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          {spec.chartType === 'line' ? (
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              {spec.series.map((s, idx) => (
                <Line
                  key={s.name}
                  type="monotone"
                  dataKey={s.name}
                  stroke={s.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length]}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              ))}
            </LineChart>
          ) : spec.chartType === 'area' ? (
            <AreaChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              {spec.series.map((s, idx) => {
                const c = s.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];
                return (
                  <Area key={s.name} type="monotone" dataKey={s.name} stroke={c} fill={c} fillOpacity={0.22} />
                );
              })}
            </AreaChart>
          ) : spec.chartType === 'pie' ? (
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius="70%" label>
                {pieData.map((_, idx) => (
                  <Cell key={idx} fill={DEFAULT_COLORS[idx % DEFAULT_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 10 }} />
            </PieChart>
          ) : (
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              {spec.series.map((s, idx) => (
                <Bar
                  key={s.name}
                  dataKey={s.name}
                  fill={s.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length]}
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const ScientificDiagramRenderer: React.FC<{ spec: DiagramSpec; playing?: boolean }> = ({
  spec,
  playing = false,
}) => {
  const nodes = spec.nodes || [];
  return (
    <div className="w-full h-full flex flex-col justify-between p-3 bg-slate-50 dark:bg-slate-900/90 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 overflow-hidden">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700/70">
        <div className="flex items-center gap-1.5 min-w-0">
          <FlaskConical className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
          <span className="text-xs font-bold truncate">{spec.title}</span>
        </div>
        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
          {spec.authenticity === 'source-derived' ? 'Source-Derived' : 'Conceptual Schematic'}
        </span>
      </div>

      <div className="flex-1 flex flex-col justify-center gap-2 py-2">
        {nodes.map((node, idx) => (
          <div key={node.id} className="flex items-center gap-2">
            <div
              className={`flex-1 rounded-md px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 transition-all duration-500 ${
                playing && spec.animatedFlow ? 'animate-pulse' : ''
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: node.color || '#0D9488' }}
                />
                <span className="text-[11px] font-semibold">
                  {idx + 1}. {node.label}
                </span>
              </div>
              {node.sublabel && (
                <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                  {node.sublabel}
                </div>
              )}
            </div>
            {idx < nodes.length - 1 && (
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0 rotate-90 sm:rotate-0" />
            )}
          </div>
        ))}
      </div>

      {spec.caption && (
        <div className="text-[10px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800 truncate">
          {spec.caption}
        </div>
      )}
    </div>
  );
};
