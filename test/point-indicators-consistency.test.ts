import { describe, it, expect } from "vitest"
import {
  applyScoreIncrement,
  getBreakPointCount,
  getBreakPointLabel,
  getDecidingPoint,
  getImportantPoint,
  isBreakPoint,
  isGamePoint,
  isMatchPoint,
  isSetPoint,
} from "../lib/scoring-logic"

// Cross-checks every point indicator against the scoring engine itself:
// "X point for team T" must mean "if T wins the next point, T wins X" — on
// thousands of random rallies over many rule combinations. Indicators and
// engine are separate code paths, so any drift between them shows up here.

type Team = "teamA" | "teamB"
const other = (t: Team): Team => (t === "teamA" ? "teamB" : "teamA")

/** Small deterministic PRNG (mulberry32) so failures are reproducible. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(r: () => number, xs: T[]): T {
  return xs[Math.floor(r() * xs.length)]
}

function randomSettings(r: () => number): any {
  const scoringSystem = pick(r, ["classic", "classic", "no-ad", "fast4"])
  const superSet = scoringSystem === "classic" && r() < 0.1
  const sets = superSet ? 1 : pick(r, [1, 2, 3, 3, 5])
  const even = sets % 2 === 0
  const finalSetTiebreak = even || r() < 0.5
  const finalSetFinish = even
    ? pick(r, ["match-tiebreak-10", "match-tiebreak-7"])
    : finalSetTiebreak
      // A stored odd + match-tiebreak combination must still play sanely.
      ? pick(r, ["standard-7", "standard-10", "games-to-12-7", "games-to-12-10", "no-tiebreak", "match-tiebreak-10"])
      : undefined
  return {
    sets,
    scoringSystem,
    gamesPerSet: scoringSystem === "fast4" ? 4 : pick(r, [6, 6, 4]),
    tiebreakEnabled: r() < 0.9,
    tiebreakAt: scoringSystem === "fast4" ? "3-3" : "6-6",
    tiebreakLength: pick(r, [7, 7, 10]),
    tiebreakFormat: pick(r, ["standard", "standard", "sudden-death", "receiver-select-1-or-2"]),
    serveAfterTiebreak: pick(r, ["receiver-first", "continue"]),
    finalSetTiebreak,
    finalSetFinish,
    finalSetTiebreakLength: pick(r, [7, 10]),
    goldenPointFormat:
      scoringSystem === "classic" ? pick(r, ["none", "first-deuce", "second-deuce", "third-deuce"]) : "first-deuce",
    goldenGame: r() < 0.1,
    isSuperSet: superSet,
    windbreak: false,
  }
}

function freshMatch(settings: any): any {
  return {
    id: "m",
    isCompleted: false,
    winner: null,
    format: "doubles",
    settings,
    teamA: { players: [{ name: "A1" }, { name: "A2" }] },
    teamB: { players: [{ name: "B1" }, { name: "B2" }] },
    currentServer: { team: "teamA", playerIndex: 0 },
    courtSides: { teamA: "left", teamB: "right" },
    score: {
      teamA: 0,
      teamB: 0,
      sets: [],
      currentSet: { teamA: 0, teamB: 0, games: [], currentGame: { teamA: 0, teamB: 0 }, isTiebreak: false },
    },
  }
}

const includes = (flag: Team | "both" | false, team: Team) => flag === "both" || flag === team

function gameWonBy(before: any, after: any, team: Team): boolean {
  if (after.score.sets.length > before.score.sets.length) return after.score.sets.at(-1).winner === team
  if (after.isCompleted) return after.winner === team
  return after.score.currentSet[team] > before.score.currentSet[team]
}
function setWonBy(before: any, after: any, team: Team): boolean {
  return after.score.sets.length > before.score.sets.length && after.score.sets.at(-1).winner === team
}
function matchWonBy(after: any, team: Team): boolean {
  return after.isCompleted === true && after.winner === team
}

/**
 * Chances the leader has before the score is level again (the "N … POINTS"
 * count, as in tennis: 0-40 = 3 break points). A level point that decides
 * for both sides (golden / star 40-40, sudden-death tiebreak) is not counted —
 * it is shown on its own (GOLDEN / STAR POINT, or SET / MATCH POINT).
 */
function simulatedChances(m: any, predicate: (x: any) => Team | "both" | false, leader: Team): number {
  let n = 0
  let x = m
  while (predicate(x) === leader && isGamePoint(x) !== "both" && n < 50) {
    n++
    x = applyScoreIncrement(x, other(leader))
  }
  return n
}

