import { hydrateCareerState } from '../engine/staffAndRules';
import type { CareerState } from '../types/game';

export const OFFLINE_SAVE_SLOT_KEYS = [
  'pxf_offline_save_slot_1',
  'pxf_offline_save_slot_2',
] as const;

export const OFFLINE_META_SLOT_KEYS = [
  'pxf_offline_meta_slot_1',
  'pxf_offline_meta_slot_2',
] as const;

export const QUICK_CAREER_STORAGE_KEY = 'pixel_manajer_career_v4';
export const QUICK_CAREER_META_KEY = 'pxf_quick_career_meta';

const IDB_NAME = 'pxf_offline_saves_db';
const IDB_VERSION = 1;
const IDB_STORE = 'careers';
const IDB_KEY_SLOTS = ['slot_1', 'slot_2'] as const;
const IDB_KEY_QUICK = 'quick_resume';

export type SaveSlotIndex = 0 | 1;

export interface OfflineSaveMeta {
  slotIndex: SaveSlotIndex;
  clubId: string;
  clubName: string;
  clubPrimaryColor: string;
  clubSecondaryColor: string;
  leagueName: string;
  divName: string;
  seasonLabel: string;
  currentDateISO: string;
  managerName: string;
  savedAtISO: string;
}

export interface OfflineSaveEnvelope {
  version: 3;
  meta: OfflineSaveMeta;
  career: CareerState | null;
}

function getSafeStorage(customStorage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
  if (customStorage) return customStorage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function buildSaveMeta(career: CareerState, slotIndex: SaveSlotIndex): OfflineSaveMeta {
  const league = career.leagues[career.userLeagueKey];
  const div = league?.divisions[career.userDivIndex];
  const club = div?.clubs.find((c) => c.id === career.userClubId);

  return {
    slotIndex,
    clubId: career.userClubId,
    clubName: club?.name || 'Klub Karir',
    clubPrimaryColor: club?.primaryColor || '#10b981',
    clubSecondaryColor: club?.secondaryColor || '#f8fafc',
    leagueName: league?.name || 'Liga',
    divName: div?.name || 'Divisi 1',
    seasonLabel: career.seasonLabel,
    currentDateISO: career.currentDateISO,
    managerName: career.manager?.name || 'Manager',
    savedAtISO: new Date().toISOString(),
  };
}

function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openSavesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!hasIndexedDb()) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

async function idbPut(key: string, value: unknown): Promise<void> {
  const db = await openSavesDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error('IndexedDB put failed'));
    });
  } finally {
    db.close();
  }
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openSavesDb();
  try {
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error || new Error('IndexedDB get failed'));
    });
  } finally {
    db.close();
  }
}

async function idbDelete(key: string): Promise<void> {
  const db = await openSavesDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error('IndexedDB delete failed'));
    });
  } finally {
    db.close();
  }
}

/**
 * Synchronous slot listing reads lightweight metadata from localStorage (zero quota issues)
 * or full envelopes when a custom Storage (like unit tests) is supplied.
 */
export function listOfflineSaveSlots(
  customStorage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
): [OfflineSaveEnvelope | null, OfflineSaveEnvelope | null] {
  const storage = getSafeStorage(customStorage);
  if (!storage) return [null, null];

  const readOne = (idx: SaveSlotIndex): OfflineSaveEnvelope | null => {
    try {
      const metaRaw = storage.getItem(OFFLINE_META_SLOT_KEYS[idx]);
      if (metaRaw) {
        const meta = JSON.parse(metaRaw) as OfflineSaveMeta;
        if (meta && meta.clubName) {
          return { version: 3, meta, career: null };
        }
      }
      const raw = storage.getItem(OFFLINE_SAVE_SLOT_KEYS[idx]);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as OfflineSaveEnvelope;
      if (!parsed || !parsed.meta) return null;
      return parsed;
    } catch {
      return null;
    }
  };

  return [readOne(0), readOne(1)];
}

/**
 * Synchronous slot save (used by unit tests with customStorage).
 * In browsers with 14+ MB career states, use saveCareerToSlotAsync (IndexedDB).
 */
export function saveCareerToSlot(
  career: CareerState,
  slotIndex: SaveSlotIndex,
  customStorage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
): OfflineSaveEnvelope | null {
  const storage = getSafeStorage(customStorage);
  if (!storage) return null;

  const meta = buildSaveMeta(career, slotIndex);
  const envelope: OfflineSaveEnvelope = {
    version: 3,
    meta,
    career,
  };

  try {
    storage.setItem(OFFLINE_META_SLOT_KEYS[slotIndex], JSON.stringify(meta));
    storage.setItem(OFFLINE_SAVE_SLOT_KEYS[slotIndex], JSON.stringify(envelope));
    storage.setItem(QUICK_CAREER_STORAGE_KEY, JSON.stringify(career));
    return envelope;
  } catch {
    return null;
  }
}

