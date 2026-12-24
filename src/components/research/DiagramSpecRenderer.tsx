import React, { useState } from 'react';
import { GitBranch, Code2, Copy, Check, ArrowRight, Info } from 'lucide-react';
import type { DiagramSpecification } from '../../types/firebasePhase1';

interface DiagramSpecRendererProps {
  spec: DiagramSpecification;
  variant?: 'light' | 'dark';
}

export const DiagramSpecRenderer: React.FC<DiagramSpecRendererProps> = ({
  spec,
  variant = 'light',
}) => {
  const [showMermaid, setShowMermaid] = useState(false);
  const [copied, setCopied] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    spec.nodes?.[0]?.id || null
  );

  const isDark = variant === 'dark';

  const handleCopyMermaid = async () => {
    try {
      await navigator.clipboard.writeText(spec.mermaidSyntax || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in sandbox fallback
    }
  };

  const selectedNode = spec.nodes?.find((n) => n.id === selectedNodeId);
  const outgoingEdges = (spec.edges || []).filter((e) => e.from === selectedNodeId);
  const incomingEdges = (spec.edges || []).filter((e) => e.to === selectedNodeId);

  return (
    <div
      className={`rounded-xl border p-4 space-y-4 ${
        isDark
          ? 'bg-slate-900/90 border-slate-800 text-slate-100'
          : 'bg-slate-50 border-slate-200 text-slate-900'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <GitBranch className={`w-4 h-4 shrink-0 ${isDark ? 'text-teal-400' : 'text-teal-700'}`} />
            <span className="truncate">{spec.title}</span>
            <span className={`text-[11px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              · {spec.diagramType.replace(/_/g, ' ')}
            </span>
          </div>
          {spec.caption && (
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {spec.caption}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowMermaid((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              isDark
                ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>{showMermaid ? 'Interactive View' : 'Mermaid Spec'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopyMermaid}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              isDark
                ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {showMermaid ? (
        <pre
          className={`p-3 rounded-lg text-xs font-mono overflow-x-auto border ${
            isDark
              ? 'bg-slate-950 border-slate-800 text-teal-300'
              : 'bg-slate-900 border-slate-800 text-teal-300'
          }`}
        >
          {spec.mermaidSyntax}
        </pre>
      ) : (
        <div className="space-y-3">
          {/* Interactive Node Flow Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {(spec.nodes || []).map((node, index) => {
              const active = node.id === selectedNodeId;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`text-left p-3 rounded-lg border transition cursor-pointer ${
                    active
                      ? isDark
                        ? 'bg-teal-950/60 border-teal-500 text-white'
                        : 'bg-teal-50 border-teal-500 text-slate-900'
                      : isDark
                      ? 'bg-slate-950/70 border-slate-800 hover:border-slate-700 text-slate-200'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                    <span className={`font-mono ${isDark ? 'text-teal-400' : 'text-teal-700'}`}>
                      {String(index + 1).padStart(2, '0')} · {node.id}
                    </span>
                    {node.group && (
                      <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                        {node.group}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-semibold leading-snug">{node.label}</div>
                </button>
              );
            })}
          </div>

          {/* Pathway Connections Strip */}
          {spec.edges && spec.edges.length > 0 && (
            <div
              className={`p-3 rounded-lg border space-y-2 ${
                isDark ? 'bg-slate-950/50 border-slate-800' : 'bg-white border-slate-200'
              }`}
            >
              <div className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Mechanism / Workflow Transitions ({spec.edges.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {spec.edges.map((edge, idx) => {
                  const fromNode = spec.nodes?.find((n) => n.id === edge.from);
                  const toNode = spec.nodes?.find((n) => n.id === edge.to);
                  const highlighted = edge.from === selectedNodeId || edge.to === selectedNodeId;
                  return (
                    <div
                      key={`${edge.from}-${edge.to}-${idx}`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] ${
                        highlighted
                          ? isDark
                            ? 'bg-teal-950/50 border-teal-700 text-teal-200'
                            : 'bg-teal-50 border-teal-300 text-teal-900'
                          : isDark
                          ? 'bg-slate-900 border-slate-800 text-slate-300'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span className="font-medium">{fromNode?.label || edge.from}</span>
                      <ArrowRight className="w-3 h-3 shrink-0 opacity-70" />
                      {edge.label && (
                        <span className="italic opacity-80">[{edge.label}]</span>
                      )}
                      <span className="font-medium">{toNode?.label || edge.to}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selected Node Detail */}
          {selectedNode && (
            <div
              className={`p-3 rounded-lg border text-xs space-y-1 ${
                isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <Info className={`w-3.5 h-3.5 ${isDark ? 'text-teal-400' : 'text-teal-700'}`} />
                <span>Step Detail: {selectedNode.label}</span>
              </div>
              {selectedNode.detail && <p className="leading-relaxed">{selectedNode.detail}</p>}
              <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Incoming links: {incomingEdges.length} · Outgoing links: {outgoingEdges.length}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
