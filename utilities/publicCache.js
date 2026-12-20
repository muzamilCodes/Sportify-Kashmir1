/**
 * Lightweight in-memory TTL cache with in-flight request coalescing for public GET routes.
 * Reduces repeated MongoDB Atlas round-trips on Render while allowing instant invalidation
 * whenever admin mutations change catalog, banner, post, or store settings data.
 */

const MAX_ENTRIES = 200;
const store = new Map();
const inFlight = new Map();

function pruneIfFull() {
  if (store.size < MAX_ENTRIES) return;
  const now = Date.now();
  for (const [k, entry] of store) {
    if (!entry || entry.expiresAt <= now) {
      store.delete(k);
    }
  }
  while (store.size >= MAX_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}

function get(key) {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    store.delete(key);
    return undefined;
  }
  return entry.value;
}

function set(key, value, ttlMs = 60_000) {
  if (value === undefined) return value;
  pruneIfFull();
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

function delPrefix(prefix) {
  if (!prefix) return;
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
  for (const key of inFlight.keys()) {
    if (key.startsWith(prefix)) inFlight.delete(key);
  }
}

function clear() {
  store.clear();
  inFlight.clear();
}

async function getOrSet(key, ttlMs, loader) {
  const cached = get(key);
  if (cached !== undefined) return cached;

  const pending = inFlight.get(key);
  if (pending) return pending;

  const promise = Promise.resolve()
    .then(loader)
    .then((result) => {
      if (result !== undefined) set(key, result, ttlMs);
      return result;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, promise);
  return promise;
}

module.exports = {
  get,
  set,
  delPrefix,
  clear,
  getOrSet,
};
