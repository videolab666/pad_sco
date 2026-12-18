import { describe, it, expect } from "vitest"
import { applyScoreIncrement, isGamePoint, switchServer } from "../lib/scoring-logic"
import { applyPointWithExtras } from "../lib/apply-point"
import { applyTiebreakChoice, shouldAskTiebreakTargetChoice } from "../lib/tiebreak-format"
import { getFast4Defaults } from "../lib/match-format-rules"

type Team = "teamA" | "teamB"

function base(settings: Record<string, unknown> = {}, format: "singles" | "doubles" = "singles"): any {
  return {
    id: "m", isCompleted: false, winner: null, format,
    settings: { sets: 3, scoringSystem: "classic", gamesPerSet: 6, tiebreakEnabled: true, tiebreakAt: "6-6", tiebreakLength: 7, finalSetFinish: "standard-7", goldenPointFormat: "none", tiebreakFormat: "two-clear", ...settings },
    teamA: { players: [{ name: "A1" }, { name: "A2" }] },
    teamB: { players: [{ name: "B1" }, { name: "B2" }] },
    currentServer: { team: "teamA", playerIndex: 0 },
    courtSides: { teamA: "left", teamB: "right" },
    score: { teamA: 0, teamB: 0, sets: [], currentSet: { teamA: 0, teamB: 0, games: [], currentGame: { teamA: 0, teamB: 0 }, isTiebreak: false } },
  }
}

/** Every game held by its server until 6-6. */
function toTiebreak(m: any): any {
  while (!m.score.currentSet.isTiebreak) {
    const s = m.currentServer.team as Team
    for (let i = 0; i < 4; i++) m = applyScoreIncrement(m, s)
  }
  return m
}

/** Tiebreak won by A: B scores `lost` points first, then A wins out. */
function finishTiebreak(m: any, lost: number, won = 7): any {
  for (let i = 0; i < lost; i++) m = applyScoreIncrement(m, "teamB")
  for (let i = 0; i < won; i++) m = applyScoreIncrement(m, "teamA")
  return m
}

const key = (s: any) => `${s.team}:${s.playerIndex}`

describe("serve after a tiebreak (rules: the first receiver of the tiebreak serves first)", () => {
  for (const lost of [0, 1, 2, 3, 4, 5]) {
    it(`singles, tiebreak 7-${lost}`, () => {
      let m = toTiebreak(base())
      const first = m.currentServer.team
      m = finishTiebreak(m, lost)
      expect(m.score.sets).toHaveLength(1)
      expect(m.currentServer.team).toBe(first === "teamA" ? "teamB" : "teamA")
    })
  }

  for (const lost of [0, 1, 2, 3]) {
    it(`doubles, tiebreak 7-${lost}: next in the rotation after the tiebreak's first server`, () => {
      let m = toTiebreak(base({}, "doubles"))
      const expected = { currentServer: { ...m.currentServer }, format: "doubles" } as any
      switchServer(expected)
      m = finishTiebreak(m, lost)
      expect(key(m.currentServer)).toBe(key(expected.currentServer))
    })
  }

  it("a long tiebreak (9-7) too", () => {
    let m = toTiebreak(base())
    const first = m.currentServer.team
    for (let i = 0; i < 6; i++) { m = applyScoreIncrement(m, "teamA"); m = applyScoreIncrement(m, "teamB") }
    m = applyScoreIncrement(m, "teamB")
    m = applyScoreIncrement(m, "teamA")
    m = applyScoreIncrement(m, "teamA")
    m = applyScoreIncrement(m, "teamA")
    expect(m.score.sets).toHaveLength(1)
    expect(m.currentServer.team).toBe(first === "teamA" ? "teamB" : "teamA")
  })

  it('"continue" keeps the plain rotation (simplified rules)', () => {
    let m = toTiebreak(base({ serveAfterTiebreak: "continue" }))
    m = finishTiebreak(m, 1) // 8 points → server of the last point keeps rotating
    const lastPointServer = m.currentServer.team
    let ref = toTiebreak(base())
    ref = finishTiebreak(ref, 1)
    expect(lastPointServer).not.toBe(ref.currentServer.team)
  })
})

describe('receiver-select tiebreak ("receiver picks 1 or 2")', () => {
  const settings = { tiebreakFormat: "receiver-select-1-or-2" }

  function tiebreakAt(m: any, a: number, b: number) {
    m.score.currentSet = { teamA: 6, teamB: 6, games: [], currentGame: { teamA: a, teamB: b }, isTiebreak: true }
    return m
  }

  it("asks only at a level score one point short of the target (6-6 to 7)", () => {
    expect(shouldAskTiebreakTargetChoice(tiebreakAt(base(settings), 6, 5))).toBe(false)
    expect(shouldAskTiebreakTargetChoice(tiebreakAt(base(settings), 5, 5))).toBe(false)
    expect(shouldAskTiebreakTargetChoice(tiebreakAt(base(settings), 6, 6))).toBe(true)
  })

  it("the scoreboard stages the choice when the score reaches 6-6", () => {
    let m = tiebreakAt(base(settings), 6, 5)
    m = applyPointWithExtras(m, "teamB")
    expect(m.pendingTiebreakChoice).toBeTruthy()
  })

  it("choice 2 → play to 8, first to 8 wins (no two-point margin); settings stay untouched", () => {
    let m = applyTiebreakChoice({ ...tiebreakAt(base(settings), 6, 6), pendingTiebreakChoice: { baseTarget: 7, options: [1, 2], receiverTeam: "teamB" } }, 2)
    expect(m.settings.tiebreakLength).toBe(7)
    expect(m.pendingTiebreakChoice).toBeUndefined()
    m = applyScoreIncrement(m, "teamA") // 7-6: not over
    expect(m.score.sets).toHaveLength(0)
    expect(isGamePoint(m)).toBe("teamA")
    expect(shouldAskTiebreakTargetChoice(m)).toBe(false) // asked once per tiebreak
    m = applyScoreIncrement(m, "teamB") // 7-7
    expect(shouldAskTiebreakTargetChoice(m)).toBe(false)
    m = applyScoreIncrement(m, "teamB") // 7-8: B reaches 8 → wins
    expect(m.score.sets).toHaveLength(1)
    expect(m.score.sets[0].winner).toBe("teamB")
    // The next tiebreak starts from the configured length again.
    expect(m.score.currentSet.tiebreakPlus).toBeUndefined()
  })

  it("choice 1 → the next point decides", () => {
    let m = applyTiebreakChoice({ ...tiebreakAt(base(settings), 6, 6), pendingTiebreakChoice: { baseTarget: 7, options: [1, 2], receiverTeam: "teamB" } }, 1)
    expect(isGamePoint(m)).toBe("both")
    m = applyScoreIncrement(m, "teamA")
    expect(m.score.sets).toHaveLength(1)
  })
})

describe("Fast4 defaults", () => {
  it("tiebreak at 3-3 to 5 points with a deciding point at 4-4", () => {
    expect(getFast4Defaults()).toEqual({ gamesPerSet: "4", tiebreakAt: "3-3", tiebreakLength: "5", tiebreakFormat: "sudden-death" })
  })
})
