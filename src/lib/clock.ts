/** Catalog “now” for the original March 2026 mock timestamps. */
export const CATALOG_ANCHOR_MS = Date.parse("2026-03-16T18:00:00Z");

const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function factoryNowMs(): number {
  return Date.now();
}

export function factoryNowIso(): string {
  return new Date(factoryNowMs()).toISOString();
}

export function clockDeltaMs(nowMs = factoryNowMs()): number {
  return nowMs - CATALOG_ANCHOR_MS;
}

export function shiftIso(iso: string, deltaMs = clockDeltaMs()): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return iso;
  return new Date(time + deltaMs).toISOString();
}

export function shiftDateOnly(value: string, deltaMs = clockDeltaMs()): string {
  const time = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(time)) return value;
  return new Date(time + deltaMs).toISOString().slice(0, 10);
}

export function shiftDates<T>(value: T, deltaMs = clockDeltaMs()): T {
  return shiftValue(value, deltaMs) as T;
}

function shiftValue(value: unknown, deltaMs: number): unknown {
  if (typeof value === "string") {
    if (ISO_RE.test(value)) return shiftIso(value, deltaMs);
    if (DATE_RE.test(value)) return shiftDateOnly(value, deltaMs);
    return value;
  }
  if (Array.isArray(value)) return value.map((item) => shiftValue(item, deltaMs));
  if (value && typeof value === "object") {
    const next: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      next[key] = shiftValue(item, deltaMs);
    }
    return next;
  }
  return value;
}
