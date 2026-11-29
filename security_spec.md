# Security Specification — LaVa BirdCare Full Firebase

## 1. Data Invariants

1. **Identity & PII Isolation (`/users/{userId}`):**
   - A user can only read (`get`), create, or update their own `/users/{userId}` profile where `request.auth.uid == userId` and `email_verified == true`.
   - `list` on `/users` is restricted exclusively to `isAdmin()` to prevent PII email scraping.
   - Users cannot set or escalate RBAC roles on `/users/{userId}`; admin status is verified strictly via `/admins/{uid}` or verified bootstrapped admin email (`antokbosok@gmail.com`).
2. **Admin Privilege Separation (`/admins/{userId}`):**
   - Only existing verified admins can grant or revoke `/admins/{userId}` for other users (`userId != request.auth.uid`), preventing self-demotion and unauthorized privilege escalation.
3. **Subcollection Ownership & Relational Integrity (`/users/{userId}/...`):**
   - Every private entity (`birds`, `bird_photos`, `bird_care_profiles`, `care_schedules`, `care_adjustments`, `care_logs`, `health_logs`, `moulting_cycles`, `mastering_tracks`, `mastering_playlists`, `mastering_sessions`, `competitions`, `competition_logs`, `notifications`, `preferences`, `ai_consultations`) lives under `/users/{userId}/` and carries `userUid == request.auth.uid`.
   - `userUid` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must strictly equal `request.time`.
   - Bird-scoped records (`bird_photos`, `bird_care_profiles`, `care_schedules`, `health_logs`, `moulting_cycles`, `mastering_playlists`, `competitions`, `competition_logs`) verify parent bird existence via `exists(/databases/$(database)/documents/users/$(userId)/birds/$(string(incoming().birdId)))` on create.
4. **Global CMS Integrity (`/species`, `/care_templates`, `/weather_rules`):**
   - Publicly readable for encyclopedia and weather evaluation; writes restricted strictly to `isAdmin()`.
5. **Terminal State & Audit Integrity:**
   - Once a `competition` status is `'Selesai'` or `'Batal'`, non-admin clients cannot mutate core event fields back to active competition states without explicit reopening rules, and `care_logs` preserve immutable snapshot fields (`userUid`, `birdId`, `createdAt`).

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Cross-User Bird Creation:** User B attempts `create` at `/users/{userA}/birds/1001` with `userUid: userA` -> `PERMISSION_DENIED`.
2. **Identity Spoofing in Own Subcollection:** User A attempts `create` at `/users/{userA}/birds/1002` with `userUid: userB` -> `PERMISSION_DENIED`.
3. **PII List Scraping:** Regular User A attempts `list` on `/users` -> `PERMISSION_DENIED`.
4. **Self-Privilege Escalation (Ghost Field):** User A attempts `create` or `update` on `/users/{userA}` injecting `{ role: 'admin', isAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` rejects unknown keys).
5. **Self-Admin Grant:** Regular User A attempts `create` at `/admins/{userA}` -> `PERMISSION_DENIED`.
6. **Admin Self-Demotion:** Admin attempts `delete` on `/admins/{adminUid}` -> `PERMISSION_DENIED`.
7. **Unverified Email Write:** User with `email_verified: false` attempts `create` on `/users/{uid}/birds/1003` -> `PERMISSION_DENIED`.
8. **ID Poisoning:** User attempts `create` with a 200-char or slash-containing document ID -> `PERMISSION_DENIED` (`isValidId`).
9. **Timestamp Forgery:** User sends `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Owner Mutation:** User attempts `update` changing `userUid` or `createdAt` on an existing bird -> `PERMISSION_DENIED`.
11. **Orphaned Bird Child Record:** User attempts `create` on `/users/{uid}/competitions/2001` referencing non-existent `birdId: 999999` -> `PERMISSION_DENIED` (`exists()` check).
12. **Unbounded Array / Resource Exhaustion:** User sends `prepChecklist` with 50 items (> 30) or `name` of 5000 chars -> `PERMISSION_DENIED`.
