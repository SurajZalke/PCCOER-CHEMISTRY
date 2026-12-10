import { onAuthStateChanged, signOut } from 'firebase/auth';
import { FlaskConical, Moon, Sun } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthPortal } from './components/AuthPortal';
import { InstrumentConsole } from './components/InstrumentConsole';
import { LabCompleteOverlay } from './components/LabCompleteOverlay';
import { LabViewport } from './components/LabViewport';
import { ManualBookView } from './components/ManualBookView';
import { TopBar } from './components/TopBar';
import { StudentDashboard } from './pages/StudentDashboard';
import { TeacherDashboard } from './pages/TeacherDashboard';
import { auth } from './firebase';
import {
  describeThreeDLabAction,
  fetchLabShareByCode,
  restoreStudentSessionVault,
  subscribeLabShareByCode,
  syncStudentExperimentAndLog,
  verifyExistingTeacher,
} from './services/labPersistence';
import {
  COLORIMETER_FILTERS_NM,
  COLORIMETER_FLASKS,
  computeColorimeterReadings,
  computeExp3Ph,
  computeExp5Conductance,
  computeElectroplatingStats,
  computeQuantumDotOpticalProps,
  isExp1EndpointReading,
  createInitialSimulationState,
  getExp1EquivalenceMl,
  getExp2Endpoints,
  SAMPLE_PRESETS,
} from './simulation/chemistryEngine';
import { ConsoleTab, ExperimentId, LabAction, SimulationState } from './types/lab';
import {
  AuthSession,
  LabActionCategory,
  LabActionMethod,
  LabShareLinkRecord,
  PortalView,
  StudentSessionVaultRecord,
  ThemeMode,
} from './types/portal';

const THEME_STORAGE_KEY = 'pccoer_lab_theme';
const ROLE_STORAGE_KEY = 'pccoer_active_role';
const STUDENT_SESSION_KEY = 'pccoer_student_session';
const SHARE_CODE_STORAGE_KEY = 'pccoer_locked_share_code';

interface ExperimentCounters {
  startedMs: number;
  dragDropCount: number;
  pipetteTransfersCount: number;
  buttonClicksCount: number;
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [session, setSession] = useState<AuthSession | null>(null);
  const [authBooting, setAuthBooting] = useState(true);
  const [portalView, setPortalView] = useState<PortalView>('lab');
  const [manualTargetExp, setManualTargetExp] = useState<ExperimentId | null>(null);
  const [vault, setVault] = useState<StudentSessionVaultRecord | null>(null);

  const [assignedShare, setAssignedShare] = useState<LabShareLinkRecord | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  // True when the student arrived through a share link that has since been
  // paused or deleted — the lab is no longer active and access is blocked.
  const [shareBlocked, setShareBlocked] = useState(false);

  const [simState, setSimState] = useState<SimulationState>(() =>
    createInitialSimulationState('exp1_hardness'),
  );
  const [activeTab, setActiveTab] = useState<ConsoleTab>('controls');
  const [consoleOpen, setConsoleOpen] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [completeOpen, setCompleteOpen] = useState(false);

  const countersRef = useRef<Record<string, ExperimentCounters>>({});
  const vaultRef = useRef<StudentSessionVaultRecord | null>(null);
  const simStateRef = useRef(simState);
  simStateRef.current = simState;

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const assignedShareRef = useRef(assignedShare);
  assignedShareRef.current = assignedShare;

  const syncTimerRef = useRef<number | null>(null);
  const syncQueueRef = useRef<Promise<void>>(Promise.resolve());
  const syncRequestIdRef = useRef(0);
  const syncBlockedRef = useRef(false);
  const sessionGenerationRef = useRef(0);

  const getCounters = useCallback((expId: ExperimentId): ExperimentCounters => {
    if (!countersRef.current[expId]) {
      countersRef.current[expId] = {
        startedMs: Date.now(),
        dragDropCount: 0,
        pipetteTransfersCount: 0,
        buttonClicksCount: 0,
      };
    }
    return countersRef.current[expId];
  }, []);

  const hydrateFromVault = useCallback(
    (vault: StudentSessionVaultRecord, targetExpId?: ExperimentId) => {
      vaultRef.current = vault;
      setVault(vault);
      Object.entries(vault.statsByExp).forEach(([expId, st]) => {
        countersRef.current[expId] = {
          startedMs: Date.now() - Number(st.durationSec ?? 0) * 1000,
          dragDropCount: Number(st.dragDropCount ?? 0),
          pipetteTransfersCount: Number(st.pipetteTransfersCount ?? 0),
          buttonClicksCount: Number(st.buttonClicksCount ?? 0),
        };
      });

      const expId = targetExpId ?? simStateRef.current.experimentId;
      getCounters(expId);
      setSimState({
        ...createInitialSimulationState(expId),
        observations: vault.observationsByExp ?? {},
      });
    },
    [getCounters],
  );

  // Apply Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  // Boot: resolve optional ?share=CODE link + restore Teacher Admin or Student ERP session
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const urlShareCode = urlParams.get('share')?.trim().toUpperCase() || '';
      const storedShareCode = sessionStorage.getItem(SHARE_CODE_STORAGE_KEY) || '';
      const activeShareCode = urlShareCode || storedShareCode;

      let loadedShare: LabShareLinkRecord | null = null;
      if (activeShareCode) {
        loadedShare = await fetchLabShareByCode(activeShareCode);
        if (!cancelled) {
          if (!loadedShare || !loadedShare.active) {
            // The link the student used has been paused or deleted by the teacher.
            setShareBlocked(true);
            setShareError(
              'This lab is no more active. The shared lab link was closed or deleted by your teacher. Ask for a new link.',
            );
            sessionStorage.removeItem(SHARE_CODE_STORAGE_KEY);
          } else {
            setShareBlocked(false);
            setAssignedShare(loadedShare);
            setShareError(null);
            sessionStorage.setItem(SHARE_CODE_STORAGE_KEY, loadedShare.shareCode);
          }
        }
      }

