# Hourglass – Visual Journal Security Specification

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every document in `/users/{userId}` and its subcollections (`categories`, `activities`, `daySummaries`) is readable, listable, creatable, updatable, and deletable ONLY when `request.auth != null && request.auth.uid == userId`.
2. **Master Gate Parent Existence**: Subcollection writes (`categories`, `activities`, `daySummaries`) require the parent `/users/{userId}` document to exist.
3. **Immutable Ownership & Identity**: `uid` on `UserProfile` and `ownerId` on `Category`, `Activity`, and `DaySummary` must match `request.auth.uid` on create and remain immutable on update.
4. **Strict Schema & No Shadow Fields**: Every collection validates required keys (`hasAll`) and allowed keys (`hasOnly`), exact data types, string length caps, and regex patterns.
5. **Bounded Time Invariants**: Activity `hour` is an integer in `[0, 23]`, `minutes` is an integer in `[1, 60]`, `year` is in `[2000, 2100]`, `dateKey` matches `YYYY-MM-DD`, `monthKey` matches `YYYY-MM`, and `DaySummary.totalMinutes` is in `[0, 1440]`.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation; `createdAt` is immutable and `updatedAt` must equal `request.time` on update.

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Cross-User Profile Read**: User B attempts `get` on `/users/{userA}`.
2. **Cross-User Activity List**: User B attempts `list` on `/users/{userA}/activities`.
3. **Unauthenticated Write**: Anonymous request attempts `create` on `/users/{userA}/categories/{cat1}`.
4. **Identity Spoofing on Create**: User A creates `/users/{userA}/activities/{act1}` with `ownerId: userB`.
5. **Shadow Field Injection**: User A creates `/users/{userA}/categories/{cat1}` with extra field `isAdmin: true`.
6. **Path Variable Poisoning**: User A creates `/users/{userA}/categories/bad$id` with invalid ID characters.
7. **Hour Out of Bounds**: User A creates activity with `hour: 24` or `hour: -1`.
8. **Minutes Out of Bounds**: User A creates activity with `minutes: 61` or `minutes: 0`.
9. **Invalid Hex Color**: User A creates category with `color: "red"` or `color: "#12345"`.
10. **Description Payload Exhaustion**: User A creates activity with a 500-character `description` (> 240 limit).
11. **Timestamp Forgery**: User A creates activity with backdated `createdAt` not equal to `request.time`.
12. **Immutable Field Mutation**: User A updates activity to change `ownerId` or `createdAt` or `id`.
