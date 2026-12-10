import {
  AlertTriangle,
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  FlaskConical,
  PlaySquare,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { EXPERIMENTS, getExperimentMeta } from '../data/experiments';
import {
  getManualExperimentPage,
  LAB_MANUAL_PDF_URL,
  MANUAL_FRONT_MATTER,
} from '../data/manualPages';
import { ExperimentId } from '../types/lab';
import { ExperimentAnimationPlayer } from './ExperimentAnimationPlayer';
import { ManualPdfPageCanvas, preloadManualPdf } from './ManualPdfPageCanvas';

type ManualSelection = 'front_matter' | ExperimentId;
type PageViewMode = 'structured' | 'pdf' | 'animation';
type VideoSubMode = 'youtube' | 'interactive';

interface ManualSheetContentProps {
  experimentId: ExperimentId;
  compact?: boolean;
  onLaunchBench?: (experimentId: ExperimentId) => void;
  lockedExperimentId?: ExperimentId | null;
}

export function ExperimentManualSheet({
  experimentId,
  compact = false,
  onLaunchBench,
  lockedExperimentId,
}: ManualSheetContentProps) {
  const [viewMode, setViewMode] = useState<PageViewMode>('structured');
  const [videoSubMode, setVideoSubMode] = useState<VideoSubMode>('youtube');
  const [useAltVideo, setUseAltVideo] = useState(false);

  const manual = getManualExperimentPage(experimentId);
  const expMeta = getExperimentMeta(experimentId);
  const canLaunch = Boolean(onLaunchBench) && (!lockedExperimentId || lockedExperimentId === experimentId);

  useEffect(() => {
    setUseAltVideo(false);
    setVideoSubMode(expMeta.videoId ? 'youtube' : 'interactive');
  }, [experimentId, expMeta.videoId]);

  useEffect(() => {
    void preloadManualPdf().catch(() => undefined);
  }, []);

  const activeYoutubeId =
    useAltVideo && expMeta.altVideoId ? expMeta.altVideoId : expMeta.videoId;
  const activeYoutubeTitle =
    useAltVideo && expMeta.altVideoTitle
      ? expMeta.altVideoTitle
      : expMeta.videoTitle ?? `${manual.title} — Animation Video`;

  return (
    <div className="space-y-4">
      {/* Manual Page Header Card */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-sky-700 dark:text-sky-400">
              <span className="font-bold uppercase tracking-wider">{manual.experimentNumber}</span>
              <span aria-hidden="true">·</span>
              <span>Manual {manual.pageLabel}</span>
              <span aria-hidden="true">·</span>
              <span>A.Y. {MANUAL_FRONT_MATTER.academicYear}</span>
            </div>
            <h2 className={`${compact ? 'text-base' : 'text-lg sm:text-xl'} font-bold tracking-tight text-slate-900 dark:text-white leading-snug`}>
              {manual.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Course Outcome: {manual.courseOutcome}
            </p>
          </div>

          {canLaunch && (
            <button
              type="button"
              onClick={() => onLaunchBench?.(experimentId)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Perform in 3D Lab</span>
            </button>
          )}
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('structured')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                viewMode === 'structured'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{compact ? 'Manual' : 'Manual Page'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('pdf')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                viewMode === 'pdf'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{compact ? `PDF (${manual.pageLabel})` : `Official PDF (${manual.pageLabel})`}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('animation')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                viewMode === 'animation'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>{compact ? 'Video & Anim' : 'Animation & Video'}</span>
            </button>
          </div>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Experiment scope: {manual.pageLabel} only
          </span>
        </div>
      </div>

      {viewMode === 'pdf' && (
        <ManualPdfPageCanvas
          key={experimentId}
          initialPage={manual.pdfStartPage}
          highlightRange={{ start: manual.pdfStartPage, end: manual.pdfEndPage }}
          compact={compact}
          allowFullDownload={false}
        />
      )}

      {viewMode === 'animation' && (
        <div className="space-y-3">
          {/* Sub-mode switcher: Curated YouTube 3D/Animation vs Built-in Interactive Process Simulator */}
          <div className="flex flex-wrap items-center justify-between gap-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 px-3.5 py-2.5">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md">
              {expMeta.videoId && (
                <button
                  type="button"
                  onClick={() => setVideoSubMode('youtube')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                    videoSubMode === 'youtube'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <PlaySquare className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                  <span>YouTube Animation</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setVideoSubMode('interactive')}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  videoSubMode === 'interactive'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>Process Simulator</span>
              </button>
            </div>

            {videoSubMode === 'youtube' && expMeta.altVideoId && (
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md">
                <button
                  type="button"
                  onClick={() => setUseAltVideo(false)}
                  className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer whitespace-nowrap ${
                    !useAltVideo
                      ? 'bg-sky-700 text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Animation Video
                </button>
                <button
                  type="button"
                  onClick={() => setUseAltVideo(true)}
                  className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer whitespace-nowrap ${
                    useAltVideo
                      ? 'bg-sky-700 text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Alt / Lab Demo
                </button>
              </div>
            )}
          </div>

          {videoSubMode === 'youtube' && activeYoutubeId ? (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <PlaySquare className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {activeYoutubeTitle}
                  </span>
                </div>
                <a
                  href={`https://www.youtube.com/watch?v=${activeYoutubeId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Open on YouTube</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="aspect-video w-full bg-slate-950">
                <iframe
                  key={activeYoutubeId}
                  src={`https://www.youtube-nocookie.com/embed/${activeYoutubeId}?rel=0`}
                  title={activeYoutubeTitle}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
            </div>
          ) : (
            <ExperimentAnimationPlayer experimentId={experimentId} compact={compact} />
          )}
        </div>
      )}

      {viewMode === 'structured' && (
        <div className="space-y-4 text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
          {/* Section 01: Aim & Safety Precautions */}
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              01 · Aim &amp; Safety Precautions
            </div>
            <p className="font-medium text-slate-900 dark:text-white">{manual.aim}</p>
            {manual.safetyPrecautions && manual.safetyPrecautions.length > 0 && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Laboratory Precautions</span>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-xs text-amber-900 dark:text-amber-200/90">
                  {manual.safetyPrecautions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Section 02: Apparatus & Chemicals */}
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              <Wrench className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
              <span>02 · Apparatus &amp; Chemicals</span>
            </div>
            <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'} gap-4`}>
              <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3 space-y-1.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">Apparatus Required</div>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {manual.apparatus.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3 space-y-1.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">Chemicals &amp; Reagents</div>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {manual.chemicals.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* Section 03: Theory & Chemical Reactions */}
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              03 · Theory &amp; Chemical Reactions
            </div>
            <div className="space-y-2">
              {manual.theoryParagraphs.map((para) => (
                <p key={para}>{para}</p>
              ))}
            </div>
            {manual.reactions.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {manual.reactions.map((rxn) => (
                  <div
                    key={rxn.label}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2"
                  >
                    <div className="text-[11px] font-semibold text-sky-800 dark:text-sky-300">{rxn.label}</div>
                    <div className="font-mono text-xs text-slate-900 dark:text-slate-100 mt-0.5 break-words">
                      {rxn.equation}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 04: Procedure */}
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              04 · Step-by-Step Procedure
            </div>
            <div className="space-y-3">
              {manual.procedureSections.map((sec) => (
                <div key={sec.heading} className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{sec.heading}</div>
                  <ol className="list-decimal pl-5 space-y-1.5 text-slate-700 dark:text-slate-300">
                    {sec.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          </section>

          {/* Section 05: Observation Tables */}
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              <ClipboardList className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
              <span>05 · Observation Tables</span>
            </div>
            <div className="space-y-4">
              {manual.observationTables.map((tbl) => (
                <div key={tbl.title} className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">{tbl.title}</div>
                  {tbl.subtitle && (
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{tbl.subtitle}</div>
                  )}
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
                          {tbl.columns.map((col) => (
                            <th
                              key={col}
                              className="px-3 py-2 text-left font-mono font-semibold text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {tbl.sampleRows.map((row, idx) => (
                          <tr
                            key={idx}
                            className="border-t border-slate-100 dark:border-slate-800 odd:bg-white even:bg-slate-50/50 dark:odd:bg-slate-900 dark:even:bg-slate-800/30"
                          >
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="px-3 py-1.5 font-mono tabular-nums text-slate-700 dark:text-slate-200"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 06: Calculations & Result */}
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              <Calculator className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
              <span>06 · Calculations &amp; Expected Result</span>
            </div>
            <div className="space-y-2.5">
              {manual.calculations.map((calc) => (
                <div
                  key={calc.title}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1"
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">{calc.title}</div>
                  {calc.formulaLines.map((line) => (
                    <div key={line} className="font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200">
                      {line}
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2.5 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs font-medium text-emerald-900 dark:text-emerald-200">
                <span className="font-bold">Result Format:</span> {manual.resultTemplate}
              </div>
            </div>
          </section>

          {/* Section 07: Industrial Applications */}
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-4 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              07 · Engineering Applications
            </div>
            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
              {manual.applications.map((app) => (
                <li key={app}>{app}</li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}

interface ManualBookViewProps {
  initialExperimentId: ExperimentId;
  lockedExperimentId?: ExperimentId | null;
  completedExperimentIds?: ExperimentId[];
  onOpenBench: (experimentId: ExperimentId) => void;
}

export function ManualBookView({
  initialExperimentId,
  lockedExperimentId,
  completedExperimentIds = [],
  onOpenBench,
}: ManualBookViewProps) {
  const [selection, setSelection] = useState<ManualSelection>(initialExperimentId);
  const completedSet = new Set(completedExperimentIds);

  return (
    <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Left Manual Index Sidebar */}
      <aside className="w-full lg:w-[320px] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col shrink-0 max-h-[38vh] lg:max-h-full">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-sky-700 dark:text-sky-400 font-semibold">
            PCCOER Official Manual
          </div>
          <h1 className="text-sm font-bold text-slate-900 dark:text-white">
            Engineering Chemistry ({MANUAL_FRONT_MATTER.academicYear})
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {MANUAL_FRONT_MATTER.department}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto lab-scroll p-2.5 space-y-1">
          <button
            type="button"
            onClick={() => setSelection('front_matter')}
            className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-2 ${
              selection === 'front_matter'
                ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-900 dark:text-sky-200 border border-sky-200 dark:border-sky-800'
                : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300 border border-transparent'
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400 shrink-0" />
                <span>Index, Vision &amp; Certificate</span>
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                Pages 1–4 · Front Matter
              </div>
            </div>
          </button>

          <div className="pt-2 pb-1 px-2 text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Experiments 01 – 10
          </div>

          {EXPERIMENTS.map((exp) => {
            const pageData = getManualExperimentPage(exp.id);
            const active = selection === exp.id;
            const isAssigned = lockedExperimentId === exp.id;
            const isDone = completedSet.has(exp.id);
            return (
              <button
                key={exp.id}
                type="button"
                onClick={() => setSelection(exp.id)}
                className={`w-full text-left px-3 py-2 rounded-lg transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                  active
                    ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-900 dark:text-sky-200 border border-sky-200 dark:border-sky-800'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300 border border-transparent'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono">
                    <span className="font-bold text-sky-700 dark:text-sky-400">{exp.number}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-500 dark:text-slate-400">{pageData.pageLabel}</span>
                    {isAssigned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">Assigned</span>
                      </>
                    )}
                  </div>
                  <div className="text-xs font-semibold truncate mt-0.5">{exp.shortTitle}</div>
                </div>
                {isDone && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Manual Page Content */}
      <section className="flex-1 min-w-0 overflow-y-auto lab-scroll p-5 lg:p-8">
        <div className="max-w-4xl mx-auto">
          {selection === 'front_matter' ? (
            <div className="space-y-5">
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="space-y-1">
                    <div className="text-xs font-mono uppercase tracking-wider text-sky-700 dark:text-sky-400 font-semibold">
                      An Autonomous Institute · {MANUAL_FRONT_MATTER.semesters}
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      {MANUAL_FRONT_MATTER.institute}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {MANUAL_FRONT_MATTER.department} · {MANUAL_FRONT_MATTER.subject} ({MANUAL_FRONT_MATTER.academicYear})
                    </p>
                  </div>
                  <a
                    href={LAB_MANUAL_PDF_URL}
                    download="PCCOER_Engg_Chemistry_Lab_Manual_2026_27.pdf"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Full PDF</span>
                  </a>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-2">
                    <div className="text-xs font-mono uppercase tracking-wider font-semibold text-sky-700 dark:text-sky-400">
                      Vision of College
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {MANUAL_FRONT_MATTER.vision}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-2">
                    <div className="text-xs font-mono uppercase tracking-wider font-semibold text-sky-700 dark:text-sky-400">
                      Mission of College
                    </div>
                    <ol className="list-decimal pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {MANUAL_FRONT_MATTER.mission.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Index I / II — Approved Laboratory Experiments
                  </h3>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">10 Practicals</span>
                </div>
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
                        <th className="px-3 py-2.5 text-left font-mono text-slate-500 dark:text-slate-400">Sr.</th>
                        <th className="px-3 py-2.5 text-left font-mono text-slate-500 dark:text-slate-400">Title of Experiment</th>
                        <th className="px-3 py-2.5 text-left font-mono text-slate-500 dark:text-slate-400">Pages</th>
                        <th className="px-3 py-2.5 text-right font-mono text-slate-500 dark:text-slate-400">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {EXPERIMENTS.map((exp, idx) => {
                        const page = getManualExperimentPage(exp.id);
                        return (
                          <tr
                            key={exp.id}
                            className="border-t border-slate-100 dark:border-slate-800 odd:bg-white even:bg-slate-50/50 dark:odd:bg-slate-900 dark:even:bg-slate-800/30"
                          >
                            <td className="px-3 py-2 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {String(idx + 1).padStart(2, '0')}
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">{page.title}</td>
                            <td className="px-3 py-2 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {page.pageLabel}
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setSelection(exp.id)}
                                className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                              >
                                Read Page
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <ManualPdfPageCanvas initialPage={1} highlightRange={{ start: 1, end: 4 }} allowFullDownload />
            </div>
          ) : (
            <ExperimentManualSheet
              experimentId={selection}
              lockedExperimentId={lockedExperimentId}
              onLaunchBench={onOpenBench}
            />
          )}
        </div>
      </section>
    </main>
  );
}
