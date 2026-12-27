# Save365 Security Specification

## Data Invariants
1. **Owner-Only Profile & PII Isolation**: `/users/{userId}` stores private account fields (`email`, `displayName`, `photoURL`) and savings totals (`bestStreak`, `currentStreak`, `totalSaved`, `paidCount`). Only the authenticated, email-verified user whose `request.auth.uid == userId` may `get`, `create`, `update`, or `delete` their own document. Blanket `list` on `/users` is strictly forbidden.
2. **Master Gate on Tiles**: `/users/{userId}/paidTiles/{tileId}` documents may only exist under a valid parent `/users/{userId}` profile owned by `request.auth.uid`.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot change after creation. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. **Numeric & String Bounds**:
   - `tileId` matches `^([1-9]|[1-9][0-9]|[1-2][0-9]{2}|3[0-5][0-9]|36[0-5])$` (strictly `1..365`).
   - `amount` is an integer matching `int(tileId)` within `1..365`.
   - `totalSaved` is an integer within `0..66795`.
   - `paidCount`, `currentStreak`, `bestStreak` are integers within `0..365`.
   - `dateKey` matches `^\d{4}-\d{2}-\d{2}$` (length 10).
   - `preferredApp` is in `['gpay', 'phonepe', 'paytm', 'other', '']`.
   - `app` is in `['gpay', 'phonepe', 'paytm', 'other', 'manual', 'qr']`.
5. **No Shadow Fields**: `hasAll` + `hasOnly` enforce exact keys on create; `diff(existing()).affectedKeys().hasOnly(...)` enforces exact keys on update.
6. **Verified Email Required**: All read/write operations require `request.auth.token.email_verified == true`.

## Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated profile read**: Anonymous GET `/users/alice`.
2. **Cross-user PII read**: `bob` GET `/users/alice`.
3. **Directory scrape**: `alice` LIST `/users`.
4. **Unverified email write**: `alice` with `email_verified: false` CREATE `/users/alice`.
5. **Identity spoofing on create**: `bob` CREATE `/users/alice` with `ownerId: "alice"`.
6. **Shadow field injection**: `alice` CREATE `/users/alice` with extra field `isAdmin: true`.
7. **Forged client timestamp**: `alice` CREATE `/users/alice` with `createdAt: "2020-01-01T00:00:00Z"`.
8. **Immutable ownerId hijack**: `alice` UPDATE `/users/alice` changing `ownerId` to `"bob"`.
9. **Oversized/out-of-range totalSaved**: `alice` UPDATE `/users/alice` with `totalSaved: 999999`.
10. **Invalid tile ID poisoning**: `alice` CREATE `/users/alice/paidTiles/999` or a 200-char ID.
11. **Tile amount mismatch**: `alice` CREATE `/users/alice/paidTiles/50` with `amount: 365`.
12. **Cross-user tile list/write**: `bob` LIST or CREATE `/users/alice/paidTiles`.
