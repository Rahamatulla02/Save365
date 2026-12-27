import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { PaidTileRecord, Save365State, UpiAppId } from '../types';
import {
  TOTAL_GOAL,
  TOTAL_TILES,
  computeStreaks,
  computeSummary,
  getLocalDateKey,
} from './savings';

const VALID_TILE_APPS = new Set<string>([
  'gpay',
  'phonepe',
  'paytm',
  'other',
  'manual',
  'qr',
]);

const VALID_PREFERRED_APPS = new Set<string>([
  'gpay',
  'phonepe',
  'paytm',
  'other',
]);

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function buildProfileFields(
  user: User,
  paidTiles: Record<string, PaidTileRecord>,
  bestStreakHint: number,
  preferredApp: UpiAppId | null
) {
  const summary = computeSummary({
    version: 1,
    upiId: '',
    payeeName: 'Save365 Vault',
    preferredApp,
    paidTiles,
    bestStreak: bestStreakHint,
    updatedAt: new Date().toISOString(),
  });

  const displayName = (user.displayName || 'Saver').trim().slice(0, 100);
  const email = (user.email || '').trim().slice(0, 254);
  const photoURL = user.photoURL ? user.photoURL.trim().slice(0, 500) : '';
  const safePreferred =
    preferredApp && VALID_PREFERRED_APPS.has(preferredApp) ? preferredApp : '';

  const payload: Record<string, unknown> = {
    ownerId: user.uid,
    displayName,
    email,
    bestStreak: clampInt(summary.bestStreak, 0, TOTAL_TILES),
    currentStreak: clampInt(summary.currentStreak, 0, TOTAL_TILES),
    totalSaved: clampInt(summary.totalSaved, 0, TOTAL_GOAL),
    paidCount: clampInt(summary.paidCount, 0, TOTAL_TILES),
    preferredApp: safePreferred,
    updatedAt: serverTimestamp(),
  };

  if (photoURL) {
    payload.photoURL = photoURL;
  }

  return payload;
}

function buildTileFields(uid: string, record: PaidTileRecord) {
  const amount = clampInt(record.amount, 1, TOTAL_TILES);
  const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(record.dateKey)
    ? record.dateKey
    : getLocalDateKey();
  const paidAt = (record.paidAt || new Date().toISOString()).slice(0, 40);
  const app =
    record.app && VALID_TILE_APPS.has(record.app) ? record.app : 'manual';

  return {
    ownerId: uid,
    amount,
    dateKey,
    paidAt,
    app,
  };
}

export interface CloudUserData {
  paidTiles: Record<string, PaidTileRecord>;
  bestStreak: number;
  preferredApp: UpiAppId | null;
  profileExists: boolean;
}

