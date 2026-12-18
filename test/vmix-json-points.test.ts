import { describe, it, expect } from "vitest"
import { buildCourtVmixPayload } from "../lib/match-view"

function live(currentGame: Record<string, unknown>, settings: Record<string, unknown> = {}) {
  return {
    isCompleted: false,
    format: "doubles",
    settings: { sets: 3, scoringSystem: "classic", gamesPerSet: 6, tiebreakEnabled: true, goldenPointFormat: "none", ...settings },
    teamA: { players: [{ name: "A1" }, { name: "A2" }] },
    teamB: { players: [{ name: "B1" }, { name: "B2" }] },
    currentServer: { team: "teamA", playerIndex: 0 },
    score: { teamA: 0, teamB: 0, sets: [], currentSet: { teamA: 1, teamB: 1, games: [], currentGame, isTiebreak: false } },
  }
}

describe("vMix JSON: important / break point fields", () => {
  it("keeps the base type and adds label, count and break point", () => {
    const d = buildCourtVmixPayload(live({ teamA: 15, teamB: 40 }), 1)
    expect(d.important_point_type).toBe("GAME POINT")
    expect(d.important_point_label).toBe("2 GAME POINTS")
    expect(d.important_point_count).toBe(2)
    expect(d.is_break_point).toBe("True")
    expect(d.break_point_count).toBe(2)
    expect(d.break_point_label).toBe("2 BREAK POINTS")
    expect(d.is_golden_point).toBe("False")
  })

  it("flags golden and star points", () => {
    const golden = buildCourtVmixPayload(live({ teamA: 40, teamB: 40 }, { goldenPointFormat: "first-deuce" }), 1)
    expect(golden.important_point_label).toBe("GOLDEN POINT")
    expect(golden.deciding_point).toBe("GOLDEN POINT")
    expect(golden.is_golden_point).toBe("True")
    const star = buildCourtVmixPayload(live({ teamA: 40, teamB: 40, deuceCount: 2 }, { goldenPointFormat: "third-deuce" }), 1)
    expect(star.important_point_label).toBe("STAR POINT")
    expect(star.deciding_point).toBe("STAR POINT")
  })
})
