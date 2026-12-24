import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Film,
  Layers,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ANIMATION_PRESETS, TRANSITION_CATALOG } from '../../data/presentationPresets';
import type {
  AnimationEffectKind,
  PresentationSlide,
  SlideElement,
  SlideElementAnimation,
  SlideTransitionKind,
} from '../../types/presentationTypes';

interface AnimationStudioPanelProps {
  slide: PresentationSlide;
  selectedElementId: string | null;
  onSelectElement: (id: string | null) => void;
  onUpdateSlide: (next: PresentationSlide) => void;
  onPreviewSlideAnimations: () => void;
}

const EFFECTS_LIST: Array<{ id: AnimationEffectKind; label: string; phase: 'entrance' | 'emphasis' | 'exit'; pptx: boolean; presetId?: number }> = [
  { id: 'fade-in', label: 'Fade In', phase: 'entrance', pptx: true, presetId: 10 },
  { id: 'float-in', label: 'Float Up', phase: 'entrance', pptx: true, presetId: 2 },
  { id: 'fly-in-bottom', label: 'Fly In Bottom', phase: 'entrance', pptx: true, presetId: 2 },
  { id: 'fly-in-left', label: 'Fly In Left', phase: 'entrance', pptx: true, presetId: 2 },
  { id: 'fly-in-right', label: 'Fly In Right', phase: 'entrance', pptx: true, presetId: 2 },
  { id: 'zoom-in', label: 'Zoom Focus', phase: 'entrance', pptx: true, presetId: 23 },
  { id: 'wipe-right', label: 'Wipe Right', phase: 'entrance', pptx: true, presetId: 22 },
  { id: 'split-open', label: 'Split Open', phase: 'entrance', pptx: true, presetId: 16 },
  { id: 'typewriter', label: 'Typewriter Reveal (Web Only)', phase: 'entrance', pptx: false },
  { id: 'chart-series-reveal', label: 'Chart Reveal (Web Only)', phase: 'entrance', pptx: false },
  { id: 'pulse-emphasis', label: 'Pulse Highlight', phase: 'emphasis', pptx: true, presetId: 26 },
  { id: 'grow-emphasis', label: 'Grow Emphasis', phase: 'emphasis', pptx: true, presetId: 27 },
  { id: 'fade-out', label: 'Fade Out', phase: 'exit', pptx: true, presetId: 10 },
];

