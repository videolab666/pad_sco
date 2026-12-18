import { describe, it, expect } from "vitest"
import {
  getFinalSetFinishOptions,
  getSetsToWin,
  isMatchTiebreakFormat,
  normalizeFinalSetFinish,
} from "../lib/match-format-rules"
import { applyScoreIncrement, getSetTargets, restartCurrentSet } from "../lib/scoring-logic"
import { reopenSetAt } from "../lib/match-adjust"

// "N + match tiebreak" only exists for an EVEN N: the match tiebreak decides a
// tie after N sets (2 + MT = best of 3, 4 + MT = best of 5). An odd N can never
// end level, so a stored "3 sets + match tiebreak" must not break the match.

function match(settings: Record<string, unknown>, sets: any[] = [], currentSet: Record<string, unknown> = {}) {
  const a = sets.filter((s) => s.winner === "teamA").length
  const b = sets.filter((s) => s.winner === "teamB").length
  return {
    id: "m", isCompleted: false, winner: null, format: "doubles",
    settings: { scoringSystem: "classic", gamesPerSet: 6, tiebreakEnabled: true, tiebreakAt: "6-6", tiebreakLength: 7, goldenPointFormat: "none", ...settings },
    currentServer: { team: "teamA", playerIndex: 0 },
    courtSides: { teamA: "left", teamB: "right" },
    score: { teamA: a, teamB: b, sets, currentSet: { teamA: 0, teamB: 0, games: [], currentGame: { teamA: 0, teamB: 0 }, isTiebreak: false, ...currentSet } },
  } as any
}

const won = (winner: "teamA" | "teamB") => ({ teamA: winner === "teamA" ? 6 : 3, teamB: winner === "teamB" ? 6 : 3, winner })

function playOut(m: any, plan: ("teamA" | "teamB")[]) {
  for (const p of plan) {
    if (m.isCompleted) break
    m = applyScoreIncrement(m, p)
  }
  return m
}

describe("final-set options by set count", () => {
  it("even sets: only match tiebreak choices", () => {
    expect(getFinalSetFinishOptions("2")).toEqual(["match-tiebreak-7", "match-tiebreak-10"])
    expect(getFinalSetFinishOptions("4")).toEqual(["match-tiebreak-7", "match-tiebreak-10"])
  })

  it("odd sets: deciding-set choices, no match tiebreak", () => {
    const odd = getFinalSetFinishOptions("3")
    expect(odd).toEqual(["standard-7", "standard-10", "games-to-12-7", "games-to-12-10", "no-tiebreak"])
    expect(getFinalSetFinishOptions("5")).toEqual(odd)
  })

  it("normalizes a value that does not fit the set count, keeping the tiebreak length", () => {
    expect(normalizeFinalSetFinish("2", "standard-7", 7)).toBe("match-tiebreak-7")
    expect(normalizeFinalSetFinish("2", undefined, 10)).toBe("match-tiebreak-10")
    expect(normalizeFinalSetFinish("2", "games-to-12-10", 10)).toBe("match-tiebreak-10")
    expect(normalizeFinalSetFinish("3", "match-tiebreak-10", 10)).toBe("standard-10")
    expect(normalizeFinalSetFinish("3", "match-tiebreak-7", 7)).toBe("standard-7")
    // Fitting values are kept as they are.
    expect(normalizeFinalSetFinish("2", "match-tiebreak-7", 10)).toBe("match-tiebreak-7")
    expect(normalizeFinalSetFinish("3", "no-tiebreak", 10)).toBe("no-tiebreak")
  })
})

describe("engine guard: odd sets never play a match tiebreak", () => {
  it("3 sets + stored match tiebreak = best of 3, not 2.5 sets", () => {
    const s = { sets: 3, finalSetTiebreak: true, finalSetFinish: "match-tiebreak-10", finalSetTiebreakLength: 10 }
    expect(isMatchTiebreakFormat(s)).toBe(false)
    expect(getSetsToWin(s)).toBe(2)

    // A wins set 1, B wins set 2, A wins set 3 → match over at 2-1.
    let m = match(s)
    m = playOut(m, [...Array(24).fill("teamA"), ...Array(24).fill("teamB"), ...Array(24).fill("teamA")])
    expect(m.isCompleted).toBe(true)
    expect(m.winner).toBe("teamA")
    expect(m.score.sets).toHaveLength(3)
  })

  it("even sets keep the match tiebreak", () => {
    expect(isMatchTiebreakFormat({ sets: 2, finalSetFinish: "match-tiebreak-10" })).toBe(true)
    expect(getSetsToWin({ sets: 2, finalSetFinish: "match-tiebreak-10" })).toBe(2)
  })
})

describe("the deciding set of an N + match tiebreak format is set N+1", () => {
  const mt = { sets: 2, finalSetTiebreak: true, finalSetFinish: "match-tiebreak-10", finalSetTiebreakLength: 10 }

  it("getSetTargets marks only the match tiebreak as deciding", () => {
    expect(getSetTargets(match(mt, [won("teamA")])).isDecidingSet).toBe(false)
    expect(getSetTargets(match(mt, [won("teamA"), won("teamB")])).isDecidingSet).toBe(true)
  })

  it("restartCurrentSet: the second set restarts as a normal set, the decider as a match tiebreak", () => {
    const second = restartCurrentSet(match(mt, [won("teamA")], { teamA: 3, teamB: 2 }))
    expect(second.score.currentSet.isTiebreak).toBe(false)
    const decider = restartCurrentSet(match(mt, [won("teamA"), won("teamB")], { isTiebreak: true, isSuperTiebreak: true, currentGame: { teamA: 4, teamB: 2 } }))
    expect(decider.score.currentSet).toMatchObject({ isTiebreak: true, isSuperTiebreak: true })
  })

  it("reopening the second set gives a normal set; reopening the match tiebreak gives a match tiebreak", () => {
    const finished = match(mt, [
      won("teamA"),
      { teamA: 6, teamB: 6, winner: "teamB", tiebreak: { teamA: 5, teamB: 7 } },
      { teamA: 1, teamB: 0, winner: "teamA", tiebreak: { teamA: 10, teamB: 8 } },
    ])
    finished.isCompleted = true
    finished.winner = "teamA"

    const reopened2 = reopenSetAt(finished, 1, { teamA: 5, teamB: 5 })
    expect(reopened2.score.currentSet).toMatchObject({ teamA: 5, teamB: 5, isTiebreak: false })
    expect(reopened2.score.currentSet.isSuperTiebreak).toBeFalsy()

    const reopened3 = reopenSetAt(finished, 2)
    expect(reopened3.score.currentSet).toMatchObject({ isTiebreak: true, isSuperTiebreak: true })
  })
})
