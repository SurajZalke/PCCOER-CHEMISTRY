# Phase 0: Security Specification & Dirty Dozen Audit Vectors

## 1. Data Invariants
1. **Admin Authority**: Only verified Google users whose email is `surajzalke724@gmail.com` (with `email_verified == true`) or who hold a trusted `/admins/{uid}` document can create/delete `/students/{erpId}` roster entries, view all students, or modify roster fields (`erp`, `rollNo`, `section`, `batchYear`).
2. **Master Gate**: Documents under `/students/{erpId}/experiments/{experimentId}`, `/students/{erpId}/actions/{actionId}`, and `/students/{erpId}/private/profile` CANNOT exist without a valid parent `/students/{erpId}` document, and non-admin writes strictly require `parent.ownerUid == request.auth.uid` and `incoming.ownerUid == request.auth.uid`.
3. **ERP Binding Integrity**: Once a student claims an unclaimed ERP (`existing.ownerUid == ""`), `ownerUid`, `erp`, `rollNo`, `department`, `batchYear`, `instituteCode`, and `section` become immutable against student modification.
4. **PII Isolation**: Student `email` is strictly isolated under `/students/{erpId}/private/profile`, readable only by the owning student (`ownerUid == request.auth.uid`) or verified admin.
5. **Immutable Audit Trail**: Action log documents in `/students/{erpId}/actions/{actionId}` cannot be modified (`update: false`) by students after creation, and every `createdAt` / `updatedAt` timestamp must equal `request.time`.
6. **Zero Shadow Fields & Bounded Lists**: All writes enforce exact `keys().hasAll(...)` + `keys().hasOnly(...)` / `affectedKeys().hasOnly(...)` and strict `.size()` bounds on every string, map, and observation list (`<= 50`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: User with `email: "surajzalke724@gmail.com"` and `email_verified: false` tries to list `/students` -> **DENY**.
2. **Self-Assigned Admin Escalation**: Student creates `/admins/{theirUid}` with `{ role: "admin" }` -> **DENY**.
3. **Student Forged Roster Entry**: Student tries to `create` `/students/CO26PCR9999` directly without admin privilege -> **DENY**.
4. **Hijacking Claimed ERP**: Student B tries to update `/students/CO26PCR0340` (already claimed by Student A) to overwrite `ownerUid` -> **DENY**.
5. **Section / Roll Tampering During Claim**: Student claiming `/students/CO26PCR0340` attempts to mutate `section: "B"` or `rollNo: "0001"` -> **DENY**.
6. **Shadow Field Injection on Progress Update**: Student updates `/students/CO26PCR0340` with an extra `{ isVerified: true }` or `{ gradeOverride: 100 }` field -> **DENY**.
7. **Cross-Student Subcollection Read (PII Leak)**: Student A attempts to `get` `/students/CO26PCR0341/private/profile` -> **DENY**.
8. **Blanket Roster Scraping (`list` Abuse)**: Student executes `collection(db, 'students')` without filtering by `ownerUid == request.auth.uid` -> **DENY**.
9. **Identity Spoofing in Action Log**: Student A creates `/students/CO26PCR0340/actions/act1` with `ownerUid: "victim_uid"` -> **DENY**.
10. **Forged Timestamp Injection**: Student writes `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` (`request.time`) -> **DENY**.
11. **Path ID Poisoning / Denial of Wallet**: Attacker submits a 2KB document ID or 50KB `summary` string into `/students/CO26PCR0340/actions/...` -> **DENY**.
12. **Array / Map Bloat Attack**: Student submits 200 items in `observations` array on `/students/CO26PCR0340/experiments/exp1_hardness` -> **DENY**.