export const AnimationStudioPanel: React.FC<AnimationStudioPanelProps> = ({
  slide,
  selectedElementId,
  onSelectElement,
  onUpdateSlide,
  onPreviewSlideAnimations,
}) => {
  const animations = (slide.animations || []).slice().sort((a, b) => a.orderIndex - b.orderIndex);
  const targetElement: SlideElement | undefined =
    slide.elements.find((e) => e.id === selectedElementId) || slide.elements[0];

  const handleAddAnimation = (presetId?: string) => {
    if (!targetElement) return;
    const preset = ANIMATION_PRESETS.find((p) => p.id === presetId) || ANIMATION_PRESETS[0];
    const nextAnim: SlideElementAnimation = {
      id: `anim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      elementId: targetElement.id,
      phase: preset.phase,
      effect: preset.effect,
      trigger: animations.length === 0 ? 'after-previous' : 'on-click',
      delayMs: 0,
      durationMs: preset.durationMs,
      bulletByBullet: targetElement.type === 'bullets' ? preset.bulletByBullet : false,
      staggerMs: preset.staggerMs,
      orderIndex: animations.length,
      pptxCompatible: preset.pptxCompatible,
      pptxPresetId: preset.pptxPresetId,
    };
    onUpdateSlide({
      ...slide,
      animations: [...animations, nextAnim],
    });
  };

  const handleApplyPresetToAll = (presetId: string) => {
    const preset = ANIMATION_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const nextList: SlideElementAnimation[] = slide.elements
      .filter((el) => el.type !== 'model3d')
      .map((el, idx) => ({
        id: `anim_${Date.now()}_${idx}`,
        elementId: el.id,
        phase: preset.phase,
        effect: preset.effect,
        trigger: idx === 0 ? 'after-previous' : 'after-previous',
        delayMs: idx * 140,
        durationMs: preset.durationMs,
        bulletByBullet: el.type === 'bullets' && preset.bulletByBullet,
        staggerMs: preset.staggerMs,
        orderIndex: idx,
        pptxCompatible: preset.pptxCompatible,
        pptxPresetId: preset.pptxPresetId,
      }));
    onUpdateSlide({ ...slide, animations: nextList });
  };

  const updateAnim = (animId: string, patch: Partial<SlideElementAnimation>) => {
    const next = animations.map((a) => (a.id === animId ? { ...a, ...patch } : a));
    onUpdateSlide({ ...slide, animations: next });
  };

  const moveAnim = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= animations.length) return;
    const copy = [...animations];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    const reindexed = copy.map((a, i) => ({ ...a, orderIndex: i }));
    onUpdateSlide({ ...slide, animations: reindexed });
  };

  const removeAnim = (animId: string) => {
    const filtered = animations
      .filter((a) => a.id !== animId)
      .map((a, i) => ({ ...a, orderIndex: i }));
    onUpdateSlide({ ...slide, animations: filtered });
  };

  const updateTransition = (type: SlideTransitionKind, durationMs = slide.transition?.durationMs || 450) => {
    const meta = TRANSITION_CATALOG.find((t) => t.id === type) || TRANSITION_CATALOG[0];
    onUpdateSlide({
      ...slide,
      transition: {
        type,
        durationMs,
        direction: slide.transition?.direction || 'left',
        pptxCompatible: meta.pptxSupported,
        pptxTag: meta.pptxTag,
      },
    });
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Slide Transition Section */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
            <Film className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>Slide Transition</span>
          </div>
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
            {slide.transition?.pptxCompatible ? 'OOXML PPTX Native' : 'RxScholar Viewer'}
          </span>
        </div>

        <select
          value={slide.transition?.type || 'none'}
          onChange={(e) => updateTransition(e.target.value as SlideTransitionKind)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs"
        >
          {TRANSITION_CATALOG.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label} {t.pptxSupported ? '(PPTX)' : '(RxScholar Web)'}
            </option>
          ))}
        </select>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
          {TRANSITION_CATALOG.find((t) => t.id === (slide.transition?.type || 'none'))?.compatibilityNote}
        </p>

        <div className="flex items-center justify-between gap-3">
          <label className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Duration
          </label>
          <input
            type="range"
            min={200}
            max={1500}
            step={50}
            value={slide.transition?.durationMs || 450}
            onChange={(e) => updateTransition(slide.transition?.type || 'fade', Number(e.target.value))}
            className="flex-1 accent-teal-600"
          />
          <span className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300 w-12 text-right">
            {slide.transition?.durationMs || 450}ms
          </span>
        </div>
      </div>

      {/* Animation Presets & Element Adder */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
            <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>Animation Timeline ({animations.length})</span>
          </div>
          <button
            type="button"
            onClick={onPreviewSlideAnimations}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3 h-3" /> Preview
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
            1-Click Slide Animation Preset
          </label>
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) {
                handleApplyPresetToAll(e.target.value);
                e.target.value = '';
              }
            }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs"
          >
            <option value="">Apply preset to all slide elements...</option>
            {ANIMATION_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} {p.pptxCompatible ? '(PPTX)' : '(Web Only)'}
              </option>
            ))}
          </select>
        </div>

        {targetElement && (
          <div className="pt-1 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
              Target: <strong>{targetElement.label || targetElement.type}</strong>
            </span>
            <button
              type="button"
              onClick={() => handleAddAnimation()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Animate Element
            </button>
          </div>
        )}
      </div>

      {/* Animation Track List */}
      <div className="space-y-2">
        {animations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-slate-500 dark:text-slate-400">
            <Layers className="w-5 h-5 mx-auto mb-1 opacity-60" />
            Select a slide element on canvas and click <strong>Animate Element</strong> or apply a preset above.
          </div>
        ) : (
          animations.map((anim, idx) => {
            const el = slide.elements.find((e) => e.id === anim.elementId);
            return (
              <div
                key={anim.id}
                onClick={() => onSelectElement(anim.elementId)}
                className={`rounded-xl border p-2.5 space-y-2 cursor-pointer transition ${
                  selectedElementId === anim.elementId
                    ? 'border-teal-500 bg-teal-50/40 dark:bg-teal-950/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] text-teal-600 dark:text-teal-400 mr-1.5">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {el?.label || el?.type || 'Element'}
                    </span>
                    <span className="ml-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                      · {anim.pptxCompatible ? 'PPTX' : 'Web'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveAnim(idx, -1);
                      }}
                      disabled={idx === 0}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                      aria-label="Move earlier"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveAnim(idx, 1);
                      }}
                      disabled={idx === animations.length - 1}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                      aria-label="Move later"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeAnim(anim.id);
                      }}
                      className="p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      aria-label="Remove animation"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={anim.effect}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const eff = e.target.value as AnimationEffectKind;
                      const meta = EFFECTS_LIST.find((x) => x.id === eff);
                      updateAnim(anim.id, {
                        effect: eff,
                        phase: meta?.phase || anim.phase,
                        pptxCompatible: meta ? meta.pptx : anim.pptxCompatible,
                        pptxPresetId: meta?.presetId,
                      });
                    }}
                    className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
                  >
                    {EFFECTS_LIST.map((ef) => (
                      <option key={ef.id} value={ef.id}>
                        {ef.label}
                      </option>
                    ))}
                  </select>

                  <select
                    value={anim.trigger}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => updateAnim(anim.id, { trigger: e.target.value as any })}
                    className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
                  >
                    <option value="on-click">On Click</option>
                    <option value="with-previous">With Previous</option>
                    <option value="after-previous">After Previous</option>
                    <option value="on-object-click">On Object Click</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="flex items-center justify-between gap-1 text-slate-600 dark:text-slate-400">
                    <span>Delay ms</span>
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      step={50}
                      value={anim.delayMs}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => updateAnim(anim.id, { delayMs: Math.max(0, Number(e.target.value)) })}
                      className="w-16 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-right"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1 text-slate-600 dark:text-slate-400">
                    <span>Dur ms</span>
                    <input
                      type="number"
                      min={150}
                      max={4000}
                      step={50}
                      value={anim.durationMs}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => updateAnim(anim.id, { durationMs: Math.max(150, Number(e.target.value)) })}
                      className="w-16 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-right"
                    />
                  </label>
                </div>

                {el?.type === 'bullets' && (
                  <label
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-300"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(anim.bulletByBullet)}
                      onChange={(e) => updateAnim(anim.id, { bulletByBullet: e.target.checked })}
                      className="rounded accent-teal-600"
                    />
                    <span>Animate bullets progressively ({anim.staggerMs || 140}ms stagger)</span>
                  </label>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
