import { describe, it, expect } from "vitest"
import { getLastMatchAction } from "@/lib/match-action-label"
import type { Match, MatchEvent } from "@/lib/types"

const match = { teamA: { players: [{ name: "Иванов" }, { name: "Петров" }] }, teamB: { players: [{ name: "Smith" }] } }
const event = (type: MatchEvent["type"], payload: Record<string, unknown> = {}): MatchEvent => ({ id: type, at: "2026-09-14T10:00:00Z", type, setIndex: 0, gameIndex: 0, payload })
const withEvents = (events: MatchEvent[]) => ({ ...match, events }) as Match

describe("last match action", () => {
  it("uses journal order and the actual team, regardless of court position", () => {
    const point = { ...event("point"), actor: "teamA" as const }
    expect(getLastMatchAction(withEvents([point]), "ru")).toBe("Очко Иванов / Петров")
  })
  it("describes an undo as an undo, rather than showing the earlier point", () => {
    expect(getLastMatchAction(withEvents([{ ...event("point"), actor: "teamA" }, event("undo", { undoneEventType: "point" })]), "ru")).toBe("Последнее очко отменено")
  })
  it("does not invent an action for an empty journal", () => {
    expect(getLastMatchAction(withEvents([]), "ru")).toBeNull()
  })
  it("localizes non-point actions", () => {
    expect(getLastMatchAction(withEvents([event("toss")]), "en")).toBe("Toss completed")
    expect(getLastMatchAction(withEvents([event("manual-score-edit")]), "uk")).toBe("Рахунок скориговано")
  })
})
