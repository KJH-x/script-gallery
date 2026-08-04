function resolveStorage(storage) {
  return storage === undefined ? globalThis.localStorage : storage;
}

export function readStoredString(key, fallback, allowedValues, storage) {
  try {
    const value = resolveStorage(storage).getItem(key);
    if (value === null) return fallback;
    if (allowedValues && !allowedValues.includes(value)) return fallback;
    return value;
  } catch {
    return fallback;
  }
}

export function readStoredStringSet(key, storage) {
  try {
    const raw = resolveStorage(storage).getItem(key);
    if (raw === null) return new Set();

    const values = JSON.parse(raw);
    if (!Array.isArray(values) || values.some((value) => typeof value !== "string")) {
      return new Set();
    }
    return new Set(values);
  } catch {
    return new Set();
  }
}

export function writeStoredString(key, value, storage) {
  try {
    resolveStorage(storage).setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function writeStoredJson(key, value, storage) {
  try {
    return writeStoredString(key, JSON.stringify(value), storage);
  } catch {
    return false;
  }
}
