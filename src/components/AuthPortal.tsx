import { signInWithPopup, signOut } from 'firebase/auth';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import { auth, googleProvider } from '../firebase';
import {
  loginStudentWithErpPassword,
  registerNewTeacherWithProfile,
  verifyExistingTeacher,
  verifyTeacherSecretCode,
} from '../services/labPersistence';
import {
  AuthSession,
  LabShareLinkRecord,
  SectionCode,
  StudentSessionVaultRecord,
  ThemeMode,
} from '../types/portal';
import { DEPARTMENTS, parseErp, SECTIONS, TEACHER_SUBJECTS } from '../utils/erp';

interface AuthPortalProps {
  theme: ThemeMode;
  assignedShare: LabShareLinkRecord | null;
  shareError: string | null;
  onToggleTheme: () => void;
  onStudentAuthenticated: (session: AuthSession, vault: StudentSessionVaultRecord) => void;
  onAdminAuthenticated: (session: AuthSession) => void;
}

export function AuthPortal({
  theme,
  assignedShare,
  shareError,
  onToggleTheme,
  onStudentAuthenticated,
  onAdminAuthenticated,
}: AuthPortalProps) {
  const [loginMode, setLoginMode] = useState<'student' | 'admin'>('student');
  const [adminSubMode, setAdminSubMode] = useState<'signin' | 'register'>('signin');

  // Student Login State
  const [erpInput, setErpInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Teacher Profile Creation State
  const [teacherName, setTeacherName] = useState('');
  const [teacherSubject, setTeacherSubject] = useState<string>(TEACHER_SUBJECTS[0]);
  const [teacherDepartment, setTeacherDepartment] = useState('CO');
  const [teacherDivisions, setTeacherDivisions] = useState<SectionCode[]>(['A']);
  const [secretCode, setSecretCode] = useState('');
  const [showSecretCode, setShowSecretCode] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggleDivision = (div: SectionCode) => {
    setErrorMsg(null);
    setTeacherDivisions((prev) =>
      prev.includes(div) ? (prev.length > 1 ? prev.filter((d) => d !== div) : prev) : [...prev, div],
    );
  };

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = parseErp(erpInput);
    if (!parsed.valid || !passwordInput.trim()) {
      setErrorMsg('Please enter a valid ERP number and password.');
      return;
    }

    setLoading(true);
    try {
      const { session, vault } = await loginStudentWithErpPassword(parsed.erp, passwordInput);
      if (
        assignedShare &&
        assignedShare.active &&
        assignedShare.restrictedSection !== 'ALL' &&
        session.section !== assignedShare.restrictedSection
      ) {
        throw new Error(
          `This shared practical link is restricted to Division ${assignedShare.restrictedSection}.`,
        );
      }
      onStudentAuthenticated(session, vault);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in. Check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSignIn = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified) {
        await signOut(auth);
        throw new Error('A verified Google email address is required for faculty access.');
      }
      const adminCheck = await verifyExistingTeacher(cred.user);
      if (!adminCheck.isAdmin) {
        await signOut(auth);
        throw new Error(
          'No teacher profile found for this Google account. Switch to Create Teacher Account to register with your faculty code.',
        );
      }
      onAdminAuthenticated({
        role: 'admin',
        uid: cred.user.uid,
        email: cred.user.email || '',
        displayName: adminCheck.name || cred.user.displayName || 'Faculty Admin',
        department: adminCheck.department,
        subject: adminCheck.subject,
        divisions: adminCheck.divisions,
        needsProfileCompletion: adminCheck.needsProfileCompletion,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to verify Teacher Admin credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!teacherName.trim()) {
      setErrorMsg('Please enter your full name to create your teacher profile.');
      return;
    }
    if (!teacherSubject.trim()) {
      setErrorMsg('Please specify the subject you teach.');
      return;
    }
    if (teacherDivisions.length === 0) {
      setErrorMsg('Select at least one division (A–J) that you teach.');
      return;
    }
    if (!secretCode.trim()) {
      setErrorMsg('Enter the faculty registration secret code.');
      return;
    }

    setLoading(true);
    try {
      const codeOk = await verifyTeacherSecretCode(secretCode);
      if (!codeOk) {
        throw new Error('Invalid faculty registration secret code. Access was not granted.');
      }
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified) {
        await signOut(auth);
        throw new Error('A verified Google email address is required.');
      }
      try {
        const created = await registerNewTeacherWithProfile({
          user: cred.user,
          name: teacherName,
          subject: teacherSubject,
          divisions: teacherDivisions,
          department: teacherDepartment,
          secretCode,
        });
        onAdminAuthenticated({
          role: 'admin',
          uid: created.uid,
          email: cred.user.email || '',
          displayName: created.name,
          department: created.department,
          subject: created.subject,
          divisions: created.divisions,
          needsProfileCompletion: false,
        });
      } catch (regErr) {
        await signOut(auth).catch(() => undefined);
        throw regErr;
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete teacher registration.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-dvh min-h-0 w-full overflow-y-auto overscroll-y-contain touch-pan-y bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="h-14 px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
            PCCOER Virtual Chemistry Lab
          </span>
          <span className="hidden sm:inline text-xs font-mono text-slate-400 dark:text-slate-500">
            · PCET Applied Sciences & Engineering Portal
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle Light or Dark Theme"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          <span>{theme === 'dark' ? 'Daylight Lab' : 'Obsidian Dark'}</span>
        </button>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left PCCOER Campus Showcase */}
        <section className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
          <div className="w-full aspect-[400/198] bg-slate-100 dark:bg-slate-900 overflow-hidden">
            <img
              src="/assets/aistudio/image_500dbbc6.png"
              alt="Pimpri Chinchwad College of Engineering & Research (PCCOER), Ravet, Pune Campus"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="p-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-mono uppercase tracking-widest text-sky-700 dark:text-sky-400">
                PCCOER Ravet · Engineering Chemistry Virtual Workbench
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
                Hands-on 3D Analytical Glassware & Division-Wise ERP Assessment
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Perform Engineering Chemistry experiments with interactive 3D glassware, volumetric pipettes, and calibrated digital instruments linked directly to your student ERP record.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5">
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">ACADEMIC SCOPE</div>
                <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">Divisions A – J</div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5">
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">APPARATUS</div>
                <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">10 Virtual Practicals</div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Authentication Card */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-5">
            {assignedShare && assignedShare.active && (
              <div className="rounded-lg border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/45 p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-sky-800 dark:text-sky-300">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Assigned Practical Link ({assignedShare.shareCode})</span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  {assignedShare.experimentNumber} — {assignedShare.experimentTitle}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                  {assignedShare.restrictedSection === 'ALL'
                    ? 'Open to all divisions'
                    : `Division ${assignedShare.restrictedSection} only`}
                  {assignedShare.titleNote ? ` · ${assignedShare.titleNote}` : ''}
                </div>
              </div>
            )}

            {shareError && (
              <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{shareError}</span>
              </div>
            )}

            {!assignedShare && !shareError && loginMode === 'student' && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-slate-400 dark:text-slate-500" />
                <span>
                  No class link detected — you can sign in to explore in{' '}
                  <strong className="font-semibold">practice mode</strong>. Your readings are not recorded; open your
                  teacher&apos;s shared lab link to submit a real practical.
                </span>
              </div>
            )}

            {/* Top Mode Switcher */}
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('student');
                  setErrorMsg(null);
                }}
                className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  loginMode === 'student'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                <span>Student ERP Login</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLoginMode('admin');
                  setErrorMsg(null);
                }}
                className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  loginMode === 'admin'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Teacher Admin</span>
              </button>
            </div>

            {loginMode === 'student' ? (
              <form onSubmit={handleStudentLogin} className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Student Lab Sign-In
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Sign in using the ERP number and password provided by your faculty.
                  </p>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Student ERP Number
                  </span>
                  <input
                    type="text"
                    autoComplete="username"
                    value={erpInput}
                    onChange={(e) => {
                      setErrorMsg(null);
                      setErpInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16));
                    }}
                    placeholder="Enter your ERP number"
                    className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-mono font-semibold tracking-wider text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Password
                  </span>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={passwordInput}
                      onChange={(e) => {
                        setErrorMsg(null);
                        setPasswordInput(e.target.value);
                      }}
                      placeholder="Enter your password"
                      className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3.5 pr-10 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>

                {errorMsg && (
                  <div className="rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-md bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>
                    {loading
                      ? 'Signing in...'
                      : assignedShare && assignedShare.active
                      ? `Sign In & Open ${assignedShare.experimentNumber}`
                      : 'Sign In to Virtual Chemistry Lab'}
                  </span>
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      {adminSubMode === 'signin' ? 'Faculty Sign-In' : 'Teacher Account Registration'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {adminSubMode === 'signin'
                        ? 'Access your faculty dashboard to manage divisions A–J and practical assignments.'
                        : 'Create your faculty profile first and verify using the department registration code.'}
                    </p>
                  </div>
                </div>

                {/* Sign In vs Register Teacher Toggle */}
                <div className="grid grid-cols-2 gap-1.5 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setAdminSubMode('signin');
                      setErrorMsg(null);
                    }}
                    className={`py-1.5 px-2.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      adminSubMode === 'signin'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Teacher Sign In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminSubMode('register');
                      setErrorMsg(null);
                    }}
                    className={`py-1.5 px-2.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      adminSubMode === 'register'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Create Teacher Account</span>
                  </button>
                </div>

                {adminSubMode === 'signin' ? (
                  <div className="space-y-4">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                      <div className="font-semibold text-slate-900 dark:text-white">Faculty Dashboard Tools</div>
                      <ul className="space-y-1 list-disc pl-4">
                        <li>Register and manage student ERPs across Divisions A–J</li>
                        <li>Share single-experiment links and classroom QR codes</li>
                        <li>Inspect completed experiments, bench actions, and readings</li>
                      </ul>
                    </div>

                    {errorMsg && (
                      <div className="rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
                        {errorMsg}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleAdminSignIn}
                      className="w-full py-2.5 px-4 rounded-md bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{loading ? 'Authenticating Faculty...' : 'Sign in as Teacher Admin with Google'}</span>
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleAdminRegister} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Faculty Name
                        </span>
                        <input
                          type="text"
                          value={teacherName}
                          onChange={(e) => {
                            setErrorMsg(null);
                            setTeacherName(e.target.value);
                          }}
                          placeholder="Prof. Full Name"
                          className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Department
                        </span>
                        <select
                          value={teacherDepartment}
                          onChange={(e) => setTeacherDepartment(e.target.value)}
                          className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                        >
                          <option value="Applied Sciences">Applied Sciences</option>
                          {DEPARTMENTS.map((d) => (
                            <option key={d.code} value={d.code}>
                              {d.code} — {d.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Subject You Teach
                      </span>
                      <input
                        type="text"
                        list="faculty-subjects-list"
                        value={teacherSubject}
                        onChange={(e) => {
                          setErrorMsg(null);
                          setTeacherSubject(e.target.value);
                        }}
                        placeholder="e.g. Engineering Chemistry"
                        className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                      />
                      <datalist id="faculty-subjects-list">
                        {TEACHER_SUBJECTS.map((subj) => (
                          <option key={subj} value={subj} />
                        ))}
                      </datalist>
                    </label>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Divisions You Teach (Select A–J)
                        </span>
                        <span className="text-[11px] font-mono text-sky-700 dark:text-sky-400">
                          {teacherDivisions.join(', ')}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {SECTIONS.map((div) => {
                          const selected = teacherDivisions.includes(div);
                          return (
                            <button
                              key={div}
                              type="button"
                              onClick={() => toggleDivision(div)}
                              className={`py-1.5 rounded-md text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-sky-700 border-sky-700 text-white'
                                  : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                              }`}
                            >
                              Div {div}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Faculty Secret Registration Code
                      </span>
                      <div className="relative">
                        <input
                          type={showSecretCode ? 'text' : 'password'}
                          autoComplete="off"
                          value={secretCode}
                          onChange={(e) => {
                            setErrorMsg(null);
                            setSecretCode(e.target.value);
                          }}
                          placeholder="Enter faculty secret code"
                          className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3 pr-10 py-2 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSecretCode((v) => !v)}
                          aria-label={showSecretCode ? 'Hide secret code' : 'Show secret code'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                        >
                          {showSecretCode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </label>

                    {errorMsg && (
                      <div className="rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2 text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
                        {errorMsg}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded-md bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>
                        {loading ? 'Creating Teacher Profile...' : 'Create Teacher Profile & Verify with Google'}
                      </span>
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          <div className="pt-5 mt-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span>PCCOER Applied Sciences & Humanities</span>
            <span>ERP-Verified Practical Assessment</span>
          </div>
        </section>
      </main>
    </div>
  );
}
