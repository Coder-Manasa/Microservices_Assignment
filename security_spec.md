# AutoCompanion Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/users/{userId}`, `/trips/{tripId}`, and `/documents/{docId}` belongs exclusively to a single authenticated Firebase user (`uid` / `ownerId == request.auth.uid`).
2. **PII Isolation**: User email addresses, display names, and photo URLs in `/users/{userId}` can only be read or modified by the owning user. Blanket `isSignedIn()` reads are prohibited.
3. **Verified Identity for Writes**: All create and update operations require `request.auth.token.email_verified == true`.
4. **Immutable Ownership & Timestamps**: `uid` / `ownerId` and `createdAt` can never change after creation. Server time (`request.time`) is strictly required for `createdAt` (on create) and `updatedAt` (on create and update).
5. **Bounded Payloads**: All strings, IDs, and arrays are strictly size-bounded to prevent denial-of-wallet exhaustion.
6. **Terminal State Locking**: Trips with `status == 'completed'` cannot be modified via update (they may only be read or deleted by the owner).
7. **Secure List Queries**: Collection `list` rules enforce `resource.data.ownerId == request.auth.uid` on the server so client filters can never leak cross-user data.

## 2. Adversarial Payloads ("Dirty Dozen")
1. **Cross-user trip read**: User B attempts `get /trips/{userATripId}` -> `PERMISSION_DENIED`.
2. **Unscoped trip list**: User B attempts `list /trips` without `where('ownerId', '==', userB.uid)` -> `PERMISSION_DENIED`.
3. **Owner spoofing on create**: User A creates `/trips/t1` with `ownerId: userB.uid` -> `PERMISSION_DENIED`.
4. **Shadow field injection on create**: User A creates `/documents/d1` with extra key `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Shadow field injection on update**: User A updates `/trips/t1` with extra key `role: 'admin'` -> `PERMISSION_DENIED`.
6. **Unverified email write**: User A (`email_verified: false`) creates `/documents/d1` -> `PERMISSION_DENIED`.
7. **Tampered timestamp**: User A creates `/trips/t1` with client-forged `createdAt` != `request.time` -> `PERMISSION_DENIED`.
8. **Mutating immutable ownerId**: User A updates `/documents/d1` changing `ownerId` -> `PERMISSION_DENIED`.
9. **ID poisoning**: User A creates `/trips/<200-char invalid id>` -> `PERMISSION_DENIED`.
10. **Value poisoning**: User A updates `/documents/d1` setting `title` to a 5,000-character string or non-string -> `PERMISSION_DENIED`.
11. **Terminal state bypass**: User A updates a trip whose existing `status == 'completed'` -> `PERMISSION_DENIED`.
12. **PII leak on `/users`**: User B attempts `get /users/{userAUid}` -> `PERMISSION_DENIED`.
