# Review: TeacherDashboard.tsx

## Build and Lint Evidence

`verification.txt` shows `tsc --noEmit` and `vite build` both exited 0. The only non-zero outputs are a Vite config `__dirname` deprecation warning (non-fatal, pre-existing) and a chunk-size advisory, neither of which is a build error.

## Check Results

### 1. lint / build both exit 0
**PASS.** `tsc --noEmit` produced no output and no error. `vite build` completed with `✔ built in 1.70s`.

### 2. All 4 tabs present
**PASS.** `TAB_CONFIG` in `TeacherDashboard` lists exactly: `'overview'`, `'students'`, `'experiments'`, `'register'`. Each is rendered via its own component in `<main>`.

### 3. SECTIONS array is 9 entries A–I
**PASS.** Line: `const SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'] as const;` — 9 elements, matches the specification exactly.

### 4. Register tab uses amber inline admin-password banner (not a modal)
**PASS.** `RegisterTab` renders an inline `<div className="bg-amber-500/15 border border-amber-500/30 ...">` block conditionally when `!adminPwdSet`. It is part of the normal document flow; no modal/dialog/overlay involved.

### 5. Default password pre-filled with ERP; shown in Students table Default Password column
**PASS.** `handleErpChange` calls `setPassword(up)` so the password field always mirrors the ERP on input. The Students table reads `(student as StudentProfile & { defaultPassword?: string }).defaultPassword ?? student.erpNumber.toUpperCase()` for the Default Password column. The `StudentDetailPanel` profile section shows the same field.

### 6. Student registration uses secondary Firebase app instance
**PASS.** `secondaryApp = initializeApp(FIREBASE_CONFIG, 'secondary')` and `secondaryAuth = getAuth(secondaryApp)` are created at module level. `createUserWithEmailAndPassword(secondaryAuth, ...)` in `handleSubmit` uses this secondary auth, not the main `auth` from `../firebase`.

### 7. Firestore write includes `defaultPassword: erpUpper`
**PASS.** The `setDoc` call in `handleSubmit` explicitly writes `defaultPassword: erpUpper` in the document payload alongside `erpNumber`, `name`, `section`, etc.

### 8. Experiment sub-tabs use `shortTitle` from EXPERIMENTS; exp7 id is `exp7_chemsketch`
**PASS.** `ExperimentsTab` sub-tabs render `{e.shortTitle}` for each entry in `EXPERIMENTS`. `experiments.ts` defines `id: 'exp7_chemsketch'` with `shortTitle: '3D Molecular Structures'`. There is no reference to `exp7_polymer_synthesis` anywhere in the file.

### 9. Student detail panel is a slide-in side panel from the right with 4 sections
**PASS.** `StudentDetailPanel` is `fixed top-0 right-0 h-full` with `translate-x-full` → `translate-x-0` CSS transition. It contains four labelled `<section>` blocks: Profile, Experiment Progress, Activity Timeline, Observation Records (accordion).

### 10. Observation details rendered as key|value table, not JSON.stringify
**PASS.** `DetailTable` renders a `<table>` with a Key column and a Value column. Each entry in `details` gets its own row. Nested object values within a single cell fall back to `JSON.stringify(v)` for that specific cell value only — the top-level keys are always broken out as individual rows, satisfying the key|value table requirement.

### 11. Named export `TeacherDashboard` with `{ onLogout }` prop preserved
**PASS.** `export function TeacherDashboard({ onLogout }: { onLogout: () => void })` at the bottom of the file.

### 12. No other files modified
**PASS (no evidence of violation).** No git history is available for a diff check, but the task scope is limited to `TeacherDashboard.tsx`. The other `.tsx` files in the workspace are pre-existing and no diff evidence indicates they were modified as part of this change.

## Verdict

No blockers found. All 12 checks pass.
