# Security Specification — NaskahSkripsi Firestore Rules

## 1. Data Invariants
1. **Thesis Ownership**: Every `/theses/{thesisId}` document MUST have `ownerId == request.auth.uid`, a verified email (`request.auth.token.email_verified == true`), and valid server timestamps (`createdAt == request.time` on create, `updatedAt == request.time` on update). `ownerId` and `createdAt` are strictly immutable after creation.
2. **Master Gate on Subcollections**: Every subcollection document under `/theses/{thesisId}/chapters/{chapterId}`, `/theses/{thesisId}/references/{refId}`, and `/theses/{thesisId}/notes/{noteId}` MUST verify via `get()` that the parent thesis document exists and `parent.data.ownerId == request.auth.uid`, AND that `incoming().ownerId == request.auth.uid` and `incoming().thesisId == thesisId`.
3. **Strict Key Allowlisting & Type/Size Bounds**: No shadow fields or unbounded strings/arrays are permitted. Every string field enforces `.size()` limits matching `firebase-blueprint.json`, every array (`abstractKeywords`) enforces `.size() <= 10`, and every enum field is checked against an explicit allowlist.
4. **Path Variable Hardening**: Every single-document `get`, `create`, `update`, and `delete` enforces `isValidId()` (`^[a-zA-Z0-9_\-]+$` and length `<= 128`).
5. **Query Enforcer**: Every `allow list` explicitly evaluates `resource.data.ownerId == request.auth.uid` so unauthorized query scraping is rejected regardless of client query parameters.

## 2. "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: `request.auth == null` attempting to read or create `/theses/t1`.
2. **Unverified Email Write**: `request.auth.token.email_verified == false` attempting to create `/theses/t1`.
3. **Identity Spoofing on Create**: User A (`uid: "userA"`) creating `/theses/t1` with `ownerId: "userB"`.
4. **Shadow Field Injection**: User A creating `/theses/t1` with all valid fields plus an extra ghost field `isAdmin: true`.
5. **Owner Hijack on Update**: User A updating `/theses/t1` to change `ownerId` to `"userB"` or User B attempting to update User A's thesis.
6. **Immutable Timestamp Tampering**: User A updating `/theses/t1` with modified `createdAt` or spoofed client `updatedAt != request.time`.
7. **ID Poisoning**: User A creating `/theses/invalid..id$$` or a 200-char document ID.
8. **Orphan Subcollection Write**: User A creating `/theses/nonexistent_thesis/chapters/c1` where parent thesis does not exist.
9. **Cross-Tenant Subcollection Write**: User B creating `/theses/t1_owned_by_A/references/r1` even if `ownerId: "userB"`.
10. **ThesisId Mismatch**: User A creating `/theses/t1/chapters/c1` with `thesisId: "t2"`.
11. **Value Poisoning / Size Exhaustion**: User A setting `title` to a 10KB string (`> 400` chars) or `abstractKeywords` to 50 items (`> 10`).
12. **Blanket List Query**: User B running a `list` query on `/theses` without `where('ownerId', '==', 'userB')` (rejected because `resource.data.ownerId == request.auth.uid` fails for User A's documents).
