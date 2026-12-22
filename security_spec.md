# Security Specification & Hardened Rules Audit (HDRN's)

## 1. Data Invariants
1. Private user profiles (`/users/{userId}`) isolate PII (`email`) strictly to `request.auth.uid == userId`.
2. Public Instagram-style profiles (`/publicProfiles/{userId}`) contain zero PII and are only writable by `request.auth.uid == userId`.
3. Follow edges (`/follows/{followId}`) require `followerUid == request.auth.uid`, `followerUid != targetUid`, and verify target profile existence via `exists()`.
4. Short video metadata (`/shorts/{shortId}`) requires `authorUid == request.auth.uid` and only allows owner deletion.
5. Real-time chat rooms (`/chats/{chatId}`) and messages (`/chats/{chatId}/messages/{messageId}`) restrict private DMs to `request.auth.uid in participants` via both room rules and `get()` Master Gate on messages.
6. Personal novels (`/personalNovels/{novelId}`) enforce `authorUid == request.auth.uid` and visibility gating on `get`/`list`.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Novel Create**: `{ authorUid: "victim_uid" }` by another user -> Denied.
2. **Shadow Field Injection on Public Profile**: `{ uid, handle, ..., isVerifiedBadge: true }` -> Denied (`hasOnly`).
3. **PII Leak via Public List**: Any attempt to `list(/users)` -> Denied (`allow list: if false`).
4. **Self-Follow Exploit**: `{ followerUid: uidA, targetUid: uidA }` -> Denied (`followerUid != targetUid`).
5. **Follow on Nonexistent Profile**: `{ targetUid: "ghost" }` -> Denied (`exists(...)` fails).
6. **Private DM Eavesdropping**: User C reads `/chats/dm_A_B/messages/m1` -> Denied (`Master Gate` fails).
7. **DM Participant Tampering**: User A updates `/chats/dm_A_B` adding User C -> Denied (`incoming().participants == existing().participants`).
8. **Message Impersonation**: User A sends message with `senderUid: "userB"` -> Denied.
9. **Short Video Delete by Non-Owner**: User B deletes User A's short -> Denied.
10. **ID Poisoning**: Document ID > 128 chars or containing slashes -> Denied (`isValidId`).
11. **Timestamp Forgery**: Client sets custom `createdAt` or `updatedAt` != `request.time` -> Denied.
12. **Unverified Email Write**: Auth user with `email_verified: false` attempts write -> Denied.
