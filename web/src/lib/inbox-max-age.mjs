/**
 * The pipeline inbox's "remove old postings" switch: the saved setting, the
 * age rule, and the removal run. Removal is the ordinary Skip write, so a
 * removed row stays in data/pipeline.md as `- [x]` and scan does not re-add it.
 */
export const INBOX_MAX_AGE_STORAGE_KEY = "career-ops:inbox-max-age";
export const INBOX_KEEP_STORAGE_KEY = "career-ops:inbox-keep";
/** @type {Readonly<{ on: boolean, days: number }>} */
export const DEFAULT_INBOX_MAX_AGE = Object.freeze({ on: false, days: 7 });
export const MAX_INBOX_DAYS = 365;

/**
 * A whole number of days from 1 to 365, or null.
 * @param {unknown} value
 * @returns {number | null}
 */
export function parseMaxAgeDays(value) {
  const text = String(value ?? "").trim();
  if (!/^\d{1,3}$/.test(text)) return null;
  const days = Number(text);
  return days >= 1 && days <= MAX_INBOX_DAYS ? days : null;
}

/**
 * Anything unreadable is OFF: a damaged setting must never remove rows.
 * @param {Pick<Storage, "getItem"> | null | undefined} storage
 * @returns {{ on: boolean, days: number }}
 */
export function readInboxMaxAge(storage) {
  try {
    const saved = JSON.parse(storage?.getItem(INBOX_MAX_AGE_STORAGE_KEY) ?? "null");
    const days = parseMaxAgeDays(saved?.days);
    return days === null ? DEFAULT_INBOX_MAX_AGE : { on: saved.on === true, days };
  } catch {
    return DEFAULT_INBOX_MAX_AGE;
  }
}

/**
 * @param {Pick<Storage, "setItem"> | null | undefined} storage
 * @param {{ on: boolean, days: number }} setting
 */
export function writeInboxMaxAge(storage, setting) {
  try {
    storage?.setItem(INBOX_MAX_AGE_STORAGE_KEY, JSON.stringify(setting));
  } catch {
    /* blocked or full: the setting still holds for this visit */
  }
}

/**
 * Postings the user added by link. The switch leaves them alone, or bringing
 * back an old one would remove it again on the next visit.
 * @param {Pick<Storage, "getItem"> | null | undefined} storage
 * @returns {string[]}
 */
export function readInboxKeep(storage) {
  try {
    const saved = JSON.parse(storage?.getItem(INBOX_KEEP_STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((url) => typeof url === "string") : [];
  } catch {
    return [];
  }
}

/** @param {Pick<Storage, "getItem" | "setItem">} storage @param {string} url */
export function keepInInbox(storage, url) {
  try {
    storage.setItem(INBOX_KEEP_STORAGE_KEY, JSON.stringify([...new Set([...readInboxKeep(storage), url])]));
  } catch {
    /* blocked or full */
  }
}

/**
 * Posted MORE than `days` days ago. A posting with no known date is kept.
 * @param {number | null} age whole days since posting (daysSince)
 * @param {{ on: boolean, days: number }} setting
 */
export function isTooOld(age, setting) {
  return setting.on && age !== null && age > setting.days;
}

/**
 * Remove URLs one at a time, stopping on cancel or on the first failure.
 * ponytail: one request per row, because every write takes the same file lock
 * and a parallel burst times out. Add a bulk route if thousands of rows is slow.
 * @param {string[]} urls
 * @param {(url: string) => Promise<void>} remove
 * @param {() => boolean} cancelled
 * @returns {Promise<{ removed: string[], failed: boolean }>}
 */
export async function removeInOrder(urls, remove, cancelled) {
  const removed = [];
  for (const url of urls) {
    if (cancelled()) break;
    try {
      await remove(url);
    } catch {
      return { removed, failed: true };
    }
    removed.push(url);
  }
  return { removed, failed: false };
}