export function loadCareerFromSlot(
  slotIndex: SaveSlotIndex,
  customStorage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
): CareerState | null {
  const storage = getSafeStorage(customStorage);
  if (!storage) return null;

  try {
    const raw = storage.getItem(OFFLINE_SAVE_SLOT_KEYS[slotIndex]);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineSaveEnvelope;
    if (!parsed?.career?.leagues || !parsed?.career?.userClubId) return null;
    const hydrated = hydrateCareerState(parsed.career);
    try {
      storage.setItem(QUICK_CAREER_STORAGE_KEY, JSON.stringify(hydrated));
    } catch {
      // ignore quota error
    }
    return hydrated;
  } catch {
    return null;
  }
}

export function deleteOfflineSaveSlot(
  slotIndex: SaveSlotIndex,
  customStorage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
): boolean {
  const storage = getSafeStorage(customStorage);
  if (!storage) return false;

  try {
    const targetRaw = storage.getItem(OFFLINE_SAVE_SLOT_KEYS[slotIndex]);
    const targetMetaRaw = storage.getItem(OFFLINE_META_SLOT_KEYS[slotIndex]);
    let targetClubId: string | null = null;
    let targetDate: string | null = null;

    if (targetMetaRaw) {
      try {
        const m = JSON.parse(targetMetaRaw) as OfflineSaveMeta;
        targetClubId = m?.clubId || null;
        targetDate = m?.currentDateISO || null;
      } catch {
        // ignore
      }
    }
    if (!targetClubId && targetRaw) {
      try {
        const parsed = JSON.parse(targetRaw) as OfflineSaveEnvelope;
        targetClubId = parsed?.career?.userClubId || null;
        targetDate = parsed?.career?.currentDateISO || null;
      } catch {
        targetClubId = null;
      }
    }

    storage.removeItem(OFFLINE_SAVE_SLOT_KEYS[slotIndex]);
    storage.removeItem(OFFLINE_META_SLOT_KEYS[slotIndex]);

    const otherMeta = storage.getItem(OFFLINE_META_SLOT_KEYS[slotIndex === 0 ? 1 : 0]);
    const otherSlot = storage.getItem(OFFLINE_SAVE_SLOT_KEYS[slotIndex === 0 ? 1 : 0]);
    const hasOtherSlot = Boolean(otherMeta || otherSlot);

    const quickMetaRaw = storage.getItem(QUICK_CAREER_META_KEY);
    if (quickMetaRaw) {
      try {
        const qm = JSON.parse(quickMetaRaw) as { clubId?: string; currentDateISO?: string };
        if (
          !hasOtherSlot ||
          (targetClubId && qm.clubId === targetClubId && qm.currentDateISO === targetDate)
        ) {
          storage.removeItem(QUICK_CAREER_META_KEY);
        }
      } catch {
        storage.removeItem(QUICK_CAREER_META_KEY);
      }
    }

    const quickRaw = storage.getItem(QUICK_CAREER_STORAGE_KEY);
    if (quickRaw) {
      try {
        const quickParsed = JSON.parse(quickRaw) as CareerState;
        if (
          !hasOtherSlot ||
          (targetClubId &&
            quickParsed.userClubId === targetClubId &&
            quickParsed.currentDateISO === targetDate)
        ) {
          storage.removeItem(QUICK_CAREER_STORAGE_KEY);
        }
      } catch {
        storage.removeItem(QUICK_CAREER_STORAGE_KEY);
      }
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Browser-grade IndexedDB async APIs (supports full 14+ MB career states cleanly offline).
 */
export async function saveCareerToSlotAsync(
  career: CareerState,
  slotIndex: SaveSlotIndex
): Promise<OfflineSaveEnvelope | null> {
  const storage = getSafeStorage();
  const meta = buildSaveMeta(career, slotIndex);
  const envelope: OfflineSaveEnvelope = { version: 3, meta, career };

  if (hasIndexedDb()) {
    try {
      await idbPut(IDB_KEY_SLOTS[slotIndex], envelope);
      await idbPut(IDB_KEY_QUICK, career);
      if (storage) {
        storage.removeItem(OFFLINE_SAVE_SLOT_KEYS[slotIndex]);
        storage.removeItem(QUICK_CAREER_STORAGE_KEY);
        storage.setItem(OFFLINE_META_SLOT_KEYS[slotIndex], JSON.stringify(meta));
        storage.setItem(
          QUICK_CAREER_META_KEY,
          JSON.stringify({ clubId: career.userClubId, currentDateISO: career.currentDateISO })
        );
      }
      return { version: 3, meta, career: null };
    } catch {
      return null;
    }
  }

  return saveCareerToSlot(career, slotIndex);
}

export async function loadCareerFromSlotAsync(
  slotIndex: SaveSlotIndex
): Promise<CareerState | null> {
  if (hasIndexedDb()) {
    try {
      const envelope = await idbGet<OfflineSaveEnvelope>(IDB_KEY_SLOTS[slotIndex]);
      if (envelope?.career?.leagues && envelope.career.userClubId) {
        const hydrated = hydrateCareerState(envelope.career);
        await idbPut(IDB_KEY_QUICK, hydrated);
        const storage = getSafeStorage();
        if (storage) {
          storage.setItem(
            QUICK_CAREER_META_KEY,
            JSON.stringify({
              clubId: hydrated.userClubId,
              currentDateISO: hydrated.currentDateISO,
            })
          );
        }
        return hydrated;
      }
    } catch {
      // fall through to localStorage
    }
  }

  return loadCareerFromSlot(slotIndex);
}

export async function deleteOfflineSaveSlotAsync(slotIndex: SaveSlotIndex): Promise<boolean> {
  const storage = getSafeStorage();
  let targetClubId: string | null = null;
  let targetDate: string | null = null;
  if (storage) {
    try {
      const rawMeta = storage.getItem(OFFLINE_META_SLOT_KEYS[slotIndex]);
      if (rawMeta) {
        const m = JSON.parse(rawMeta) as OfflineSaveMeta;
        targetClubId = m?.clubId || null;
        targetDate = m?.currentDateISO || null;
      }
    } catch {
      // ignore
    }
  }

  deleteOfflineSaveSlot(slotIndex);

  if (hasIndexedDb()) {
    try {
      await idbDelete(IDB_KEY_SLOTS[slotIndex]);
      const otherMeta = storage?.getItem(OFFLINE_META_SLOT_KEYS[slotIndex === 0 ? 1 : 0]);
      const quickCareer = await idbGet<CareerState>(IDB_KEY_QUICK);
      if (
        !otherMeta ||
        (quickCareer &&
          targetClubId &&
          quickCareer.userClubId === targetClubId &&
          quickCareer.currentDateISO === targetDate)
      ) {
        await idbDelete(IDB_KEY_QUICK);
        storage?.removeItem(QUICK_CAREER_META_KEY);
      }
    } catch {
      // ignore
    }
  }
  return true;
}

export async function saveQuickCareerAsync(career: CareerState): Promise<void> {
  const storage = getSafeStorage();
  if (hasIndexedDb()) {
    try {
      await idbPut(IDB_KEY_QUICK, career);
      if (storage) {
        storage.removeItem(QUICK_CAREER_STORAGE_KEY);
        storage.setItem(
          QUICK_CAREER_META_KEY,
          JSON.stringify({ clubId: career.userClubId, currentDateISO: career.currentDateISO })
        );
      }
      return;
    } catch {
      // ignore
    }
  }
  if (storage) {
    try {
      storage.setItem(QUICK_CAREER_STORAGE_KEY, JSON.stringify(career));
    } catch {
      // ignore quota error
    }
  }
}

export async function loadQuickCareerAsync(): Promise<CareerState | null> {
  if (hasIndexedDb()) {
    try {
      const quick = await idbGet<CareerState>(IDB_KEY_QUICK);
      if (quick && quick.version === 4 && quick.leagues && quick.userClubId) {
        return hydrateCareerState(quick);
      }
    } catch {
      // ignore
    }
  }

  const storage = getSafeStorage();
  if (storage) {
    try {
      const raw = storage.getItem(QUICK_CAREER_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CareerState;
      return parsed && parsed.version === 4 ? hydrateCareerState(parsed) : null;
    } catch {
      return null;
    }
  }
  return null;
}

export async function listOfflineSaveSlotsAsync(): Promise<
  [OfflineSaveEnvelope | null, OfflineSaveEnvelope | null]
> {
  const syncList = listOfflineSaveSlots();
  if (!hasIndexedDb()) return syncList;

  const verifyOne = async (idx: SaveSlotIndex): Promise<OfflineSaveEnvelope | null> => {
    try {
      const env = await idbGet<OfflineSaveEnvelope>(IDB_KEY_SLOTS[idx]);
      if (env?.meta) {
        const storage = getSafeStorage();
        if (storage && !storage.getItem(OFFLINE_META_SLOT_KEYS[idx])) {
          storage.setItem(OFFLINE_META_SLOT_KEYS[idx], JSON.stringify(env.meta));
        }
        return { version: 3, meta: env.meta, career: null };
      }
    } catch {
      // fall back
    }
    return syncList[idx];
  };

  return [await verifyOne(0), await verifyOne(1)];
}
