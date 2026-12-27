# Security Specification — CapCollège Firestore Rules

## 1. Data Invariants
1. **PII Isolation**: Private user data (`email`, `dailyGoalXp`) exists strictly under `/users/{userId}` and is readable/writable only by `request.auth.uid == userId`.
2. **Public Leaderboard Integrity**: `/leaderboard/{userId}` contains zero PII fields and requires `isPublic == true` for list queries. Users may only create/update their own document with strictly typed, bounded numeric values (`points` in `[0, 1000000]`).
3. **Immutable Ownership & Timestamps**: `userId`, `creatorId`, `contestId`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal `request.time`.
4. **Online Challenge State Machine**: Challenges transition strictly `open` -> `active` -> `finished` (or creator finishes while `open`, opponent joins & finishes -> `finished`). Once `status == 'finished'`, no further updates are permitted.
5. **Contest Integrity**: Only the authenticated owner may write `/contests/{contestId}/entries/{userId}`, and updates may only improve or maintain `score` (`incoming().score >= existing().score`).
6. **Bounded Payloads**: All strings, IDs, and arrays have strict `.size()` caps and regex guards where applicable (`^[a-zA-Z0-9_\\-]+$`).
7. **Group Assignment RBAC**: Only the authenticated creator of `/studyGroups/{groupId}` (verified via `get()`) may create assignments under `/studyGroups/{groupId}/assignments/{assignmentId}`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read on `/users/{uid}` -> `PERMISSION_DENIED`
2. Authenticated User A reading `/users/{userB}` -> `PERMISSION_DENIED`
3. Shadow field `isAdmin: true` injected into `/leaderboard/{uid}` -> `PERMISSION_DENIED`
4. Email field injected into public `/leaderboard/{uid}` -> `PERMISSION_DENIED`
5. Client-forged `updatedAt` timestamp in the past -> `PERMISSION_DENIED`
6. Spoofed `userId` not matching `request.auth.uid` on `/leaderboard/{uid}` -> `PERMISSION_DENIED`
7. Modifying `points` to a string or `999999999` -> `PERMISSION_DENIED`
8. Unfiltered list query on `/leaderboard` without `where('isPublic', '==', true)` -> `PERMISSION_DENIED`
9. Updating a `finished` challenge to alter `winnerId` -> `PERMISSION_DENIED`
10. Third party attempting to overwrite `creatorScore` on another user's challenge -> `PERMISSION_DENIED`
11. Injecting 1500-char string as document ID `{challengeId}` -> `PERMISSION_DENIED`
12. Array exceeding max size (`masteredLessonIds.size() > 300` or `completedExerciseIds.size() > 2000`) -> `PERMISSION_DENIED`
