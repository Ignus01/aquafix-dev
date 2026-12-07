// Supabase Auth storage in the iOS Keychain / Android Keystore
// (expo-secure-store), so the refresh token survives restarts and the app
// opens offline after the first sign-in. A session JSON can exceed what one
// SecureStore entry holds (about 2 KB on some devices), so values are split
// into chunks.
//
// Writes must never leave the key empty or half-written, even for a moment:
// Supabase rotates the refresh token on every refresh (about hourly), so a
// session lost or torn mid-write can't be recovered and the user has to sign
// in again. So:
//  - a new value is written as a new "generation" of chunks, and only then is
//    the pointer (`<key>.p` = "<gen>:<count>") switched to it in one write;
//    the old generation is deleted afterwards. A reader, or an app killed at
//    any point, sees either the whole old value or the whole new one.
//  - operations on the same key run one at a time, so a read never lands in
//    the middle of a write.
// Values stored by earlier versions (`<key>.n` + `<key>.<i>` chunks, or a
// plain `<key>`) are still read, and are cleaned up on the next write.
import * as SecureStore from "expo-secure-store";

const CHUNK = 1800;
const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

// SecureStore keys allow only [A-Za-z0-9._-].
const safe = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, "_");

const get = (k: string) => SecureStore.getItemAsync(k, OPTIONS);
const set = (k: string, v: string) => SecureStore.setItemAsync(k, v, OPTIONS);
const del = (k: string) => SecureStore.deleteItemAsync(k, OPTIONS);

// ---- One operation at a time per key -----------------------------------------
const queues = new Map<string, Promise<unknown>>();
function serial<T>(k: string, op: () => Promise<T>): Promise<T> {
  const prev = queues.get(k) ?? Promise.resolve();
  const next = prev.then(op, op);
  const tail = next.catch(() => undefined);
  queues.set(k, tail);
  void tail.then(() => {
    if (queues.get(k) === tail) queues.delete(k);
  });
  return next;
}

// ---- Layout ---------------------------------------------------------------------
type Pointer = { gen: string; count: number };

function parsePointer(raw: string | null): Pointer | null {
  if (!raw) return null;
  const i = raw.lastIndexOf(":");
  const count = Number(raw.slice(i + 1));
  if (i <= 0 || !Number.isInteger(count) || count < 0) return null;
  return { gen: raw.slice(0, i), count };
}

const newGen = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

async function readChunks(prefix: string, count: number): Promise<string | null> {
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const part = await get(`${prefix}.${i}`);
    if (part === null) return null;
    parts.push(part);
  }
  return parts.join("");
}

async function deleteChunks(prefix: string, count: number): Promise<void> {
  for (let i = 0; i < count; i++) await del(`${prefix}.${i}`);
}

// Removes what earlier versions of the app stored under this key.
async function deleteLegacy(k: string): Promise<void> {
  const legacyCount = Number(await get(`${k}.n`));
  if (legacyCount > 0) await deleteChunks(k, legacyCount);
  await del(`${k}.n`);
  await del(k);
}

async function read(k: string): Promise<string | null> {
  const ptr = parsePointer(await get(`${k}.p`));
  if (ptr) return readChunks(`${k}.${ptr.gen}`, ptr.count);
  // Earlier layouts.
  const legacyCount = await get(`${k}.n`);
  if (legacyCount !== null) return readChunks(k, Number(legacyCount));
  return get(k);
}

async function write(k: string, value: string): Promise<void> {
  const old = parsePointer(await get(`${k}.p`));
  const gen = newGen();
  const count = Math.ceil(value.length / CHUNK);
  for (let i = 0; i < count; i++) await set(`${k}.${gen}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK));
  await set(`${k}.p`, `${gen}:${count}`); // the switch: from here on the new value is live
  // Clean-up; failures here leave only unused entries behind.
  try {
    if (old) await deleteChunks(`${k}.${old.gen}`, old.count);
    await deleteLegacy(k);
  } catch {
    // ignore
  }
}

async function remove(k: string): Promise<void> {
  const ptr = parsePointer(await get(`${k}.p`));
  await del(`${k}.p`); // gone for readers first, then the chunks
  if (ptr) await deleteChunks(`${k}.${ptr.gen}`, ptr.count);
  await deleteLegacy(k);
}

// ---- Public API -----------------------------------------------------------------
export function getSecure(key: string): Promise<string | null> {
  const k = safe(key);
  return serial(k, () => read(k));
}

export function setSecure(key: string, value: string): Promise<void> {
  const k = safe(key);
  return serial(k, () => write(k, value));
}

export function removeSecure(key: string): Promise<void> {
  const k = safe(key);
  return serial(k, () => remove(k));
}

export const secureAuthStorage = {
  getItem: getSecure,
  setItem: setSecure,
  removeItem: removeSecure,
};
