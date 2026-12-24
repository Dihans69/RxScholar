import React from 'react';
import type { AcademyDiagramSpec } from '../../types/researchAcademy';

export const AcademyDiagramRenderer: React.FC<{ diagram: AcademyDiagramSpec }> = ({ diagram }) => {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-bold text-slate-900 dark:text-white">{diagram.title}</h4>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
          Educational Diagram
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        {diagram.diagramType === 'research-lifecycle' && (
          <svg viewBox="0 0 720 150" className="w-full min-w-[540px] h-auto">
            {[
              { x: 15, label: '1. Observation', sub: 'Clinical / Lab Gap', fill: '#0F766E' },
              { x: 155, label: '2. Literature', sub: 'PubMed / MeSH', fill: '#0369A1' },
              { x: 295, label: '3. Hypothesis', sub: 'FINER & Controls', fill: '#1D4ED8' },
              { x: 435, label: '4. Execution', sub: 'Stats & QA Checks', fill: '#6D28D9' },
              { x: 575, label: '5. IMRaD Output', sub: 'Peer Review', fill: '#047857' },
            ].map((node, idx) => (
              <g key={node.label}>
                <rect x={node.x} y="35" width="125" height="68" rx="10" fill={node.fill} />
                <text x={node.x + 62} y="63" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700">
                  {node.label}
                </text>
                <text x={node.x + 62} y="82" textAnchor="middle" fill="#E2E8F0" fontSize="10">
                  {node.sub}
                </text>
                {idx < 4 && (
                  <path
                    d={`M ${node.x + 128} 69 L ${node.x + 150} 69`}
                    stroke="#64748B"
                    strokeWidth="2.5"
                    markerEnd="url(#arrowHead)"
                  />
                )}
              </g>
            ))}
            <defs>
              <marker id="arrowHead" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                <path d="M0,0 L0,6 L7,3 z" fill="#64748B" />
              </marker>
            </defs>
          </svg>
        )}

        {diagram.diagramType === 'qbd-ishikawa' && (
          <svg viewBox="0 0 720 185" className="w-full min-w-[540px] h-auto">
            <line x1="60" y1="92" x2="530" y2="92" stroke="#0F766E" strokeWidth="4" />
            <rect x="530" y="64" width="165" height="56" rx="10" fill="#0F766E" />
            <text x="612" y="88" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700">
              Target CQAs
            </text>
            <text x="612" y="106" textAnchor="middle" fill="#CCFBF1" fontSize="10">
              Size, %EE, Release
            </text>
            {[
              { x: 140, y: 26, label: 'API & Excipient CMAs', endX: 195 },
              { x: 340, y: 26, label: 'Process CPPs (RPM/Temp)', endX: 395 },
              { x: 140, y: 158, label: 'Analytical SST Method', endX: 195 },
              { x: 340, y: 158, label: 'Packaging & ICH Stability', endX: 395 },
            ].map((b) => (
              <g key={b.label}>
                <line x1={b.x} y1={b.y} x2={b.endX} y2="92" stroke="#475569" strokeWidth="2.5" />
                <rect x={b.x - 65} y={b.y < 90 ? 6 : 148} width="165" height="28" rx="6" fill="#1E293B" />
                <text x={b.x + 17} y={b.y < 90 ? 24 : 166} textAnchor="middle" fill="#F8FAFC" fontSize="10.5" fontWeight="600">
                  {b.label}
                </text>
              </g>
            ))}
          </svg>
        )}

        {diagram.diagramType === 'hplc-workflow' && (
          <svg viewBox="0 0 720 140" className="w-full min-w-[540px] h-auto">
            {[
              { x: 10, label: 'pKa & Column', sub: 'Buffer pH ±2 pKa', fill: '#0284C7' },
              { x: 152, label: 'Forced Stress', sub: '5–20% Target', fill: '#D97706' },
              { x: 294, label: 'PDA Peak Purity', sub: 'Co-elution Check', fill: '#7C3AED' },
              { x: 436, label: 'SST Lock', sub: 'Tailing<=2, Rs>=2', fill: '#0F766E' },
              { x: 578, label: 'ICH Q2(R2)', sub: 'Linearity/Acc/Prec', fill: '#059669' },
            ].map((s, idx) => (
              <g key={s.label}>
                <rect x={s.x} y="30" width="128" height="66" rx="10" fill={s.fill} />
                <text x={s.x + 64} y="58" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="700">
                  {s.label}
                </text>
                <text x={s.x + 64} y="76" textAnchor="middle" fill="#F1F5F9" fontSize="10">
                  {s.sub}
                </text>
                {idx < 4 && (
                  <line x1={s.x + 130} y1="63" x2={s.x + 150} y2="63" stroke="#64748B" strokeWidth="2.5" />
                )}
              </g>
            ))}
          </svg>
        )}

        {diagram.diagramType === 'drug-discovery-funnel' && (
          <svg viewBox="0 0 720 175" className="w-full min-w-[540px] h-auto">
            {[
              { w: 660, y: 12, label: 'Virtual / HTS Library (10^4–10^6 Compounds)', fill: '#1E293B' },
              { w: 520, y: 46, label: 'Validated Hits + PAINS Removal + Biochemical IC50', fill: '#0369A1' },
              { w: 380, y: 80, label: 'Lead Series: SAR + Co-Crystal + In Vitro ADME', fill: '#0F766E' },
              { w: 250, y: 114, label: 'Preclinical GLP Tox + PK/PD + IND Package', fill: '#047857' },
            ].map((tier) => (
              <g key={tier.label}>
                <rect x={(720 - tier.w) / 2} y={tier.y} width={tier.w} height="28" rx="6" fill={tier.fill} />
                <text x="360" y={tier.y + 18} textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="600">
                  {tier.label}
                </text>
              </g>
            ))}
            <text x="360" y="164" textAnchor="middle" fill="#64748B" fontSize="10.5" fontStyle="italic">
              Note: Computational hits always require experimental biochemical & cellular confirmation.
            </text>
          </svg>
        )}

        {diagram.diagramType === 'nanoparticle-delivery' && (
          <svg viewBox="0 0 720 170" className="w-full min-w-[540px] h-auto">
            <circle cx="145" cy="85" r="56" fill="#CCFBF1" stroke="#0F766E" strokeWidth="3" strokeDasharray="6 3" />
            <circle cx="145" cy="85" r="38" fill="#0F766E" />
            <text x="145" y="82" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">
              API Core
            </text>
            <text x="145" y="98" textAnchor="middle" fill="#CCFBF1" fontSize="9.5">
              Lipid / Polymer
            </text>
            <text x="145" y="156" textAnchor="middle" fill="#475569" fontSize="10.5" fontWeight="600">
              PEG / Ligand Corona
            </text>
            <rect x="255" y="20" width="440" height="130" rx="12" fill="#0F172A" />
            <text x="275" y="48" fill="#5EEAD4" fontSize="12" fontWeight="700">
              Orthogonal Characterization Checkpoints:
            </text>
            <text x="275" y="72" fill="#E2E8F0" fontSize="11">
              • Hydrodynamic Size (DLS) vs Dry Core (TEM/SEM)
            </text>
            <text x="275" y="94" fill="#E2E8F0" fontSize="11">
              • Zeta Potential, %EE / Drug Loading, FTIR &amp; DSC/PXRD
            </text>
            <text x="275" y="116" fill="#E2E8F0" fontSize="11">
              • Sink Dialysis Release + Serum Protein Corona + Hemolysis QC
            </text>
            <text x="275" y="138" fill="#FCD34D" fontSize="10">
              Caveat: Clinical EPR varies strongly across human tumors.
            </text>
          </svg>
        )}

        {(diagram.diagramType === 'prisma-flow' || diagram.diagramType === 'study-design-tree') && (
          <svg viewBox="0 0 720 155" className="w-full min-w-[540px] h-auto">
            {[
              { x: 18, t: 'Identification', s: 'Records Retrieved & Deduplicated', c: '#0369A1' },
              { x: 192, t: 'Screening', s: 'Title / Abstract PICOS Filter', c: '#0F766E' },
              { x: 366, t: 'Eligibility', s: 'Full-Text Audit + Exclusion Log', c: '#6D28D9' },
              { x: 540, t: 'Included & RoB', s: 'Synthesis / I^2 / GRADE', c: '#047857' },
            ].map((b, i) => (
              <g key={b.t}>
                <rect x={b.x} y="32" width="160" height="82" rx="10" fill={b.c} />
                <text x={b.x + 80} y="64" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700">
                  {b.t}
                </text>
                <text x={b.x + 80} y="86" textAnchor="middle" fill="#E2E8F0" fontSize="10">
                  {b.s}
                </text>
                {i < 3 && <line x1={b.x + 162} y1="73" x2={b.x + 174} y2="73" stroke="#64748B" strokeWidth="2.5" />}
              </g>
            ))}
          </svg>
        )}
      </div>

      <p className="text-[11px] text-slate-600 dark:text-slate-400">{diagram.caption}</p>
    </div>
  );
};