export async function fetchUserCloudData(uid: string): Promise<CloudUserData> {
  const profilePath = `users/${uid}`;
  const tilesPath = `users/${uid}/paidTiles`;

  let profileExists = false;
  let bestStreak = 0;
  let preferredApp: UpiAppId | null = null;

  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    if (profileSnap.exists()) {
      profileExists = true;
      const data = profileSnap.data();
      if (typeof data.bestStreak === 'number') {
        bestStreak = clampInt(data.bestStreak, 0, TOTAL_TILES);
      }
      if (
        typeof data.preferredApp === 'string' &&
        VALID_PREFERRED_APPS.has(data.preferredApp)
      ) {
        preferredApp = data.preferredApp as UpiAppId;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  const paidTiles: Record<string, PaidTileRecord> = {};

  if (profileExists) {
    try {
      const tilesQuery = query(
        collection(db, 'users', uid, 'paidTiles'),
        where('ownerId', '==', uid),
        limit(TOTAL_TILES)
      );
      const snap = await getDocs(tilesQuery);
      snap.forEach((tileDoc) => {
        const d = tileDoc.data();
        const amount = Number(d.amount);
        if (!Number.isInteger(amount) || amount < 1 || amount > TOTAL_TILES) return;
        const paidAt = typeof d.paidAt === 'string' ? d.paidAt : new Date().toISOString();
        const dateKey =
          typeof d.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.dateKey)
            ? d.dateKey
            : getLocalDateKey();
        const app =
          typeof d.app === 'string' && VALID_TILE_APPS.has(d.app)
            ? (d.app as PaidTileRecord['app'])
            : 'manual';
        paidTiles[String(amount)] = { amount, paidAt, dateKey, app };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, tilesPath);
    }
  }

  const { computedBestStreak } = computeStreaks(paidTiles);
  return {
    paidTiles,
    bestStreak: Math.max(bestStreak, computedBestStreak),
    preferredApp,
    profileExists,
  };
}

/**
 * Ensures the user's cloud profile exists and merges any local tiles recorded before sign-in.
 */
export async function syncOnSignIn(
  user: User,
  localState: Save365State
): Promise<Save365State> {
  const cloud = await fetchUserCloudData(user.uid);
  const mergedTiles: Record<string, PaidTileRecord> = {
    ...localState.paidTiles,
    ...cloud.paidTiles,
  };
  const { computedBestStreak } = computeStreaks(mergedTiles);
  const bestStreak = Math.max(
    localState.bestStreak,
    cloud.bestStreak,
    computedBestStreak
  );
  const preferredApp = cloud.preferredApp ?? localState.preferredApp;

  const profileRef = doc(db, 'users', user.uid);
  const profilePath = `users/${user.uid}`;

  // Identify local tiles not yet in Firestore
  const missingInCloud = Object.values(mergedTiles).filter(
    (rec) => !cloud.paidTiles[String(rec.amount)]
  );

  try {
    if (!cloud.profileExists) {
      await setDoc(profileRef, {
        ...buildProfileFields(user, mergedTiles, bestStreak, preferredApp),
        createdAt: serverTimestamp(),
      });
    } else {
      const batch = writeBatch(db);
      batch.update(
        profileRef,
        buildProfileFields(user, mergedTiles, bestStreak, preferredApp)
      );
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  // Upload any local-only tiles safely in a single batch (max 365 <= 500 Firestore batch limit)
  if (missingInCloud.length > 0) {
    const tilesPath = `users/${user.uid}/paidTiles`;
    try {
      const batch = writeBatch(db);
      for (const rec of missingInCloud) {
        const tileRef = doc(db, 'users', user.uid, 'paidTiles', String(rec.amount));
        batch.set(tileRef, {
          ...buildTileFields(user.uid, rec),
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, tilesPath);
    }
  }

  return {
    version: 1,
    upiId: localState.upiId,
    payeeName: localState.payeeName,
    preferredApp,
    paidTiles: mergedTiles,
    bestStreak,
    updatedAt: new Date().toISOString(),
  };
}

export async function savePaidTileToCloud(
  user: User,
  record: PaidTileRecord,
  nextPaidTiles: Record<string, PaidTileRecord>,
  bestStreak: number,
  preferredApp: UpiAppId | null
): Promise<void> {
  const path = `users/${user.uid}/paidTiles/${record.amount}`;
  try {
    const batch = writeBatch(db);
    batch.update(
      doc(db, 'users', user.uid),
      buildProfileFields(user, nextPaidTiles, bestStreak, preferredApp)
    );
    batch.set(doc(db, 'users', user.uid, 'paidTiles', String(record.amount)), {
      ...buildTileFields(user.uid, record),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removePaidTileFromCloud(
  user: User,
  amount: number,
  nextPaidTiles: Record<string, PaidTileRecord>,
  bestStreak: number,
  preferredApp: UpiAppId | null
): Promise<void> {
  const path = `users/${user.uid}/paidTiles/${amount}`;
  try {
    const batch = writeBatch(db);
    batch.update(
      doc(db, 'users', user.uid),
      buildProfileFields(user, nextPaidTiles, bestStreak, preferredApp)
    );
    batch.delete(doc(db, 'users', user.uid, 'paidTiles', String(amount)));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function replaceCloudProgress(
  user: User,
  previousPaidTiles: Record<string, PaidTileRecord>,
  nextPaidTiles: Record<string, PaidTileRecord>,
  bestStreak: number,
  preferredApp: UpiAppId | null
): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const toDelete = Object.keys(previousPaidTiles).filter(
      (k) => !nextPaidTiles[k]
    );
    const toUpsert = Object.values(nextPaidTiles);

    const ops: Array<{ type: 'delete'; id: string } | { type: 'set'; record: PaidTileRecord }> = [
      ...toDelete.map((id) => ({ type: 'delete' as const, id })),
      ...toUpsert.map((record) => ({ type: 'set' as const, record })),
    ];

    // Commit in safe chunks of 400 (below Firestore 500-op batch limit)
    for (let i = 0; i < ops.length; i += 400) {
      const chunk = ops.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const op of chunk) {
        if (op.type === 'delete') {
          batch.delete(doc(db, 'users', user.uid, 'paidTiles', op.id));
        } else {
          const isExisting = Boolean(previousPaidTiles[String(op.record.amount)]);
          if (isExisting) {
            const tileFields = buildTileFields(user.uid, op.record);
            batch.update(doc(db, 'users', user.uid, 'paidTiles', String(op.record.amount)), {
              dateKey: tileFields.dateKey,
              paidAt: tileFields.paidAt,
              app: tileFields.app,
            });
          } else {
            batch.set(doc(db, 'users', user.uid, 'paidTiles', String(op.record.amount)), {
              ...buildTileFields(user.uid, op.record),
              createdAt: serverTimestamp(),
            });
          }
        }
      }
      await batch.commit();
    }

    const profileBatch = writeBatch(db);
    profileBatch.update(
      doc(db, 'users', user.uid),
      buildProfileFields(user, nextPaidTiles, bestStreak, preferredApp)
    );
    await profileBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
