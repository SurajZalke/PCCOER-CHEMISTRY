import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Eye, EyeOff, FlaskConical, Loader2, GraduationCap, ShieldCheck } from 'lucide-react';

interface LoginPageProps {
  onLogin: (erpNumber: string, password: string) => Promise<void>;
  loading: boolean;
  error: string | null;
}

const ERP_REGEX = /^CO\d{2}PCR\d{4}$/i;

export function LoginPage({ onLogin, loading, error }: LoginPageProps) {
  const [tab, setTab] = useState<'student' | 'admin'>('student');

  // Student fields
  const [erpNumber, setErpNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [erpError, setErpError] = useState<string | null>(null);

  // Admin fields
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  function handleErpBlur() {
    if (erpNumber && !ERP_REGEX.test(erpNumber)) {
      setErpError('Format must be CO26PCR0340');
    } else {
      setErpError(null);
    }
  }

  async function handleStudentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!erpNumber || !password || erpError) return;
    await onLogin(erpNumber, password);
  }

  async function handleAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!adminPassword) return;
    await onLogin('ADMIN001', adminPassword);
  }

  function switchTab(next: 'student' | 'admin') {
    setTab(next);
    setErpError(null);
  }

  const isFirebaseNotEnabled =
    error?.includes('not enabled') || error?.includes('CONFIGURATION_NOT_FOUND');

  return (
    <div className="min-h-screen w-screen flex items-center justify-center bg-gradient-to-br from-[#0a1628] via-[#0d1f3c] to-[#0a1628]">
      {/* Ambient glow blobs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-[480px] h-[480px] rounded-full bg-[#00d4ff]/10 blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-[480px] h-[480px] rounded-full bg-[#ffd700]/8 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full bg-[#00d4ff]/5 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="w-full max-w-md mx-4 relative"
      >
        {/* Logo / Title */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.4 }}
          className="text-center mb-8"
        >
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#00d4ff]/20 to-[#0099cc]/10 border border-[#00d4ff]/30 mb-4 shadow-xl shadow-[#00d4ff]/20">
            <FlaskConical className="w-8 h-8 text-[#00d4ff]" />
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">PCCOER Chemistry Lab</h1>
          <p className="text-[#00d4ff] text-sm font-semibold mt-1.5 tracking-widest uppercase">
            Virtual Laboratory
          </p>
        </motion.div>

        {/* Card */}
        <div className="bg-white/[0.08] backdrop-blur-2xl border border-white/15 rounded-2xl shadow-2xl overflow-hidden">

          {/* Tab switcher */}
          <div className="grid grid-cols-2 border-b border-white/10 bg-white/5">
            <button
              onClick={() => switchTab('student')}
              className={`flex items-center justify-center gap-2 py-4 text-sm font-semibold transition-all cursor-pointer ${
                tab === 'student'
                  ? 'text-[#00d4ff] border-b-2 border-[#00d4ff] bg-[#00d4ff]/5'
                  : 'text-white/40 hover:text-white/70'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              Student Login
            </button>
            <button
              onClick={() => switchTab('admin')}
              className={`flex items-center justify-center gap-2 py-4 text-sm font-semibold transition-all cursor-pointer ${
                tab === 'admin'
                  ? 'text-[#ffd700] border-b-2 border-[#ffd700] bg-[#ffd700]/5'
                  : 'text-white/40 hover:text-white/70'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Login
            </button>
          </div>

          <AnimatePresence mode="wait">
            {/* ── STUDENT TAB ── */}
            {tab === 'student' && (
              <motion.div
                key="student"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.2 }}
                className="p-8"
              >
                <form onSubmit={handleStudentSubmit} className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-white/60 mb-2 uppercase tracking-widest">
                      ERP Number
                    </label>
                    <input
                      type="text"
                      value={erpNumber}
                      onChange={(e) => setErpNumber(e.target.value)}
                      onBlur={handleErpBlur}
                      placeholder="CO26PCR0340"
                      autoComplete="username"
                      className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/30 focus:outline-none focus:border-[#00d4ff] focus:ring-2 focus:ring-[#00d4ff]/25 transition-all text-sm font-mono"
                    />
                    {erpError && <p className="mt-1.5 text-xs text-red-400">{erpError}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white/60 mb-2 uppercase tracking-widest">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        className="w-full px-4 py-3 pr-12 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/30 focus:outline-none focus:border-[#00d4ff] focus:ring-2 focus:ring-[#00d4ff]/25 transition-all text-sm"
                      />
                      <button type="button" onClick={() => setShowPassword(v => !v)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors cursor-pointer">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {isFirebaseNotEnabled && (
                    <div className="px-4 py-3 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-200 text-xs space-y-1">
                      <p className="font-semibold">⚠ Firebase Email/Password auth not enabled.</p>
                      <p>Firebase Console → Authentication → Sign-in method → Email/Password → Enable.</p>
                    </div>
                  )}
                  {error && !isFirebaseNotEnabled && (
                    <div className="px-4 py-3 rounded-xl bg-red-500/20 border border-red-500/30 text-red-300 text-xs">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !erpNumber || !password || !!erpError}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#00d4ff] to-[#0099cc] text-[#0a1628] font-bold text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-lg shadow-[#00d4ff]/25"
                  >
                    {loading
                      ? <><Loader2 className="w-4 h-4 animate-spin" />Signing in…</>
                      : <><GraduationCap className="w-4 h-4" />Enter Lab</>}
                  </button>
                </form>

                <p className="mt-5 text-center text-xs text-white/30">
                  Your account is created by your teacher.
                </p>
              </motion.div>
            )}

            {/* ── ADMIN TAB ── */}
            {tab === 'admin' && (
              <motion.div
                key="admin"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className="p-8"
              >
                {/* Admin badge */}
                <div className="flex items-center gap-3 mb-6 px-4 py-3 rounded-xl bg-[#ffd700]/10 border border-[#ffd700]/25">
                  <ShieldCheck className="w-5 h-5 text-[#ffd700] shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-[#ffd700] uppercase tracking-wider">Admin Access</p>
                    <p className="text-xs text-white/40 mt-0.5">Teacher / Administrator only</p>
                  </div>
                </div>

                <form onSubmit={handleAdminSubmit} className="space-y-5">
                  {/* Fixed admin ERP display */}
                  <div>
                    <label className="block text-xs font-semibold text-white/60 mb-2 uppercase tracking-widest">
                      Admin ID
                    </label>
                    <div className="w-full px-4 py-3 rounded-xl bg-white/5 border border-[#ffd700]/30 text-[#ffd700] text-sm font-mono font-bold tracking-wider select-none">
                      ADMIN001
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white/60 mb-2 uppercase tracking-widest">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showAdminPassword ? 'text' : 'password'}
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="Enter admin password"
                        autoComplete="current-password"
                        className="w-full px-4 py-3 pr-12 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/30 focus:outline-none focus:border-[#ffd700] focus:ring-2 focus:ring-[#ffd700]/25 transition-all text-sm"
                      />
                      <button type="button" onClick={() => setShowAdminPassword(v => !v)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors cursor-pointer">
                        {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {isFirebaseNotEnabled && (
                    <div className="px-4 py-3 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-200 text-xs space-y-1">
                      <p className="font-semibold">⚠ Firebase Email/Password auth not enabled.</p>
                      <p>Firebase Console → Authentication → Sign-in method → Email/Password → Enable.</p>
                    </div>
                  )}
                  {error && !isFirebaseNotEnabled && (
                    <div className="px-4 py-3 rounded-xl bg-red-500/20 border border-red-500/30 text-red-300 text-xs">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !adminPassword}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#ffd700] to-[#e6b800] text-[#0a1628] font-bold text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-lg shadow-[#ffd700]/25"
                  >
                    {loading
                      ? <><Loader2 className="w-4 h-4 animate-spin" />Signing in…</>
                      : <><ShieldCheck className="w-4 h-4" />Access Dashboard</>}
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <p className="text-center text-xs text-white/25 mt-6">
          Pune College of Computer Engineering &amp; Research
        </p>
      </motion.div>
    </div>
  );
}
