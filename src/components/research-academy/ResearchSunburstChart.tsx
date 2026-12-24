import React, { useRef, useEffect, useState, useMemo } from 'react';
import * as d3 from 'd3';
import { PHARMA_RESEARCH_TAXONOMY, SunburstNode } from '../../data/researchSunburstData';
import {
  RotateCcw,
  Sparkles,
  Layers,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Info,
  Maximize2,
} from 'lucide-react';

interface ResearchSunburstChartProps {
  onSelectTopicNode: (topicTitle: string, subject: string, segmentData?: any) => void;
  className?: string;
}

export const ResearchSunburstChart: React.FC<ResearchSunburstChartProps> = ({
  onSelectTopicNode,
  className = '',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [selectedDiscipline, setSelectedDiscipline] = useState<string>('All');
  const [hoveredNode, setHoveredNode] = useState<any | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  // Available disciplines for filtering
  const disciplines = useMemo(() => {
    return ['All', ...(PHARMA_RESEARCH_TAXONOMY.children?.map((c) => c.name) || [])];
  }, []);

  // Filtered dataset
  const activeData: SunburstNode = useMemo(() => {
    if (selectedDiscipline === 'All') return PHARMA_RESEARCH_TAXONOMY;
    const matched = PHARMA_RESEARCH_TAXONOMY.children?.find((c) => c.name === selectedDiscipline);
    return {
      name: selectedDiscipline,
      children: matched ? [matched] : PHARMA_RESEARCH_TAXONOMY.children,
    };
  }, [selectedDiscipline]);

  useEffect(() => {
    if (!svgRef.current) return;

    const width = 640;
    const height = 640;
    const radius = width / 2;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    svg.attr('viewBox', `-${radius} -${radius} ${width} ${height}`);

    const g = svg.append('g');

    // Hierarchy and partition
    const hierarchy = d3
      .hierarchy<SunburstNode>(activeData)
      .sum((d) => (d.children ? 0 : d.value || 10))
      .sort((a, b) => (b.value || 0) - (a.value || 0));

    const partition = d3
      .partition<SunburstNode>()
      .size([2 * Math.PI, radius]);

    const root = partition(hierarchy);

    // Arc generator
    const arc = d3
      .arc<d3.HierarchyRectangularNode<SunburstNode>>()
      .startAngle((d) => d.x0)
      .endAngle((d) => d.x1)
      .padAngle((d) => Math.min((d.x1 - d.x0) / 2, 0.006))
      .padRadius(radius / 2)
      .innerRadius((d) => Math.max(d.y0, 48))
      .outerRadius((d) => Math.max(d.y0, d.y1 - 1));

    // Color mapper
    const disciplineColors: Record<string, string> = {
      'Pharmaceutical Analysis': '#0284c7', // Sky
      'Pharmaceutics & Formulation': '#4f46e5', // Indigo
      'Pharmaceutics': '#4f46e5',
      'Pharmacology & Toxicology': '#7c3aed', // Purple
      'Pharmacology': '#7c3aed',
      'Pharmaceutical Biotechnology': '#0d9488', // Teal
      'Biopharmaceutics & Pharmacokinetics': '#2563eb', // Royal Blue
      'Biopharmaceutics': '#2563eb',
      'Novel Drug Delivery Systems': '#d97706', // Amber
      'Medicinal Chemistry': '#059669', // Emerald
      'Industrial & Regulatory Pharmacy': '#dc2626', // Red
      'Industrial Pharmacy': '#dc2626',
    };

    const getNodeColor = (d: d3.HierarchyRectangularNode<SunburstNode>) => {
      if (d.depth === 0) return '#0f172a'; // Center root

      // Level 1: Disciplines
      if (d.depth === 1) {
        return disciplineColors[d.data.name] || '#334155';
      }

      // Level 2 & 3: Color code by completeness score
      const score = d.data.completenessScore;
      if (score !== undefined) {
        if (score >= 70) return '#10b981'; // Emerald (Well Documented)
        if (score >= 45) return '#f59e0b'; // Amber (Moderate Gap)
        return '#f43f5e'; // Rose (Critical Gap)
      }

      // Fallback to parent discipline tone
      let ancestor: d3.HierarchyRectangularNode<SunburstNode> | null = d;
      while (ancestor && ancestor.depth > 1) {
        ancestor = ancestor.parent;
      }
      return ancestor ? disciplineColors[ancestor.data.name] || '#64748b' : '#64748b';
    };

    // Paths
    const paths = g
      .selectAll<SVGPathElement, d3.HierarchyRectangularNode<SunburstNode>>('path')
      .data(root.descendants().filter((d) => d.depth > 0))
      .join('path')
      .attr('d', arc)
      .attr('fill', (d) => getNodeColor(d))
      .attr('fill-opacity', (d) => {
        if (d.depth === 1) return 0.95;
        if (d.depth === 2) return 0.88;
        return 0.78;
      })
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.2)
      .attr('class', 'transition-all duration-200 cursor-pointer hover:opacity-100')
      .style('cursor', 'pointer');

    // Interactivity
    paths
      .on('mouseenter', (event: MouseEvent, d) => {
        d3.select(event.currentTarget as SVGPathElement)
          .attr('stroke', '#1e293b')
          .attr('stroke-width', 2.5)
          .attr('fill-opacity', 1);

        setHoveredNode(d);

        if (containerRef.current) {
          const rect = containerRef.current.getBoundingClientRect();
          setTooltipPos({
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
          });
        }
      })
      .on('mousemove', (event: MouseEvent) => {
        if (containerRef.current) {
          const rect = containerRef.current.getBoundingClientRect();
          setTooltipPos({
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
          });
        }
      })
      .on('mouseleave', (event: MouseEvent, d) => {
        d3.select(event.currentTarget as SVGPathElement)
          .attr('stroke', '#ffffff')
          .attr('stroke-width', 1.2)
          .attr('fill-opacity', d.depth === 1 ? 0.95 : d.depth === 2 ? 0.88 : 0.78);

        setHoveredNode(null);
        setTooltipPos(null);
      })
      .on('click', (event, d) => {
        event.stopPropagation();

        // Determine topic and subject name
        let topicName = d.data.name;
        let subjectName = d.data.discipline || 'Pharmaceutical Sciences';

        if (d.depth === 3 && d.parent) {
          // If a dimension cluster is clicked, the parent is the topic!
          topicName = d.parent.data.name;
          subjectName = d.parent.data.discipline || d.parent.parent?.data.name || 'Pharmaceutical Sciences';
        } else if (d.depth === 1) {
          // If a discipline ring is clicked, default to its first topic
          const firstTopic = d.data.children?.[0]?.name || d.data.name;
          topicName = firstTopic;
          subjectName = d.data.name;
        }

        onSelectTopicNode(topicName, subjectName, d.data);
      });

    // Center Core Label
    const centerGroup = g.append('g').attr('class', 'pointer-events-none text-center');

    centerGroup
      .append('circle')
      .attr('r', 44)
      .attr('fill', '#0f172a')
      .attr('stroke', '#38bdf8')
      .attr('stroke-width', 1.5)
      .attr('opacity', 0.95);

    centerGroup
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '-0.3em')
      .attr('fill', '#38bdf8')
      .attr('font-size', '9px')
      .attr('font-weight', 'bold')
      .attr('text-transform', 'uppercase')
      .text('RxScholar');

    centerGroup
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '1em')
      .attr('fill', '#f8fafc')
      .attr('font-size', '9px')
      .attr('font-weight', 'bold')
      .text('Taxonomy');

  }, [activeData, onSelectTopicNode]);

  return (
    <div
      ref={containerRef}
      className={`relative bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5 ${className}`}
    >
      {/* Header & Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/70 px-2.5 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-800">
              D3 Hierarchical Research Sunburst
            </span>
            <span className="text-xs text-slate-400 font-mono">PCI & Compendial Taxonomy</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">
            Pharmaceutical Curriculum & Gap Architecture
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-2xl">
            Interactive multi-level sunburst visualization. Click any topic segment to launch the detailed 30-dimension missing content audit modal and on-demand synthesis engine.
          </p>
        </div>

        {/* Discipline Filter */}
        <div className="flex items-center gap-2 self-start sm:self-center">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={selectedDiscipline}
            onChange={(e) => setSelectedDiscipline(e.target.value)}
            className="text-xs font-semibold bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            {disciplines.map((d) => (
              <option key={d} value={d}>
                {d === 'All' ? 'All 8 Disciplines' : d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Visual Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* SVG Sunburst Canvas (8 cols) */}
        <div className="lg:col-span-8 flex justify-center items-center relative py-2">
          <svg
            ref={svgRef}
            className="w-full max-w-[560px] h-auto aspect-square select-none filter drop-shadow-xs"
          />

          {/* Interactive Floating Hover Tooltip */}
          {hoveredNode && tooltipPos && (
            <div
              className="absolute z-20 pointer-events-none bg-slate-900/95 text-white p-3.5 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 max-w-xs backdrop-blur-xs transition-all duration-75"
              style={{
                left: `${Math.min(tooltipPos.x + 15, 340)}px`,
                top: `${Math.max(tooltipPos.y - 40, 10)}px`,
              }}
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400">
                  Level {hoveredNode.depth} • {hoveredNode.depth === 1 ? 'Discipline' : hoveredNode.depth === 2 ? 'Topic' : 'Dimension Cluster'}
                </span>
                {hoveredNode.data.priority && (
                  <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                    hoveredNode.data.priority === 'critical' ? 'bg-rose-950 text-rose-300 border border-rose-800' : 'bg-amber-950 text-amber-300'
                  }`}>
                    {hoveredNode.data.priority}
                  </span>
                )}
              </div>

              <div className="font-bold text-white text-xs leading-snug">
                {hoveredNode.data.name}
              </div>

              {hoveredNode.data.discipline && (
                <div className="text-[11px] text-slate-400">
                  Discipline: {hoveredNode.data.discipline}
                </div>
              )}

              {hoveredNode.data.completenessScore !== undefined && (
                <div className="pt-1 flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 font-medium">Completeness:</span>
                  <span className={`font-mono font-bold ${
                    hoveredNode.data.completenessScore >= 70 ? 'text-emerald-400' : hoveredNode.data.completenessScore >= 45 ? 'text-amber-400' : 'text-rose-400'
                  }`}>
                    {hoveredNode.data.completenessScore}%
                  </span>
                </div>
              )}

              {hoveredNode.data.missingCount !== undefined && (
                <div className="flex items-center justify-between text-[11px] text-rose-300">
                  <span>Missing Dimensions:</span>
                  <span className="font-mono font-bold">{hoveredNode.data.missingCount} / 30</span>
                </div>
              )}

              <div className="pt-1.5 text-[10px] text-cyan-300 font-semibold flex items-center gap-1 border-t border-slate-800">
                <Sparkles className="w-3 h-3 text-cyan-400 shrink-0" />
                <span>Click segment to inspect missing sub-sections</span>
              </div>
            </div>
          )}
        </div>

        {/* Legend & Guide Side Panel (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Quick Guide Card */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-3">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Info className="w-4 h-4 text-blue-600" />
              How to Read the Sunburst
            </span>
            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <div className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center shrink-0 text-[10px]">
                  1
                </span>
                <span><strong>Inner Ring:</strong> 8 major pharmaceutical disciplines (Analysis, Pharmaceutics, Pharmacology, NDDS, Biotech).</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold flex items-center justify-center shrink-0 text-[10px]">
                  2
                </span>
                <span><strong>Middle Ring:</strong> Key syllabus & research topics across university pharmacy curricula.</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-md bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold flex items-center justify-center shrink-0 text-[10px]">
                  3
                </span>
                <span><strong>Outer Ring:</strong> Standard dimension clusters and regulatory requirements.</span>
              </div>
            </div>
          </div>

          {/* Completeness Color Coding */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block uppercase tracking-wider text-[11px]">
              Syllabus Completeness Key
            </span>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-emerald-500 shrink-0" />
                  <span className="font-semibold text-emerald-950 dark:text-emerald-200">Documented Content</span>
                </div>
                <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">&gt; 70%</span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-amber-500 shrink-0" />
                  <span className="font-semibold text-amber-950 dark:text-amber-200">Moderate Content Gaps</span>
                </div>
                <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300">45% – 69%</span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-rose-500 shrink-0" />
                  <span className="font-semibold text-rose-950 dark:text-rose-200">Critical Content Gaps</span>
                </div>
                <span className="font-mono text-xs font-bold text-rose-700 dark:text-rose-300">&lt; 45%</span>
              </div>
            </div>
          </div>

          {/* Quick Click Prompts */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-slate-800 dark:to-indigo-950/40 border border-blue-200 dark:border-indigo-900/60 space-y-1.5">
            <span className="text-[11px] font-bold text-blue-900 dark:text-blue-300 uppercase tracking-wider block">
              Suggested Explorations
            </span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { title: 'Reversed-Phase HPLC Method Development', sub: 'Pharmaceutical Analysis' },
                { title: 'Tablet Compression Dynamics & Tooling Defects', sub: 'Pharmaceutics' },
                { title: 'Liposomal Nanocarriers and Targeted Delivery', sub: 'Novel Drug Delivery Systems' },
              ].map((rec, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onSelectTopicNode(rec.title, rec.sub)}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-blue-600 hover:text-white text-slate-700 dark:text-slate-200 text-[11px] font-semibold border border-slate-200 dark:border-slate-700 transition cursor-pointer shadow-2xs"
                >
                  {rec.title.split(' ')[0]} {rec.title.split(' ')[1]} →
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
