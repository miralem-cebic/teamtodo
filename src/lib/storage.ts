// Keys from before the rename to teamtodo are migrated on first read, so that existing
// installations keep their settings. Storage can be unavailable (private windows, blocked site data).

export function readStorage(key: string, legacyKey: string): string | null {
  try {
    const current = localStorage.getItem(key);
    if (current !== null) return current;
    const legacy = localStorage.getItem(legacyKey);
    if (legacy !== null) {
      localStorage.setItem(key, legacy);
      localStorage.removeItem(legacyKey);
    }
    return legacy;
  } catch {
    return null;
  }
}

// Values in browser storage are untrusted like the data folder: parse them into `unknown`,
// then check their shape before use (baseline rule TS-022).

/** The parsed value, or undefined when there is none or it is not JSON. */
export function parseStored(raw: string | null | undefined): unknown {
  if (raw === null || raw === undefined) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The strings of a list; anything that is not a list has none. */
export const stringItems = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
