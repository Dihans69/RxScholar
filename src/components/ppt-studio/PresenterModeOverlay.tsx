import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  HelpCircle,
  MessageSquare,
  Minimize2,
  Play,
  Video,
  X,
} from 'lucide-react';
import { PPT_VISUAL_THEMES } from '../../data/presentationPresets';
import type { PresentationDocument, SlideElement } from '../../types/presentationTypes';
import { ScientificChartRenderer, ScientificDiagramRenderer } from './DiagramAndChartRenderer';
import { Model3DViewportCanvas } from './Model3DViewportCanvas';

interface PresenterModeOverlayProps {
  deck: PresentationDocument;
  initialSlideIndex?: number;
  allowVideoRecording?: boolean;
  onClose: () => void;
}

export const PresenterModeOverlay: React.FC<PresenterModeOverlayProps> = ({
  deck,
  initialSlideIndex = 0,
  allowVideoRecording = true,
  onClose,
}) => {
  const [slideIdx, setSlideIdx] = useState(initialSlideIndex);
  const [clickStep, setClickStep] = useState(0);
  const [showNotes, setShowNotes] = useState(true);
  const [showViva, setShowViva] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingMsg, setRecordingMsg] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const slides = deck.slides || [];
  const slide = slides[slideIdx] || slides[0];
  const theme = PPT_VISUAL_THEMES.find((t) => t.id === deck.themeId) || PPT_VISUAL_THEMES[0];

  const clickAnimations = useMemo(
    () =>
      (slide?.animations || [])
        .filter((a) => a.trigger === 'on-click')
        .sort((a, b) => a.orderIndex - b.orderIndex),
    [slide]
  );

  useEffect(() => {
    setClickStep(0);
  }, [slideIdx]);

  useEffect(() => {
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleNext = () => {
    if (clickStep < clickAnimations.length) {
      setClickStep((c) => c + 1);
      return;
    }
    if (slideIdx < slides.length - 1) {
      setSlideIdx((i) => i + 1);
    }
  };

  const handlePrev = () => {
    if (clickStep > 0) {
      setClickStep((c) => c - 1);
      return;
    }
    if (slideIdx > 0) {
      setSlideIdx((i) => i - 1);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slideIdx, clickStep, clickAnimations.length, slides.length]);

  const startWebMRecording = async () => {
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }
    try {
      if (!navigator.mediaDevices || typeof (navigator.mediaDevices as any).getDisplayMedia !== 'function') {
        setRecordingMsg('Browser screen capture API unavailable in this embedded preview.');
        return;
      }
      const stream = await (navigator.mediaDevices as any).getDisplayMedia({
        video: { frameRate: 30 },
        audio: false,
      });
      const mr = new MediaRecorder(stream, { mimeType: 'video/webm' });
      chunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t: MediaStreamTrack) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(deck.title || 'presentation').replace(/[^a-z0-9-_]+/gi, '_')}.webm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setRecordingMsg('Saved animated WebM recording.');
      };
      mr.start();
      recorderRef.current = mr;
      setIsRecording(true);
      setRecordingMsg('Recording WebM... Click Stop Recording when finished.');
    } catch {
      setRecordingMsg('Screen capture canceled or blocked in iframe.');
    }
  };

  const isTitleSlide = slide?.layout === 'title' || slideIdx === 0;
  const bgHex = slide?.backgroundHex || (isTitleSlide ? theme.titleSlideBg : theme.slideBg);

  const isElementVisible = (el: SlideElement): boolean => {
    const anim = (slide?.animations || []).find((a) => a.elementId === el.id);
    if (!anim || anim.trigger !== 'on-click') return true;
    const stepPos = clickAnimations.findIndex((a) => a.id === anim.id);
    return stepPos === -1 || clickStep > stepPos;
  };

  const getTransitionStyle = (): React.CSSProperties => {
    const dur = `${slide?.transition?.durationMs || 450}ms`;
    return {
      backgroundColor: bgHex,
      transition: `opacity ${dur} ease, transform ${dur} ease`,
    };
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col">
      {/* Top Presenter Bar */}
      <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-sm font-bold truncate">{deck.title}</span>
          <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
            Slide {slideIdx + 1} / {slides.length}
            {clickAnimations.length > 0 ? ` · Step ${clickStep}/${clickAnimations.length}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1 text-xs font-mono tabular-nums text-slate-300 px-2 py-1 rounded bg-slate-800">
            <Clock className="w-3.5 h-3.5 text-teal-400" /> {formatTimer(elapsedSec)}
          </span>
          {allowVideoRecording && (
            <button
              type="button"
              onClick={startWebMRecording}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                isRecording ? 'bg-rose-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
              }`}
            >
              <Video className="w-3.5 h-3.5" /> {isRecording ? 'Stop Recording' : 'Record WebM'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              showNotes ? 'bg-teal-600 text-white' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" /> Notes
          </button>
          <button
            type="button"
            onClick={() => setShowViva((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              showViva ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" /> Viva Q&A
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" /> Exit
          </button>
        </div>
      </div>

      {recordingMsg && (
        <div className="px-4 py-1.5 bg-slate-800/90 text-xs text-teal-300 flex items-center justify-between">
          <span>{recordingMsg}</span>
          <button type="button" onClick={() => setRecordingMsg(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Stage */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 overflow-hidden relative">
        <div
          key={slide?.id}
          style={getTransitionStyle()}
          className="relative w-full max-w-5xl aspect-video rounded-2xl shadow-2xl overflow-hidden border border-slate-800"
        >
          {/* Accent top strip on content slides */}
          {!isTitleSlide && (
            <div
              className="absolute top-0 left-0 right-0 h-1.5"
              style={{ backgroundColor: deck.accentColor }}
            />
          )}

          {(slide?.elements || []).map((el) => {
            const visible = isElementVisible(el);
            const anim = (slide?.animations || []).find((a) => a.elementId === el.id);
            const style: React.CSSProperties = {
              position: 'absolute',
              left: `${el.x}%`,
              top: `${el.y}%`,
              width: `${el.w}%`,
              height: `${el.h}%`,
              zIndex: el.zIndex,
              opacity: visible ? el.opacity : 0,
              transform: visible
                ? `rotate(${el.rotation || 0}deg) translateY(0)`
                : `rotate(${el.rotation || 0}deg) translateY(14px)`,
              transition: `opacity ${anim?.durationMs || 420}ms ease, transform ${anim?.durationMs || 420}ms ease`,
            };

            return (
              <div key={el.id} style={style}>
                {(el.type === 'heading' || el.type === 'text') && (
                  <div
                    style={{
                      color: el.textColor || (isTitleSlide ? '#FFFFFF' : theme.textPrimary),
                      fontSize: `${el.fontSize || (el.type === 'heading' ? 28 : 16)}px`,
                      fontWeight: el.fontWeight === 'bold' || el.type === 'heading' ? 700 : 400,
                      textAlign: el.align || 'left',
                    }}
                    className="leading-snug"
                  >
                    {el.text}
                  </div>
                )}

                {el.type === 'bullets' && (
                  <div
                    style={{
                      backgroundColor: el.fill || 'transparent',
                      borderColor: el.stroke || 'transparent',
                      color: el.textColor || (isTitleSlide ? '#E2E8F0' : theme.textPrimary),
                    }}
                    className={`h-full w-full ${el.fill ? 'p-4 rounded-xl border' : ''}`}
                  >
                    {el.text && (
                      <div className="font-bold text-sm mb-2" style={{ color: deck.accentColor }}>
                        {el.text}
                      </div>
                    )}
                    <ul className="space-y-2 list-disc pl-5 text-base sm:text-lg leading-relaxed">
                      {(el.bullets || []).map((b, bIdx) => (
                        <li
                          key={bIdx}
                          style={{
                            transitionDelay: anim?.bulletByBullet
                              ? `${bIdx * (anim.staggerMs || 140)}ms`
                              : '0ms',
                          }}
                        >
                          {b}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {el.type === 'callout' && (
                  <div
                    style={{
                      backgroundColor: el.fill || theme.surfaceBg,
                      borderColor: el.stroke || deck.accentColor,
                      color: el.textColor || theme.textPrimary,
                    }}
                    className="h-full w-full px-4 py-2 rounded-xl border flex items-center text-sm font-medium"
                  >
                    {el.text}
                  </div>
                )}

                {el.type === 'table' && el.tableHeaders && (
                  <div className="h-full w-full overflow-auto rounded-xl border border-slate-300 dark:border-slate-700 bg-white text-slate-900">
                    <table className="w-full text-left text-sm">
                      <thead style={{ backgroundColor: deck.accentColor, color: '#FFFFFF' }}>
                        <tr>
                          {el.tableHeaders.map((h, i) => (
                            <th key={i} className="px-3 py-2 font-semibold">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(el.tableRows || []).map((row, rIdx) => (
                          <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-slate-50' : 'bg-white'}>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-3 py-2 border-t border-slate-200">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {el.type === 'chart' && el.chartSpec && <ScientificChartRenderer spec={el.chartSpec} />}
                {el.type === 'diagram' && el.diagramSpec && (
                  <ScientificDiagramRenderer spec={el.diagramSpec} playing />
                )}
                {el.type === 'model3d' && el.model3dSpec && (
                  <Model3DViewportCanvas spec={el.model3dSpec} interactive playingKeyframes />
                )}
                {el.type === 'image' && el.imageUrl && (
                  <img src={el.imageUrl} alt={el.label || 'Slide visual'} className="w-full h-full object-contain rounded-lg" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Controls + Speaker Notes / Viva Drawer */}
      {(showNotes || showViva) && (
        <div className="px-6 py-3 bg-slate-900/95 border-t border-slate-800 max-h-40 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {showNotes && (
            <div>
              <div className="text-[11px] font-semibold text-teal-400 uppercase tracking-wider mb-1">
                Speaker Notes & Narration
              </div>
              <p className="text-slate-300 leading-relaxed">
                {slide?.speakerNotes || 'No speaker notes for this slide.'}
              </p>
            </div>
          )}
          {showViva && (
            <div>
              <div className="text-[11px] font-semibold text-indigo-400 uppercase tracking-wider mb-1">
                Anticipated Viva / Committee Questions
              </div>
              {(slide?.vivaQuestions?.length || 0) > 0 ? (
                <ul className="list-disc pl-4 text-slate-300 space-y-1">
                  {slide.vivaQuestions!.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-400">Use AI Slide Designer to generate Viva Q&A prompts for this slide.</p>
              )}
            </div>
          )}
        </div>
      )}

      <div className="px-6 py-2.5 bg-slate-950 border-t border-slate-800 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={handlePrev}
          disabled={slideIdx === 0 && clickStep === 0}
          className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>
        <button
          type="button"
          onClick={handleNext}
          disabled={slideIdx === slides.length - 1 && clickStep >= clickAnimations.length}
          className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-xs font-semibold cursor-pointer"
        >
          {clickStep < clickAnimations.length ? (
            <>
              <Play className="w-3.5 h-3.5" /> Next Step
            </>
          ) : (
            <>
              Next Slide <ChevronRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
