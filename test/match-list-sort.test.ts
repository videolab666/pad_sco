import { describe, it, expect } from "vitest"
import { sortMatchesForList } from "../lib/match-list-sort"

describe("sortMatchesForList", () => {
  it("puts live matches first, then finished, newest first in each group", () => {
    const list = [
      { id: "old-done", isCompleted: true, createdAt: "2026-08-01T10:00:00Z" },
      { id: "live-6h", isCompleted: false, createdAt: "2026-12-18T09:00:00Z" },
      { id: "done-2h", isCompleted: true, createdAt: "2026-12-18T13:00:00Z" },
      { id: "live-2h", isCompleted: false, createdAt: "2026-12-18T13:00:00Z" },
    ]
    expect(sortMatchesForList(list).map((m) => m.id)).toEqual(["live-2h", "live-6h", "done-2h", "old-done"])
  })

  it("drops duplicates and survives missing / bad dates and statuses", () => {
    const list = [
      { id: "a", isCompleted: undefined, createdAt: "not a date" },
      { id: "b", isCompleted: true, createdAt: "2026-12-01T00:00:00Z" },
      { id: "a", isCompleted: undefined, createdAt: "not a date" },
      { id: "c", isCompleted: "true", createdAt: undefined },
    ]
    const ids = sortMatchesForList(list).map((m) => m.id)
    expect(ids).toEqual(["a", "c", "b"]) // only a real `true` counts as finished
  })

  it("is stable for equal rows: a refresh with the same data keeps the order", () => {
    const list = [
      { id: "x", isCompleted: false, createdAt: "2026-12-18T13:00:00Z" },
      { id: "y", isCompleted: false, createdAt: "2026-12-18T13:00:00Z" },
    ]
    expect(sortMatchesForList(list).map((m) => m.id)).toEqual(sortMatchesForList([...list].reverse()).map((m) => m.id))
  })
})
