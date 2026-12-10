import {
  BookOpen,
  GraduationCap,
  Lock,
  LogOut,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  ShieldCheck,
  Sun,
  UserRound,
} from 'lucide-react';
import { EXPERIMENTS, getExperimentMeta } from '../data/experiments';
import { ConsoleTab, ExperimentId } from '../types/lab';
import { AuthSession, PortalView, ThemeMode } from '../types/portal';

interface TopBarProps {
  experimentId: ExperimentId;
  lockedExperimentId?: ExperimentId | null;
  practiceMode?: boolean;
  activeTab: ConsoleTab;
  consoleOpen: boolean;
  session: AuthSession | null;
  activePortalView: PortalView;
  theme: ThemeMode;
  onSelectExperiment: (id: ExperimentId) => void;
  onSelectTab: (tab: ConsoleTab) => void;
  onToggleConsole: () => void;
  onSwitchPortalView: (view: PortalView) => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
  onReset: () => void;
}

export function TopBar({
  experimentId,
  lockedExperimentId,
  practiceMode = false,
  activeTab,
  consoleOpen,
  session,
  activePortalView,
  theme,
  onSelectExperiment,
  onSelectTab,
  onToggleConsole,
  onSwitchPortalView,
  onToggleTheme,
  onSignOut,
  onReset,
}: TopBarProps) {
  const isAdmin = session?.role === 'admin';
  const isStudent = session?.role === 'student';
  const onLabBench = activePortalView === 'lab';
  const lockedMeta = lockedExperimentId ? getExperimentMeta(lockedExperimentId) : null;

  return (
    <header className="h-14 w-full bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between gap-3 shrink-0 z-20">
      {/* Zone 1: Wordmark + Signed-In Identity */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <span className="text-sm xl:text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          PCCOER Virtual Chemistry Lab
        </span>
        {session?.role === 'student' && session.erp && (
          <span className="hidden 2xl:inline text-xs font-mono font-semibold text-sky-800 dark:text-sky-300 whitespace-nowrap">
            · {session.erp} · Div {session.section}
          </span>
        )}
        {session?.role === 'admin' && (
          <span className="hidden 2xl:inline text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
            · {session.displayName}{session.subject ? ` · ${session.subject}` : ''}
          </span>
        )}
        {session?.role === 'student' && practiceMode && (
          <span className="hidden xl:inline text-[11px] font-mono font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap shrink-0">
            · Practice Mode
          </span>
        )}
        {session?.role === 'student' && !practiceMode && lockedMeta && (
          <span className="hidden xl:inline text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
            · Live Recording
          </span>
        )}
      </div>

      {/* Zone 2: Navigation & Experiment Selector */}
      <nav className="flex items-center gap-3 overflow-x-auto">
        {isStudent && (
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md shrink-0">
            <button
              type="button"
              onClick={() => onSwitchPortalView('lab')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                activePortalView === 'lab'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>3D Lab Bench</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchPortalView('manual')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                activePortalView === 'manual'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Lab Manual</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchPortalView('student_dashboard')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                activePortalView === 'student_dashboard'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <UserRound className="w-3.5 h-3.5" />
              <span>My Profile</span>
            </button>
          </div>
        )}

        {isAdmin && (
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md shrink-0">
            <button
              type="button"
              onClick={() => onSwitchPortalView('teacher_dashboard')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                activePortalView === 'teacher_dashboard'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Teacher Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchPortalView('lab')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                activePortalView === 'lab'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>3D Lab Bench</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchPortalView('manual')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                activePortalView === 'manual'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Lab Manual</span>
            </button>
          </div>
        )}

        {onLabBench && (
          <>
            {lockedMeta && !isAdmin ? (
              <div
                title="Assigned via Teacher Share Link / QR Code — experiment switching locked"
                className="flex items-center gap-2 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-md px-3 py-1 text-xs font-medium text-sky-900 dark:text-sky-200 whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400 shrink-0" />
                <span className="font-mono font-semibold">Assigned:</span>
                <span>
                  {lockedMeta.number} — {lockedMeta.shortTitle}
                </span>
              </div>
            ) : (
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
                <span className="hidden 2xl:inline">Experiment</span>
                <select
                  aria-label="Select Laboratory Experiment"
                  value={experimentId}
                  onChange={(e) => onSelectExperiment(e.target.value as ExperimentId)}
                  className="max-w-[205px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-2 py-1 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600 cursor-pointer"
                >
                  {EXPERIMENTS.map((exp) => (
                    <option key={exp.id} value={exp.id}>
                      {exp.number} — {exp.shortTitle}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="hidden xl:flex items-center gap-3 text-xs font-medium">
              {(
                [
                  { id: 'controls', label: 'Controls' },
                  { id: 'observations', label: 'Observations' },
                  { id: 'theory', label: 'Manual' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    if (!consoleOpen) onToggleConsole();
                  }}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === item.id && consoleOpen
                      ? 'border-sky-700 dark:border-sky-400 text-sky-800 dark:text-sky-300 font-semibold'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}

              <button
                type="button"
                onClick={onToggleConsole}
                className="flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                {consoleOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
                <span>{consoleOpen ? 'Hide' : 'Show'}</span>
              </button>
            </div>
          </>
        )}
      </nav>

      {/* Zone 3: Theme, Sign Out & Reset CTA */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Daylight Lab' : 'Switch to Obsidian Dark'}
          aria-label="Toggle Light or Dark Theme"
          className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>

        {onLabBench && (
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset Experiment"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>
    </header>
  );
}
