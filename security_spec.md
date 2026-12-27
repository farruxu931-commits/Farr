# Recall IELTS — Security Specification (Phase 0)

## Data Invariants
1. Every document under `/users/{userId}` and all subcollections (`private`, `vocab`, `mistakes`, `sessions`, `reviewLogs`) belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. PII (`email`) is isolated in `/users/{userId}/private/info` and is never stored on `/users/{userId}` or exposed to any other user.
3. All document creation timestamps (`createdAt`) and update timestamps (`updatedAt`) must match `request.time`.
4. `ownerId` / `uid` and `createdAt` are immutable after creation.
5. Every string and list field has strict `.size()` bounds synchronized with `firebase-blueprint.json`.
6. Once a `ReadingSession` transitions to `status == "completed"`, further updates are rejected (terminal state locking).
7. `reviewLogs` are append-only historical records (no client updates or deletes).

## Dirty Dozen Adversarial Payloads
1. **Cross-user read**: User B attempts `get /users/userA/vocab/breathtaking` -> `PERMISSION_DENIED`.
2. **Cross-user PII read**: User B attempts `get /users/userA/private/info` -> `PERMISSION_DENIED`.
3. **Unverified email write**: User with `email_verified: false` attempts `create /users/userA/vocab/word1` -> `PERMISSION_DENIED`.
4. **Identity spoofing**: User A attempts `create /users/userA/vocab/word1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
5. **Shadow field injection**: User A attempts `create /users/userA` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Client timestamp forgery**: User A attempts `create /users/userA/vocab/word1` with `createdAt: "2020-01-01T00:00:00Z"` -> `PERMISSION_DENIED`.
7. **ID poisoning**: User A attempts `create /users/userA/vocab/bad id with spaces!` -> `PERMISSION_DENIED`.
8. **Value poisoning / oversized string**: User A attempts `update /users/userA/vocab/word1` with a 10,000-character `definition` -> `PERMISSION_DENIED`.
9. **Terminal state reopen**: User A attempts `update /users/userA/sessions/sess1` changing `status` from `"completed"` back to `"in_progress"` -> `PERMISSION_DENIED`.
10. **Immutable owner overwrite**: User A attempts `update /users/userA/mistakes/m1` modifying `ownerId` -> `PERMISSION_DENIED`.
11. **Review log tampering**: User A attempts `update /users/userA/reviewLogs/log1` changing `rating` from `"again"` to `"easy"` -> `PERMISSION_DENIED`.
12. **Blanket list query**: Unauthenticated caller or User B attempts `list /users/userA/vocab` -> `PERMISSION_DENIED`.
