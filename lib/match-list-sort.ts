// Order for the home "recent matches" list: live matches first, then finished
// ones, newest first inside each group. Duplicates (same id) are dropped and
// ties keep a fixed order, so a refresh never reshuffles equal rows.

interface ListMatch {
  id?: unknown
  isCompleted?: unknown
  createdAt?: unknown
}

function createdTime(m: ListMatch): number {
  const t = new Date(m.createdAt as string).getTime()
  return Number.isFinite(t) ? t : 0
}

export function sortMatchesForList<T extends ListMatch>(list: T[]): T[] {
  const seen = new Set<string>()
  const unique: T[] = []
  for (const m of list ?? []) {
    if (!m) continue
    const key = String(m.id)
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(m)
  }
  return unique.sort((a, b) => {
    const aDone = a.isCompleted === true
    const bDone = b.isCompleted === true
    if (aDone !== bDone) return aDone ? 1 : -1
    const byDate = createdTime(b) - createdTime(a)
    if (byDate !== 0) return byDate
    return String(a.id).localeCompare(String(b.id))
  })
}
