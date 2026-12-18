// Fit-to-box font sizing for scoreboard text (TV / fullscreen scoreboard).

/**
 * Largest font size in [min, max] for which `fits(size)` is true, found by
 * binary search (fits must be monotonic: bigger text never fits better).
 * Returns `min` when even the smallest size does not fit.
 */
export function fitFontSize(fits: (size: number) => boolean, min: number, max: number, iterations = 12): number {
  if (max <= min) return min
  if (fits(max)) return max
  let lo = min
  let hi = max
  for (let i = 0; i < iterations; i++) {
    const mid = (lo + hi) / 2
    if (fits(mid)) lo = mid
    else hi = mid
  }
  return lo
}
