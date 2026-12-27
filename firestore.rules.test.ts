/**
 * Save365 Dirty Dozen Security Rules Verification Spec
 *
 * Run against the Firebase Local Emulator Suite with @firebase/rules-unit-testing
 * to verify all 12 adversarial payloads are denied.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated GET /users/alice', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user GET /users/alice as bob', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Directory LIST /users as alice', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Unverified email CREATE /users/alice', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Identity spoof CREATE /users/alice as bob', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow field isAdmin:true CREATE /users/alice', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Forged createdAt timestamp CREATE /users/alice', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Immutable ownerId hijack UPDATE /users/alice', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Out-of-range totalSaved:999999 UPDATE /users/alice', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Invalid tileId poisoning CREATE /users/alice/paidTiles/999', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Tile amount mismatch CREATE /users/alice/paidTiles/50 { amount: 365 }', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Cross-user LIST or CREATE /users/alice/paidTiles as bob', expected: 'PERMISSION_DENIED' },
] as const;
