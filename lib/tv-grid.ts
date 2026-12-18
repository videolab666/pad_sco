// Multi-court TV wall (/tv): pure helpers for the court list, grid size and
// per-tile scoreboard URLs. Each tile embeds /fullscreen-scoreboard/{n}.

export const DEFAULT_TV_COURTS = [1, 2, 3, 4]
export const MAX_TV_COURTS = 9
const MIN_COURT = 1
export const MAX_COURT = 10 // same range the court scoreboard accepts
/** Court choice remembered per device (TV), used when the URL has no ?courts. */
export const TV_COURTS_STORAGE_KEY = "tv_courts"

/** "1,2,5" → [1, 2, 5]. Invalid / duplicate entries are dropped; empty → default. */
export function parseTvCourts(raw: string | null | undefined): number[] {
  if (!raw) return [...DEFAULT_TV_COURTS]
  const courts: number[] = []
  for (const part of raw.split(",")) {
    const n = Number(part.trim())
    if (!Number.isInteger(n) || n < MIN_COURT || n > MAX_COURT || courts.includes(n)) continue
    courts.push(n)
    if (courts.length === MAX_TV_COURTS) break
  }
  return courts.length ? courts : [...DEFAULT_TV_COURTS]
}

/** Grid dimensions: 1 → 1×1, 2 → 2×1, 3–4 → 2×2, 5–6 → 3×2, 7–9 → 3×3. */
export function tvGridSize(count: number): { cols: number; rows: number } {
  const cols = Math.max(1, Math.ceil(Math.sqrt(count)))
  const rows = Math.max(1, Math.ceil(count / cols))
  return { cols, rows }
}

/**
 * Scoreboard URL for one tile. Display settings from the TV page URL
 * (theme, colors, language, …) are passed through; TV-only params are not.
 */
export function tvTileUrl(court: number, params: URLSearchParams): string {
  const tileParams = new URLSearchParams(params)
  tileParams.delete("courts")
  tileParams.delete("autoFullscreen")
  tileParams.set("tile", "1")
  return `/fullscreen-scoreboard/${court}?${tileParams.toString()}`
}

/** [3, 1, 2] → "1,2,3" (the ?courts value / stored choice). */
export function formatTvCourts(courts: number[]): string {
  return [...courts].sort((a, b) => a - b).join(",")
}

/** Toggle a court in the selection; adding stops at MAX_TV_COURTS. */
export function toggleTvCourt(courts: number[], court: number): number[] {
  if (courts.includes(court)) return courts.filter((c) => c !== court)
  if (courts.length >= MAX_TV_COURTS) return courts
  return [...courts, court].sort((a, b) => a - b)
}