describe("point indicators agree with the scoring engine", () => {
  it("game / set / match point, counts, break and deciding points on random matches", () => {
    let checked = 0
    for (let seed = 1; seed <= 160; seed++) {
      const r = rng(seed)
      const settings = randomSettings(r)
      let m = freshMatch(settings)
      const bias = 0.35 + r() * 0.3
      for (let step = 0; step < 400 && !m.isCompleted; step++) {
        const ctx = `seed ${seed} step ${step} ${JSON.stringify(settings)} score ${JSON.stringify(m.score)}`
        const gp = isGamePoint(m)
        const sp = isSetPoint(m)
        const mp = isMatchPoint(m)
        for (const team of ["teamA", "teamB"] as Team[]) {
          const after = applyScoreIncrement(m, team)
          expect(includes(gp, team), `game point ${team} — ${ctx}`).toBe(gameWonBy(m, after, team))
          expect(includes(sp, team), `set point ${team} — ${ctx}`).toBe(setWonBy(m, after, team))
          expect(includes(mp, team), `match point ${team} — ${ctx}`).toBe(matchWonBy(after, team))
        }

        const ip = getImportantPoint(m)
        if (gp === "both") expect(ip.count, `count level decider — ${ctx}`).toBe(1)
        else if (ip.type && ip.team && ip.team !== "both" && ip.type !== "TIEBREAK") {
          const pred = ip.type === "MATCH POINT" ? isMatchPoint : ip.type === "SET POINT" ? isSetPoint : isGamePoint
          expect(ip.count, `count ${ip.type} — ${ctx}`).toBe(simulatedChances(m, pred, ip.team as Team))
        }
        if (ip.team === "both") expect(ip.count, `count both — ${ctx}`).toBe(1)

        // Deciding point: level 40-40 outside a tiebreak where either point ends the game.
        const cs = m.score.currentSet
        const level40 = !cs.isTiebreak && cs.currentGame.teamA === 40 && cs.currentGame.teamB === 40
        const deciding = getDecidingPoint(m)
        expect(deciding !== null, `deciding — ${ctx}`).toBe(level40 && gp === "both")
        if (deciding) {
          const star = settings.scoringSystem === "classic" && settings.goldenPointFormat === "third-deuce"
          expect(deciding).toBe(star ? "star" : "golden")
        }

        // Break point: receiver holds game point, never inside a tiebreak.
        const receiver = other(m.currentServer.team)
        const bp = isBreakPoint(m)
        expect(Boolean(bp), `break — ${ctx}`).toBe(!cs.isTiebreak && includes(gp, receiver))
        if (bp && bp !== "both") {
          expect(getBreakPointCount(m), `break count — ${ctx}`).toBe(simulatedChances(m, isGamePoint, receiver))
        }
        checked++

        m = applyScoreIncrement(m, r() < bias ? "teamA" : "teamB")
        // The engine leaves side changes / tiebreak choice to the caller.
        m.shouldChangeSides = false
      }
    }
    expect(checked).toBeGreaterThan(10_000)
  }, 60_000) // thousands of simulated matches: generous budget for a loaded test run
})

function at(game: [any, any], extra: Record<string, any> = {}, settings: Record<string, any> = {}) {
  const m = freshMatch({
    sets: 3, scoringSystem: "classic", gamesPerSet: 6, tiebreakEnabled: true, tiebreakAt: "6-6",
    tiebreakLength: 7, finalSetFinish: "standard-7", finalSetTiebreak: true, goldenPointFormat: "none", ...settings,
  })
  m.score.currentSet.currentGame = { teamA: game[0], teamB: game[1], ...extra }
  return m
}

describe("important point labels", () => {
  it("counts game points", () => {
    expect(getImportantPoint(at([40, 0])).label).toBe("3 GAME POINTS")
    expect(getImportantPoint(at([40, 15])).label).toBe("2 GAME POINTS")
    expect(getImportantPoint(at([40, 30])).label).toBe("GAME POINT")
    expect(getImportantPoint(at(["Ad", 40])).label).toBe("GAME POINT")
  })

  it("counts break points (receiver = teamB while teamA serves)", () => {
    expect(getBreakPointLabel(at([0, 40]))).toBe("3 BREAK POINTS")
    expect(getBreakPointLabel(at([15, 40]))).toBe("2 BREAK POINTS")
    expect(getBreakPointLabel(at([30, 40]))).toBe("BREAK POINT")
    expect(getBreakPointLabel(at([40, 15]))).toBeNull()
  })

  it("counts set and match points", () => {
    const sp = at([40, 0])
    sp.score.currentSet.teamA = 5
    expect(getImportantPoint(sp).label).toBe("3 SET POINTS")
    sp.score.sets = [{ teamA: 6, teamB: 2, winner: "teamA" }]
    sp.score.teamA = 1
    expect(getImportantPoint(sp).label).toBe("3 MATCH POINTS")
  })

  it("shows GOLDEN POINT at a deciding 40-40", () => {
    expect(getImportantPoint(at([40, 40], {}, { goldenPointFormat: "first-deuce" })).label).toBe("GOLDEN POINT")
    expect(getImportantPoint(at([40, 40], { deuceCount: 1 }, { goldenPointFormat: "second-deuce" })).label).toBe("GOLDEN POINT")
    expect(getImportantPoint(at([40, 40], {}, { scoringSystem: "no-ad", goldenPointFormat: undefined })).label).toBe("GOLDEN POINT")
  })

  it("shows STAR POINT at the third deuce (FIP Star Point)", () => {
    expect(getImportantPoint(at([40, 40], { deuceCount: 2 }, { goldenPointFormat: "third-deuce" })).label).toBe("STAR POINT")
    // First and second deuce still play advantage: no banner.
    expect(getImportantPoint(at([40, 40], { deuceCount: 1 }, { goldenPointFormat: "third-deuce" })).label).toBeNull()
    expect(getImportantPoint(at([40, 40], {}, { goldenPointFormat: "none" })).label).toBeNull()
  })

  it("a deciding point that also decides the set says SET POINT", () => {
    const m = at([40, 40], {}, { goldenPointFormat: "first-deuce" })
    m.score.currentSet.teamA = 5
    const ip = getImportantPoint(m)
    expect(ip.label).toBe("SET POINT")
    expect(ip.deciding).toBe("golden")
  })

  it("no break point inside a tiebreak", () => {
    const m = at([3, 5])
    m.score.currentSet.isTiebreak = true
    m.score.currentSet.teamA = 6
    m.score.currentSet.teamB = 6
    m.score.currentSet.currentGame = { teamA: 3, teamB: 6 }
    expect(isBreakPoint(m)).toBe(false)
    expect(getImportantPoint(m).label).toBe("3 SET POINTS")
  })
})