      // Restore student ERP session if present
      const storedRole = sessionStorage.getItem(ROLE_STORAGE_KEY);
      const rawStudentJson = sessionStorage.getItem(STUDENT_SESSION_KEY);
      if (storedRole === 'student' && rawStudentJson) {
        try {
          const parsed = JSON.parse(rawStudentJson) as AuthSession;
          if (parsed.erp && parsed.studentKey) {
            const vault = await restoreStudentSessionVault(parsed.studentKey, parsed.erp);
            if (!cancelled) {
              setSession(parsed);
              setPortalView('lab');
              hydrateFromVault(
                vault,
                loadedShare && loadedShare.active ? loadedShare.experimentId : undefined,
              );
              setAuthBooting(false);
              return;
            }
          }
        } catch {
          sessionStorage.removeItem(STUDENT_SESSION_KEY);
        }
      }

      // Otherwise wait once for Firebase Auth state (Teacher Admin only)
      const unsub = onAuthStateChanged(auth, async (user) => {
        unsub();
        if (cancelled) return;
        if (!user) {
          setAuthBooting(false);
          return;
        }
        if (sessionRef.current) {
          setAuthBooting(false);
          return;
        }
        try {
          if (sessionStorage.getItem(ROLE_STORAGE_KEY) === 'admin') {
            const check = await verifyExistingTeacher(user);
            if (!cancelled && check.isAdmin) {
              setSession({
                role: 'admin',
                uid: user.uid,
                email: user.email || '',
                displayName: check.name || user.displayName || 'Faculty Admin',
                department: check.department,
                subject: check.subject,
                divisions: check.divisions,
                needsProfileCompletion: check.needsProfileCompletion,
              });
              setPortalView('teacher_dashboard');
            }
          }
        } catch {
          // Fallback cleanly to login portal
        } finally {
          if (!cancelled) setAuthBooting(false);
        }
      });
    };

    void boot();
    return () => {
      cancelled = true;
    };
  }, [hydrateFromVault]);

  // Live guard: if the active share is paused / deleted while the lab is open,
  // block access immediately with the "lab is no more active" screen.
  useEffect(() => {
    const shareCode = assignedShare?.shareCode;
    if (!shareCode) return;
    const unsub = subscribeLabShareByCode(
      shareCode,
      (share) => {
        if (!share || !share.active) {
          setShareBlocked(true);
          setShareError(
            'This lab is no more active. The shared lab link was closed or deleted by your teacher. Ask for a new link.',
          );
          setAssignedShare(null);
          sessionStorage.removeItem(SHARE_CODE_STORAGE_KEY);
        }
      },
      () => {
        // Transient listener error — the boot-time check already ran; keep the lab usable.
      },
    );
    return unsub;
  }, [assignedShare?.shareCode]);

  const flushTelemetry = useCallback(
    (
      nextState: SimulationState,
      logEntry?: {
        actionType: LabActionCategory;
        method: LabActionMethod;
        summary: string;
        details: string;
      } | null,
      immediate = false,
    ) => {
      const activeSession = sessionRef.current;
      if (!activeSession || activeSession.role !== 'student' || !activeSession.erp || !activeSession.studentKey) {
        return;
      }
      // Only a live teacher share marks the REAL virtual lab. Direct ERP login
      // is a practice/experience session and must never store telemetry.
      const share = assignedShareRef.current;
      if (!share || !share.active) return;
      if (syncBlockedRef.current) return;
      const erp = activeSession.erp;
      const studentKey = activeSession.studentKey;
      const counters = getCounters(nextState.experimentId);
      const durationSec = Math.round((Date.now() - counters.startedMs) / 1000);
      setSaveStatus('saving');

      const run = () => {
        const requestId = ++syncRequestIdRef.current;
        const sessionGeneration = sessionGenerationRef.current;
        syncQueueRef.current = syncQueueRef.current
          .then(async () => {
            if (syncBlockedRef.current || sessionGeneration !== sessionGenerationRef.current) return;
            const currentVault: StudentSessionVaultRecord = vaultRef.current ?? {
              studentKey,
              erp,
              completedExperimentIds: [],
              observationsByExp: nextState.observations,
              statsByExp: {},
              updatedAtMs: Date.now(),
            };
            const updatedVault = await syncStudentExperimentAndLog({
              erp,
              studentKey,
              vault: currentVault,
              simState: nextState,
              durationSec,
              dragDropCount: counters.dragDropCount,
              pipetteTransfersCount: counters.pipetteTransfersCount,
              buttonClicksCount: counters.buttonClicksCount,
              logEntry,
            });
            vaultRef.current = updatedVault;
            setVault(updatedVault);
            if (
              requestId === syncRequestIdRef.current &&
              sessionGeneration === sessionGenerationRef.current
            ) {
              setSaveStatus('saved');
            }
          })
          .catch((err) => {
            console.error('Student telemetry sync failed:', err);
            if (sessionGeneration !== sessionGenerationRef.current) return;
            const message = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
            if (message.includes('permission')) {
              syncBlockedRef.current = true;
              setSaveStatus('error');
            } else if (requestId === syncRequestIdRef.current) {
              setSaveStatus('error');
            }
          });
      };

      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }

      if (immediate) {
        run();
      } else {
        syncTimerRef.current = window.setTimeout(run, 1500);
      }
    },
    [getCounters],
  );

  // Continuous physics clock for active flowing burettes, polymer synthesis, electroplating & QD ripening
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSimState((prev) => {
        let changed = false;
        let next = prev;

        if (prev.stopcockOpen && prev.buretteVolumeAdded < 50) {
          const rateMlPerSec = 0.25 + prev.stopcockAngle * 1.45;
          const added = Math.min(50, Number((prev.buretteVolumeAdded + rateMlPerSec * 0.05).toFixed(3)));
          next = { ...next, buretteVolumeAdded: added };
          changed = true;
        }

        if (
          prev.experimentId === 'exp6_phenol_resin' &&
          prev.reactionRunning &&
          prev.hclCatalystAdded &&
          prev.reactionTimeSec < 300
        ) {
          const onBurner = prev.flaskStation === 'burner';
          const dt = onBurner ? 2.4 : 1.5;
          const t = Math.min(300, prev.reactionTimeSec + dt);
          const frac = t / 300;
          const peakDelta = onBurner ? 54.0 : 48.0;
          next = {
            ...next,
            reactionTimeSec: t,
            reactionTempC: 24.5 + peakDelta * Math.sin(frac * Math.PI * 0.68),
            resinYieldGrams: Number((1.87 * Math.pow(frac, 0.85)).toFixed(2)),
            reactionRunning: t < 300,
          };
          changed = true;
        }

        if (
          prev.experimentId === 'exp1_hardness' ||
          prev.experimentId === 'exp2_alkalinity' ||
          prev.experimentId === 'exp3_ph_titration' ||
          prev.experimentId === 'exp5_conductometry'
        ) {
          const heating = prev.flaskStation === 'burner' || prev.sourceBeakerStation === 'burner';
          const targetT = heating ? 64.0 : 24.5;
          if (Math.abs(next.flaskWarmedC - targetT) > 0.08) {
            const stepT = next.flaskWarmedC + (targetT - next.flaskWarmedC) * 0.04;
            next = { ...next, flaskWarmedC: Number(stepT.toFixed(2)) };
            changed = true;
          }
        }

        if (
          prev.experimentId === 'exp9_electroplating' &&
          prev.platingPowerOn &&
          !prev.cathodeOnScale &&
          !prev.cathodeLifted &&
          prev.platingTimeMin < 60
        ) {
          const tMin = Math.min(60, prev.platingTimeMin + 0.15);
          next = { ...next, platingTimeMin: tMin };
          changed = true;
        }

        if (
          prev.experimentId === 'exp10_quantum_dots' &&
          prev.qdStep === 'mixing_precursors' &&
          prev.hornImmersed &&
          prev.qdReactionTimeMin < 30
        ) {
          const tMin = Math.min(30, prev.qdReactionTimeMin + 0.12);
          const props = computeQuantumDotOpticalProps(tMin);
          next = {
            ...next,
            qdReactionTimeMin: tMin,
            qdParticleDiameterNm: props.diameterNm,
            qdEmissionNm: props.emissionNm,
          };
          changed = true;
        }

        return changed ? next : prev;
      });
    }, 50);

    return () => window.clearInterval(timer);
  }, []);

  const lockedExperimentId =
    session?.role === 'student' && assignedShare && assignedShare.active ? assignedShare.experimentId : null;

  // Students may always explore with a direct ERP login, but that is a
  // practice/experience session — only an active share records real data.
  const practiceMode = session?.role === 'student' && (!assignedShare || !assignedShare.active);

  const handleSelectExperiment = useCallback(
    (id: ExperimentId) => {
      const share = assignedShareRef.current;
      if (sessionRef.current?.role === 'student' && share && share.active && id !== share.experimentId) {
        return;
      }
      getCounters(id);
      setCompleteOpen(false);
      setSimState((prev) => {
        const next = {
          ...createInitialSimulationState(id),
          observations: prev.observations,
        };
        flushTelemetry(
          next,
          {
            actionType: 'console_button',
            method: 'console_ui',
            summary: `Opened experiment ${id}`,
            details: 'Selected from laboratory navigation',
          },
          true,
        );
        return next;
      });
    },
    [flushTelemetry, getCounters],
  );

  const handleReset = useCallback(() => {
    setCompleteOpen(false);
    setSimState((prev) => {
      const next = {
        ...createInitialSimulationState(prev.experimentId),
        observations: {
          ...prev.observations,
          [prev.experimentId]: [],
        },
      };
      flushTelemetry(
        next,
        {
          actionType: 'console_button',
          method: 'console_ui',
          summary: `Reset ${prev.experimentId} apparatus and cleared trial table`,
          details: 'Bench reset',
        },
        true,
      );
      return next;
    });
  }, [flushTelemetry]);

  const handleLabAction = useCallback(
    (action: LabAction) => {
      const prevSnapshot = simStateRef.current;
      const described = describeThreeDLabAction(action, prevSnapshot);
      if (described) {
        const c = getCounters(prevSnapshot.experimentId);
        if (described.actionType === 'pipette') {
          c.pipetteTransfersCount += 1;
        } else {
          c.dragDropCount += 1;
        }
      }

      setSimState((prev) => {
        const preset = SAMPLE_PRESETS[prev.samplePresetIndex] ?? SAMPLE_PRESETS[0];
        let next = prev;

        if (action.type === 'set_stopcock_angle') {
          next = {
            ...prev,
            stopcockOpen: action.open,
            stopcockAngle: action.open ? Math.max(0.15, action.angle) : 0,
          };
        } else if (action.type === 'set_stirrer_rpm') {
          next = { ...prev, stirrerRpm: action.rpm };
        } else if (action.type === 'set_filter_nm') {
          next = { ...prev, selectedFilterNm: action.nm };
        } else if (action.type === 'set_voltage') {
          next = { ...prev, platingVoltageV: action.voltage };
        } else if (action.type === 'set_electrode_immersed') {
          if (prev.electrodeImmersed !== action.immersed) {
            next = { ...prev, electrodeImmersed: action.immersed };
          }
        } else if (action.type === 'set_horn_immersed') {
          const nextStep =
            action.immersed && prev.tePrecursorAdded && prev.cdPrecursorAdded && prev.qdStep !== 'centrifuging'
              ? 'mixing_precursors'
              : action.immersed && prev.tePrecursorAdded && prev.qdStep === 'idle'
              ? 'sonicating_te'
              : prev.qdStep;
          next = { ...prev, hornImmersed: action.immersed, qdStep: nextStep };
        } else if (action.type === 'stir_stroke') {
          const dt = Math.min(8, action.amount * 3.8);
          const t = Math.min(300, prev.reactionTimeSec + dt);
          const frac = t / 300;
          const canReact = prev.aceticAdded || prev.formalinAdded || prev.hclCatalystAdded;
          if (!canReact) {
            next = { ...prev, manualStirCount: prev.manualStirCount + 1 };
          } else {
            next = {
              ...prev,
              manualStirCount: prev.manualStirCount + 1,
              reactionTimeSec: prev.hclCatalystAdded ? t : Math.min(45, t),
              reactionTempC: prev.hclCatalystAdded
                ? 24.5 + 48.0 * Math.sin(frac * Math.PI * 0.68)
                : prev.reactionTempC,
              resinYieldGrams: prev.hclCatalystAdded ? Number((1.87 * Math.pow(frac, 0.85)).toFixed(2)) : 0,
            };
          }
        } else if (action.type === 'set_cuvette_inserted') {
          next = {
            ...prev,
            cuvetteInserted: action.inserted,
            cuvetteLidOpen: action.inserted ? prev.cuvetteLidOpen : true,
          };
        } else if (action.type === 'place_cathode') {
          next = {
            ...prev,
            cathodeOnScale: action.onScale,
            cathodeLifted: false,
            platingPowerOn: action.onScale ? false : prev.platingPowerOn,
          };
        } else if (action.type === 'set_cathode_lifted') {
          next = {
            ...prev,
            cathodeLifted: action.lifted,
            cathodeOnScale: action.lifted ? false : prev.cathodeOnScale,
            platingPowerOn: action.lifted ? false : prev.platingPowerOn,
          };
        } else if (action.type === 'set_crucible_lid') {
          next = { ...prev, crucibleLidOn: action.on };
        } else if (action.type === 'place_crucible') {
          if (action.location === 'furnace') {
            if (!prev.coalSampleAdded) {
              next = { ...prev, crucibleLocation: 'furnace', chamberTempC: 110, coalStage: 'oven_110' };
            } else if (prev.crucibleLidOn) {
              const w3 = prev.coalMassW3 ?? Number((25.5 - preset.coalMoisturePct / 100).toFixed(4));
              const w4 = Number((w3 - preset.coalVmPct / 100).toFixed(4));
              next = {
                ...prev,
                crucibleLocation: 'furnace',
                coalStage: 'furnace_920',
                chamberTempC: 920,
                coalMassW3: w3,
                coalMassW4: w4,
                crucibleCurrentMassG: w4,
              };
            } else if (prev.coalStage === 'initial') {
              const w3 = Number((25.5 - preset.coalMoisturePct / 100).toFixed(4));
              next = {
                ...prev,
                crucibleLocation: 'oven',
                coalStage: 'oven_110',
                chamberTempC: 110,
                coalMassW3: w3,
                crucibleCurrentMassG: w3,
              };
            } else {
              const w3 = prev.coalMassW3 ?? Number((25.5 - preset.coalMoisturePct / 100).toFixed(4));
              const w4 = prev.coalMassW4 ?? Number((w3 - preset.coalVmPct / 100).toFixed(4));
              const w5 = Number((24.5 + preset.coalAshPct / 100).toFixed(4));
              next = {
                ...prev,
                crucibleLocation: 'furnace',
                coalStage: 'furnace_750',
                chamberTempC: 750,
                coalMassW3: w3,
                coalMassW4: w4,
                coalMassW5: w5,
                crucibleCurrentMassG: w5,
              };
            }
          } else if (action.location === 'desiccator') {
            next = { ...prev, crucibleLocation: 'desiccator', chamberTempC: 25 };
          } else {
            const finalMass =
              prev.coalMassW5 ??
              prev.coalMassW4 ??
              prev.coalMassW3 ??
              (prev.coalSampleAdded ? prev.coalMassW2 : prev.coalMassW1);
            next = {
              ...prev,
              crucibleLocation: 'balance',
              chamberTempC: 25,
              coalStage: prev.coalMassW5 ? 'complete' : prev.coalStage,
              crucibleCurrentMassG: finalMass,
            };
          }
        } else if (action.type === 'place_flask_station') {
          next = {
            ...prev,
            flaskStation: action.station,
            stopcockOpen: action.station === 'stirrer' ? prev.stopcockOpen : false,
            pipetteLocation:
              action.station !== 'stirrer' && prev.pipetteLocation === 'flask' ? 'stand' : prev.pipetteLocation,
          };
        } else if (action.type === 'place_source_beaker_station') {
          next = { ...prev, sourceBeakerStation: action.station };
        } else if (action.type === 'dock_pipette') {
          next = { ...prev, pipetteLocation: action.location };
        } else if (action.type === 'pipette_draw') {
          const delta = action.volumeMl - prev.pipetteVolumeMl;
          const nextBeakerMl = Math.max(0, Math.min(50, Number((prev.sourceBeakerVolumeMl - delta).toFixed(2))));
          next = {
            ...prev,
            pipetteLocation: 'beaker',
            pipetteVolumeMl: action.volumeMl,
            sourceBeakerVolumeMl: nextBeakerMl,
          };
        } else if (action.type === 'pipette_dispense') {
          const nextFlaskMl = Math.min(50, Number((prev.flaskSampleVolumeMl + action.deltaDispensedMl).toFixed(2)));
          next = {
            ...prev,
            pipetteLocation: 'flask',
            pipetteVolumeMl: action.volumeMl,
            flaskSampleVolumeMl: nextFlaskMl,
            sampleAdded: prev.sampleAdded || nextFlaskMl >= 1.0,
          };
        } else if (action.type === 'trigger') {
          const targetId = action.targetId;
          if (targetId === 'burette_stopcock') {
            const opening = !prev.stopcockOpen;
            next = {
              ...prev,
              stopcockOpen: opening,
              stopcockAngle: opening && prev.stopcockAngle < 0.2 ? 0.5 : prev.stopcockAngle,
            };
          } else if (targetId === 'stirrer_knob') {
            const nextRpm = prev.stirrerRpm === 0 ? 240 : prev.stirrerRpm < 500 ? 600 : 0;
            next = { ...prev, stirrerRpm: nextRpm };
          } else if (targetId === 'add_sample') {
            next = {
              ...prev,
              sampleAdded: true,
              flaskSampleVolumeMl: Math.max(prev.flaskSampleVolumeMl, 10.0),
            };
          } else if (targetId === 'add_buffer') {
            next = { ...prev, bufferAdded: true };
          } else if (targetId === 'add_indicator') {
            next = { ...prev, indicatorAdded: true };
          } else if (targetId === 'add_second_indicator') {
            next = { ...prev, secondIndicatorAdded: true };
          } else if (targetId === 'ph_calibrate') {
            next = { ...prev, phCalibrated: true };
          } else if (targetId === 'colorimeter_lid') {
            next = { ...prev, cuvetteLidOpen: !prev.cuvetteLidOpen };
          } else if (targetId === 'colorimeter_cal') {
            next = { ...prev, zeroAdjusted: true, transmittanceCalibrated: true };
          } else if (targetId === 'colorimeter_filter') {
            const idx = COLORIMETER_FILTERS_NM.indexOf(prev.selectedFilterNm);
            const nextNm = COLORIMETER_FILTERS_NM[(idx + 1) % COLORIMETER_FILTERS_NM.length];
            next = { ...prev, selectedFilterNm: nextNm };
          } else if (targetId.startsWith('colorimeter_flask_')) {
            const idx = Number(targetId.replace('colorimeter_flask_', ''));
            next = { ...prev, selectedFlaskIndex: idx, cuvetteInserted: true };
          } else if (targetId === 'add_acetic') {
            next = { ...prev, aceticAdded: true };
          } else if (targetId === 'add_formalin') {
            next = { ...prev, formalinAdded: true };
          } else if (targetId === 'add_hcl') {
            next = { ...prev, aceticAdded: true, formalinAdded: true, hclCatalystAdded: true, reactionRunning: true };
          } else if (targetId === 'add_coal_sample') {
            next = { ...prev, coalSampleAdded: true, crucibleCurrentMassG: prev.coalMassW2 };
          } else if (targetId === 'furnace_door') {
            next = { ...prev, furnaceDoorOpen: !prev.furnaceDoorOpen };
          } else if (targetId === 'plating_power') {
            next = {
              ...prev,
              cathodeOnScale: false,
              cathodeLifted: false,
              platingPowerOn: !prev.platingPowerOn,
            };
          } else if (targetId === 'select_copper_bath') {
            next = {
              ...prev,
              platingMetal: 'copper',
              platingTimeMin: 0,
              platingPowerOn: false,
              cathodeLifted: false,
            };
          } else if (targetId === 'select_zinc_bath') {
            next = {
              ...prev,
              platingMetal: 'zinc',
              platingTimeMin: 0,
              platingPowerOn: false,
              cathodeLifted: false,
            };
          } else if (targetId === 'add_te_precursor') {
            next = {
              ...prev,
              tePrecursorAdded: true,
              qdStep: prev.cdPrecursorAdded ? 'mixing_precursors' : 'sonicating_te',
              qdReactionTimeMin: Math.max(4, prev.qdReactionTimeMin),
            };
          } else if (targetId === 'add_cd_precursor') {
            next = {
              ...prev,
              tePrecursorAdded: true,
              cdPrecursorAdded: true,
              hornImmersed: true,
              qdCentrifugeRpm: 0,
              qdStep: 'mixing_precursors',
            };
          } else if (targetId === 'qd_uv_toggle') {
            next = { ...prev, qdUvLampOn: !prev.qdUvLampOn };
          } else if (targetId === 'qd_centrifuge_toggle') {
            const spinning = prev.qdCentrifugeRpm > 0;
            next = {
              ...prev,
              centrifugeTubeLoaded: true,
              qdCentrifugeRpm: spinning ? 0 : 5000,
              qdStep: spinning ? 'uv_inspect' : 'centrifuging',
            };
          }
        }

        if (next !== prev && described) {
          flushTelemetry(next, described, false);
        }
        return next;
      });
    },
    [flushTelemetry, getCounters],
  );

  const handleConsoleUpdate = useCallback(
    (updater: (prev: SimulationState) => SimulationState) => {
      setSimState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;

        let summary: string | null = null;
        let details = `Console interaction in ${prev.experimentId}`;

        if (!prev.sampleAdded && next.sampleAdded) {
          summary = `Added sample to flask via Console UI (${next.flaskSampleVolumeMl.toFixed(1)} mL)`;
        } else if (!prev.bufferAdded && next.bufferAdded) {
          summary = 'Added pH 10 NH₄Cl-NH₄OH buffer via Console button';
        } else if (!prev.indicatorAdded && next.indicatorAdded) {
          summary = 'Added indicator drops via Console button';
        } else if (!prev.secondIndicatorAdded && next.secondIndicatorAdded) {
          summary = 'Added Methyl Orange indicator via Console button';
        } else if (prev.stopcockOpen !== next.stopcockOpen) {
          summary = next.stopcockOpen
            ? `Opened burette stopcock from Console (${next.buretteVolumeAdded.toFixed(2)} mL)`
            : `Closed burette stopcock at ${next.buretteVolumeAdded.toFixed(2)} mL`;
        } else if (next.buretteVolumeAdded !== prev.buretteVolumeAdded) {
          const diff = Number((next.buretteVolumeAdded - prev.buretteVolumeAdded).toFixed(2));
          summary = `Dosed +${diff} mL titrant from Console (Total ${next.buretteVolumeAdded.toFixed(2)} mL)`;
        } else if (prev.phCalibrated !== next.phCalibrated && next.phCalibrated) {
          summary = 'Calibrated digital pH meter (pH 4.00 / 7.00)';
        } else if (prev.electrodeImmersed !== next.electrodeImmersed) {
          summary = next.electrodeImmersed ? 'Immersed probe electrode via Console' : 'Lifted probe electrode via Console';
        } else if (prev.transmittanceCalibrated !== next.transmittanceCalibrated && next.transmittanceCalibrated) {
          summary = 'Calibrated Colorimeter Zero / 100%T';
        } else if (prev.selectedFlaskIndex !== next.selectedFlaskIndex) {
          summary = `Selected ${COLORIMETER_FLASKS[next.selectedFlaskIndex]?.label ?? 'Flask'} on Console`;
        } else if (prev.selectedFilterNm !== next.selectedFilterNm) {
          summary = `Switched optical filter to ${next.selectedFilterNm} nm`;
        } else if (prev.coalStage !== next.coalStage) {
          summary = `Executed Coal Analysis thermal stage: ${next.coalStage} (${next.chamberTempC} °C)`;
          details = `Crucible mass: ${next.crucibleCurrentMassG.toFixed(4)} g`;
        } else if (prev.platingPowerOn !== next.platingPowerOn) {
          summary = next.platingPowerOn ? 'Turned DC Plating Supply ON' : 'Turned DC Plating Supply OFF';
        } else if (prev.qdStep !== next.qdStep || prev.qdUvLampOn !== next.qdUvLampOn) {
          summary = `Updated Quantum Dot synthesis (${next.qdStep}, UV ${next.qdUvLampOn ? 'ON' : 'OFF'})`;
        } else if (prev.selectedMolecule !== next.selectedMolecule) {
          summary = `Inspected 3D molecule: ${next.selectedMolecule}`;
        }

        if (summary) {
          const c = getCounters(next.experimentId);
          c.buttonClicksCount += 1;
          flushTelemetry(
            next,
            {
              actionType: 'console_button',
              method: 'console_ui',
              summary,
              details,
            },
            false,
          );
        }
        return next;
      });
    },
    [flushTelemetry, getCounters],
  );

  const handleRecordObservation = useCallback(() => {
    setSimState((prev) => {
      const id = prev.experimentId;
      const existing = prev.observations[id] ?? [];
      let newRow: Record<string, string | number> | null = null;
      let readingText = '';

      if (id === 'exp1_hardness') {
        if (!isExp1EndpointReading(prev)) return prev;
        const vol = Number(prev.buretteVolumeAdded.toFixed(2));
        newRow = { part: prev.exp1Part, initialReading: 0, volume: vol };
        readingText = `Part ${prev.exp1Part}: FBR = ${vol.toFixed(2)} mL EDTA`;
      } else if (id === 'exp2_alkalinity') {
        const vol = Number(prev.buretteVolumeAdded.toFixed(2));
        const kind = prev.secondIndicatorAdded ? 'Methyl Orange [M]' : 'Phenolphthalein [P]';
        newRow = { type: kind, volume: vol };
        readingText = `${kind} endpoint = ${vol.toFixed(2)} mL HCl`;
      } else if (id === 'exp3_ph_titration') {
        const vol = Number(prev.buretteVolumeAdded.toFixed(2));
        const ph = Number(computeExp3Ph(prev.buretteVolumeAdded, prev.samplePresetIndex).toFixed(2));
        newRow = { volume: vol, ph };
        readingText = `NaOH = ${vol.toFixed(2)} mL -> pH ${ph.toFixed(2)}`;
      } else if (id === 'exp4_colorimetry') {
        const flask = COLORIMETER_FLASKS[prev.selectedFlaskIndex] ?? COLORIMETER_FLASKS[0];
        const { absorbance } = computeColorimeterReadings(prev);
        const abs = Number(absorbance.toFixed(3));
        newRow = { flask: flask.label, nm: prev.selectedFilterNm, abs };
        readingText = `${flask.label} @ ${prev.selectedFilterNm} nm -> Abs ${abs.toFixed(3)}`;
      } else if (id === 'exp5_conductometry') {
        const vol = Number(prev.buretteVolumeAdded.toFixed(1));
        const cond = Number(computeExp5Conductance(prev.buretteVolumeAdded, prev.samplePresetIndex).toFixed(2));
        newRow = { volume: vol, conductance: cond };
        readingText = `NaOH = ${vol.toFixed(1)} mL -> ${cond.toFixed(2)} mS`;
      } else if (id === 'exp8_coal_proximate') {
        if (!prev.coalSampleAdded) return prev;
        const stageLabel =
          prev.coalStage === 'initial'
            ? 'Weighing (W₂)'
            : prev.coalStage === 'oven_110'
            ? 'Moisture (W₃)'
            : prev.coalStage === 'furnace_920'
            ? 'Volatile Matter (W₄)'
            : prev.coalStage === 'furnace_750'
            ? 'Ash (W₅)'
            : 'Final';
        newRow = {
          stage: stageLabel,
          tempC: prev.chamberTempC,
          massG: Number(prev.crucibleCurrentMassG.toFixed(4)),
        };
        readingText = `${stageLabel}: ${prev.crucibleCurrentMassG.toFixed(4)} g @ ${prev.chamberTempC} °C`;
      } else if (id === 'exp9_electroplating') {
        const stats = computeElectroplatingStats(prev);
        newRow = {
          timeMin: Number(prev.platingTimeMin.toFixed(1)),
          voltageV: prev.platingVoltageV,
          currentA: Number(stats.currentA.toFixed(3)),
          massG: Number((prev.initialCathodeMassG + stats.depositedMassG).toFixed(4)),
        };
        readingText = `t=${prev.platingTimeMin.toFixed(1)} min, I=${stats.currentA.toFixed(3)} A, Δm=${stats.depositedMassG.toFixed(4)} g`;
      } else if (id === 'exp10_quantum_dots') {
        const qd = computeQuantumDotOpticalProps(prev.qdReactionTimeMin ?? 0);
        newRow = {
          step: prev.qdStep,
          diameterNm: Number(qd.diameterNm.toFixed(2)),
          emissionNm: Math.round(qd.emissionNm),
        };
        readingText = `${prev.qdStep}: ${qd.diameterNm.toFixed(2)} nm, λ=${Math.round(qd.emissionNm)} nm`;
      }

      if (!newRow) return prev;
      const next: SimulationState = {
        ...prev,
        observations: {
          ...prev.observations,
          [id]: [...existing, { id: `${Date.now()}_${existing.length}`, values: newRow }],
        },
      };

      const c = getCounters(id);
      c.buttonClicksCount += 1;
      flushTelemetry(
        next,
        {
          actionType: 'reading_recorded',
          method: 'console_ui',
          summary: `Recorded observation #${existing.length + 1}: ${readingText}`,
          details: `Total readings in ${id}: ${existing.length + 1}`,
        },
        true,
      );
      return next;
    });
  }, [flushTelemetry, getCounters]);

  const handleAutoPopulateDemo = useCallback(() => {
    setSimState((prev) => {
      const id = prev.experimentId;
      const preset = SAMPLE_PRESETS[prev.samplePresetIndex] ?? SAMPLE_PRESETS[0];
      let next = prev;

      if (id === 'exp1_hardness') {
        const vStd = getExp1EquivalenceMl({ ...prev, exp1Part: 'standardization' });
        const vSmp = getExp1EquivalenceMl({ ...prev, exp1Part: 'sample' });
        next = {
          ...prev,
          sampleAdded: true,
          flaskSampleVolumeMl: 10.0,
          bufferAdded: true,
          indicatorAdded: true,
          observations: {
            ...prev.observations,
            exp1_hardness: [
              { id: 'd1', values: { part: 'standardization', volume: vStd } },
              { id: 'd2', values: { part: 'sample', volume: vSmp } },
            ],
          },
        };
      } else if (id === 'exp2_alkalinity') {
        const { v1, v2 } = getExp2Endpoints(prev);
        next = {
          ...prev,
          sampleAdded: true,
          flaskSampleVolumeMl: 10.0,
          indicatorAdded: true,
          observations: {
            ...prev.observations,
            exp2_alkalinity: [
              { id: 'd1', values: { type: 'Phenolphthalein [P]', volume: v1 } },
              { id: 'd2', values: { type: 'Methyl Orange [M]', volume: v2 } },
            ],
          },
        };
      } else if (id === 'exp3_ph_titration') {
        const rows = Array.from({ length: 19 }, (_, i) => ({
          id: `ph_${i}`,
          values: { volume: i, ph: Number(computeExp3Ph(i, prev.samplePresetIndex).toFixed(2)) },
        }));
        next = {
          ...prev,
          electrodeImmersed: true,
          phCalibrated: true,
          observations: { ...prev.observations, exp3_ph_titration: rows },
        };
      } else if (id === 'exp4_colorimetry') {
        const rows = COLORIMETER_FLASKS.slice(1).map((f, i) => {
          const { absorbance } = computeColorimeterReadings({
            ...prev,
            selectedFlaskIndex: f.index,
            selectedFilterNm: 620,
            cuvetteInserted: true,
            transmittanceCalibrated: true,
          });
          return {
            id: `col_${i}`,
            values: { flask: f.label, nm: 620, abs: Number(absorbance.toFixed(3)) },
          };
        });
        next = { ...prev, observations: { ...prev.observations, exp4_colorimetry: rows } };
      } else if (id === 'exp5_conductometry') {
        const rows = Array.from({ length: 26 }, (_, i) => ({
          id: `cond_${i}`,
          values: {
            volume: i,
            conductance: Number(computeExp5Conductance(i, prev.samplePresetIndex).toFixed(2)),
          },
        }));
        next = {
          ...prev,
          electrodeImmersed: true,
          observations: { ...prev.observations, exp5_conductometry: rows },
        };
      } else if (id === 'exp8_coal_proximate') {
        const w3 = Number((25.5 - preset.coalMoisturePct / 100).toFixed(4));
        const w4 = Number((w3 - preset.coalVmPct / 100).toFixed(4));
        const w5 = Number((24.5 + preset.coalAshPct / 100).toFixed(4));
        next = {
          ...prev,
          coalSampleAdded: true,
          coalStage: 'complete',
          crucibleLocation: 'balance',
          coalMassW3: w3,
          coalMassW4: w4,
          coalMassW5: w5,
          crucibleCurrentMassG: w5,
        };
      }

      if (next !== prev) {
        const c = getCounters(id);
        c.buttonClicksCount += 1;
        flushTelemetry(
          next,
          {
            actionType: 'console_button',
            method: 'console_ui',
            summary: `Loaded manual trial dataset for ${id}`,
            details: `Auto-populated reference trial table`,
          },
          true,
        );
      }
      return next;
    });
  }, [flushTelemetry, getCounters]);

  const handleStudentAuthenticated = (nextSession: AuthSession, vault: StudentSessionVaultRecord) => {
    sessionGenerationRef.current += 1;
    syncBlockedRef.current = false;
    setSaveStatus('idle');
    setSession(nextSession);
    sessionStorage.setItem(ROLE_STORAGE_KEY, 'student');
    sessionStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(nextSession));
    setPortalView('lab');

    const share = assignedShareRef.current;
    const targetExpId = share && share.active ? share.experimentId : undefined;
    hydrateFromVault(vault, targetExpId);
  };

  const handleAdminAuthenticated = (nextSession: AuthSession) => {
    setSession(nextSession);
    sessionStorage.setItem(ROLE_STORAGE_KEY, 'admin');
    sessionStorage.removeItem(STUDENT_SESSION_KEY);
    setPortalView('teacher_dashboard');
    getCounters(simStateRef.current.experimentId);
  };

  const handleSignOut = async () => {
    sessionGenerationRef.current += 1;
    syncBlockedRef.current = false;
    setSaveStatus('idle');
    sessionStorage.removeItem(ROLE_STORAGE_KEY);
    sessionStorage.removeItem(STUDENT_SESSION_KEY);
    vaultRef.current = null;
    setVault(null);
    setPortalView('lab');
    if (session?.role === 'admin') {
      try {
        await signOut(auth);
      } catch {
        // Ignore signOut cleanup failure
      }
    }
    setSession(null);
  };

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  // Close the lab and route the student to their profile dashboard.
  const handleEndLab = () => {
    setCompleteOpen(false);
    setPortalView(session?.role === 'admin' ? 'teacher_dashboard' : 'student_dashboard');
  };

  // Leave the "lab is no more active" gate and drop back to the sign-in portal
  // so the student can continue on their own in practice mode.
  const exitInactiveLab = () => {
    sessionGenerationRef.current += 1;
    syncBlockedRef.current = false;
    vaultRef.current = null;
    setVault(null);
    sessionStorage.removeItem(SHARE_CODE_STORAGE_KEY);
    if (session?.role !== 'admin') {
      sessionStorage.removeItem(ROLE_STORAGE_KEY);
      sessionStorage.removeItem(STUDENT_SESSION_KEY);
      setSession(null);
    }
    setAssignedShare(null);
    setShareBlocked(false);
    setShareError(null);
  };

  if (authBooting) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-sm font-mono">
        Initializing PCCOER Virtual Chemistry Lab...
      </div>
    );
  }

  if (shareBlocked) {
    return (
      <div className="lab-shell h-screen w-screen flex flex-col overflow-hidden text-slate-900 dark:text-slate-100">
        <header className="h-14 px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shrink-0">
          <span className="text-base font-bold tracking-tight">PCCOER Virtual Chemistry Lab</span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Light or Dark Theme"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{theme === 'dark' ? 'Daylight Lab' : 'Obsidian Dark'}</span>
          </button>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="animate-fade-in-up w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4 shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/50">
              <FlaskConical className="h-7 w-7 text-rose-600 dark:text-rose-400" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">This lab is no more active</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {shareError ??
                'The shared lab link was closed or deleted by your teacher. Ask them for a new link to continue.'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              You can still explore the bench in practice mode — practice sessions are not recorded against your ERP.
            </p>
            <button
              type="button"
              onClick={exitInactiveLab}
              className="w-full rounded-md bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold py-2.5 transition-colors cursor-pointer"
            >
              Continue in Practice Mode
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (!session) {
    return (
      <AuthPortal
        theme={theme}
        assignedShare={assignedShare}
        shareError={shareError}
        onToggleTheme={toggleTheme}
        onStudentAuthenticated={handleStudentAuthenticated}
        onAdminAuthenticated={handleAdminAuthenticated}
      />
    );
  }

  const activeCounters = getCounters(simState.experimentId);
  const readingsCount = (simState.observations[simState.experimentId] ?? []).length;
  const benchDurationSec = Math.max(
    Number(vault?.statsByExp[simState.experimentId]?.durationSec ?? 0),
    Math.round((Date.now() - activeCounters.startedMs) / 1000),
  );

  return (
    <div className="lab-shell h-screen w-screen flex flex-col overflow-hidden text-slate-900 dark:text-slate-100">
      <TopBar
        experimentId={simState.experimentId}
        lockedExperimentId={lockedExperimentId}
        practiceMode={practiceMode}
        activeTab={activeTab}
        consoleOpen={consoleOpen}
        session={session}
        activePortalView={portalView}
        theme={theme}
        onSelectExperiment={handleSelectExperiment}
        onSelectTab={setActiveTab}
        onToggleConsole={() => setConsoleOpen((o) => !o)}
        onSwitchPortalView={(view) => {
          if (view === 'manual') setManualTargetExp(simState.experimentId);
          setPortalView(view);
        }}
        onToggleTheme={toggleTheme}
        onSignOut={handleSignOut}
        onReset={handleReset}
      />

      {portalView === 'teacher_dashboard' && session.role === 'admin' ? (
        <TeacherDashboard
          teacherSession={session}
          onUpdateTeacherSession={(partial) =>
            setSession((prev) => (prev ? { ...prev, ...partial } : prev))
          }
          onOpenLabBench={() => setPortalView('lab')}
          onOpenManual={() => {
            setManualTargetExp(simState.experimentId);
            setPortalView('manual');
          }}
          adminUid={session.uid}
        />
      ) : portalView === 'student_dashboard' && session.role === 'student' ? (
        <StudentDashboard
          session={session}
          vault={vault}
          practiceMode={practiceMode}
          assignedShare={assignedShare}
          onOpenLab={(expId) => {
            if (expId) handleSelectExperiment(expId);
            setPortalView('lab');
          }}
          onOpenManual={(expId) => {
            setManualTargetExp(expId ?? simState.experimentId);
            setPortalView('manual');
          }}
        />
      ) : portalView === 'manual' ? (
        <ManualBookView
          initialExperimentId={manualTargetExp ?? simState.experimentId}
          lockedExperimentId={lockedExperimentId}
          completedExperimentIds={vault?.completedExperimentIds ?? []}
          onOpenBench={(expId) => {
            handleSelectExperiment(expId);
            setPortalView('lab');
          }}
        />
      ) : (
        <>
          <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
            <div className="flex-1 min-w-0 min-h-[320px] h-full">
              <LabViewport simState={simState} theme={theme} onLabAction={handleLabAction} />
            </div>

            {consoleOpen && (
              <InstrumentConsole
                simState={simState}
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                onUpdate={handleConsoleUpdate}
                onRecordObservation={handleRecordObservation}
                onAutoPopulateDemo={handleAutoPopulateDemo}
                onOpenFullManual={() => {
                  setManualTargetExp(simState.experimentId);
                  setPortalView('manual');
                }}
                saveStatus={saveStatus}
                practiceMode={practiceMode}
                onSignOut={handleSignOut}
                onEndLab={() => setCompleteOpen(true)}
              />
            )}
          </main>

          {completeOpen && (
            <LabCompleteOverlay
              simState={simState}
              practiceMode={practiceMode}
              assignedShare={assignedShare}
              saveStatus={saveStatus}
              readingsCount={readingsCount}
              durationSec={benchDurationSec}
              onKeepExploring={() => setCompleteOpen(false)}
              onReset={handleReset}
              onEndLab={handleEndLab}
            />
          )}
        </>
      )}
    </div>
  );
}
