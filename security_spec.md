# Security Specification & TDD Audit — Pixel Manajer Football 2026/2027

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every `/users/{userId}` document, `/users/{userId}/careers/{careerId}` document, and `/users/{userId}/careers/{careerId}/leaguePartitions/{partitionId}` document may ONLY be read, listed, created, updated, or deleted by the authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **Relational Integrity (Master Gate)**: A `LeaguePartition` document cannot be created or modified unless its parent `/users/{userId}/careers/{careerId}` exists and is owned by `request.auth.uid`.
3. **Immutability & Temporal Integrity**: `uid`/`ownerId`/`careerId` and `createdAt` cannot be modified after creation. All `createdAt` and `updatedAt` timestamps must strictly equal `request.time`.
4. **No Shadow Fields or Oversized Payloads**: Only explicitly allowlisted keys in `firebase-blueprint.json` are permitted via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update. All string fields enforce `.size()` limits and regex ID validation (`^[a-zA-Z0-9_\\-]+$`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user read**: Authenticated User B attempts `get` on `/users/userA/careers/main`.
2. **Cross-user list scraping**: Authenticated User B attempts `list` on `/users/userA/careers`.
3. **Unverified email write**: Authenticated user with `email_verified == false` attempts `create` on `/users/userA`.
4. **UID spoofing on UserAccount create**: User A attempts `create` at `/users/userA` with `{ uid: "userB", ... }`.
5. **Shadow field injection on CareerSummary**: User A attempts `create` with `{ ..., isAdmin: true }`.
6. **Immutable ownerId hijack on update**: User A attempts `update` changing `ownerId` from `userA` to `userB`.
7. **Forged createdAt timestamp**: User A attempts `create` with a client-supplied past timestamp instead of `request.time`.
8. **Forged updatedAt timestamp**: User A attempts `update` without `updatedAt == request.time`.
9. **Oversized document ID poisoning**: User A attempts `create` with a 200-char `careerId` or invalid characters (`../hack`).
10. **Orphaned LeaguePartition creation**: User A attempts `create` at `/users/userA/careers/nonexistent/leaguePartitions/england_d0`.
11. **Oversized array poisoning**: User A attempts `create` CareerSummary with `partitionKeys.size() > 60` or `newsFeed.size() > 60`.
12. **Type poisoning on update**: User A attempts `update` changing `seasonStartYear` from int to string or `currency` to `"USD"`.
