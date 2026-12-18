// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, cleanup, fireEvent } from "@testing-library/react"

// The language context pulls in Supabase on mount; tests assert on scores, not
// on translated labels, so stub it with an identity translator.
vi.mock("@/contexts/language-context", () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    language: "ru",
    setLanguage: () => {},
    languages: {},
  }),
}))

import { ScoreBoard } from "../../components/score-board"

function makeMatch(overrides: Record<string, any> = {}) {
  return {
    id: "m-ui",
    isCompleted: false,
    winner: null,
    format: "doubles",
    settings: {
      sets: 3,
      scoringSystem: "classic",
      gamesPerSet: 6,
      tiebreakEnabled: true,
      tiebreakAt: "6-6",
      tiebreakLength: 7,
    },
    teamA: { players: [{ name: "A1" }, { name: "A2" }] },
    teamB: { players: [{ name: "B1" }, { name: "B2" }] },
    currentServer: { team: "teamA", playerIndex: 0 },
    courtSides: { teamA: "left", teamB: "right" },
    score: {
      teamA: 0,
      teamB: 0,
      sets: [],
      currentSet: {
        teamA: 0,
        teamB: 0,
        games: [],
        currentGame: { teamA: 0, teamB: 0 },
        isTiebreak: false,
      },
    },
    ...overrides,
  }
}

beforeEach(() => cleanup())

describe("ScoreBoard component", () => {
  it("referee layout keeps team identity when court sides are reversed", () => {
    const updateMatch = vi.fn()
    render(<ScoreBoard presentation="referee" match={makeMatch({ courtSides: { teamA: "right", teamB: "left" } })} updateMatch={updateMatch} />)
    fireEvent.click(screen.getByRole("button", { name: "Очко: A1 / A2" }))
    expect(updateMatch.mock.calls[0][1]).toMatchObject({ command: "point", args: { team: "teamA" } })
    expect(updateMatch.mock.calls[0][0].score.currentSet.currentGame.teamA).toBe(15)
  })

  it("referee layout disables scoring and undo after completion", () => {
    const updateMatch = vi.fn()
    render(<ScoreBoard presentation="referee" match={makeMatch({ isCompleted: true, winner: "teamA" })} updateMatch={updateMatch} />)
    const point = screen.getByRole("button", { name: "Очко: A1 / A2" })
    expect(point.hasAttribute("disabled")).toBe(true)
    expect(screen.getByRole("button", { name: "Отменить последнее очко" }).hasAttribute("disabled")).toBe(true)
    fireEvent.click(point)
    expect(updateMatch).not.toHaveBeenCalled()
  })

  it("referee side-locked layout moves the team buttons without changing their commands", () => {
    const updateMatch = vi.fn()
    render(<ScoreBoard presentation="referee" match={makeMatch({ courtSides: { teamA: "right", teamB: "left" } })} updateMatch={updateMatch} />)
    fireEvent.click(screen.getByRole("button", { name: "match.fixedPlayers" }))
    const buttons = screen.getAllByRole("button", { name: /^Очко:/ })
    expect(buttons[0].getAttribute("aria-label")).toBe("Очко: B1 / B2")
    fireEvent.click(buttons[0])
    expect(updateMatch.mock.calls[0][1]).toMatchObject({ command: "point", args: { team: "teamB" } })
  })

  it("referee announces the latest point from the journal and updates for a remote action", () => {
    const { rerender } = render(<ScoreBoard presentation="referee" match={makeMatch({ revision: 1 })} updateMatch={vi.fn()} />)
    fireEvent.click(screen.getByRole("button", { name: "Очко: A1 / A2" }))
    expect(screen.getByLabelText("Последнее действие").textContent).toContain("Очко A1 / A2")
    rerender(<ScoreBoard presentation="referee" match={makeMatch({ revision: 2, events: [{ id: "remote", at: "2026-09-14T10:00:00Z", setIndex: 0, gameIndex: 0, type: "point", actor: "teamB", payload: {} }] })} updateMatch={vi.fn()} />)
    expect(screen.getByLabelText("Последнее действие").textContent).toContain("Очко B1 / B2")
  })

  it("renders both teams' game scores", () => {
    render(<ScoreBoard match={makeMatch()} updateMatch={() => {}} />)
    // Two big score buttons, both showing "0" at the start of a game.
    const zeros = screen.getAllByRole("button", { name: "0" })
    expect(zeros.length).toBeGreaterThanOrEqual(2)
  })

  it("applies a point to teamA when its score button is clicked", () => {
    const updateMatch = vi.fn()
    render(<ScoreBoard match={makeMatch()} updateMatch={updateMatch} />)

    // Left button = teamA in the default fixed-players mode.
    const zeros = screen.getAllByRole("button", { name: "0" })
    fireEvent.click(zeros[0])

    expect(updateMatch).toHaveBeenCalledTimes(1)
    const updated = updateMatch.mock.calls[0][0]
    expect(updated.score.currentSet.currentGame.teamA).toBe(15)
    expect(updated.score.currentSet.currentGame.teamB).toBe(0)
  })

  it("does not apply a point when the match is already completed", () => {
    const updateMatch = vi.fn()
    render(<ScoreBoard match={makeMatch({ isCompleted: true, winner: "teamA" })} updateMatch={updateMatch} />)

    const zeros = screen.getAllByRole("button", { name: "0" })
    expect(zeros[0].hasAttribute("disabled")).toBe(true)
    fireEvent.click(zeros[0])
    expect(updateMatch).not.toHaveBeenCalled()
  })

  it("the -1 button decrements only that team's current game score (not Undo)", () => {
    const updateMatch = vi.fn()
    const m = makeMatch()
    m.score.currentSet.currentGame = { teamA: 30, teamB: 15 }
    render(<ScoreBoard match={m} updateMatch={updateMatch} />)

    // Two "-1" buttons; index 0 = teamA in the default fixed-players mode.
    const minus = screen.getAllByRole("button", { name: "-1" })
    fireEvent.click(minus[0])

    expect(updateMatch).toHaveBeenCalledTimes(1)
    const updated = updateMatch.mock.calls[0][0]
    expect(updated.score.currentSet.currentGame.teamA).toBe(15) // 30 → 15
    expect(updated.score.currentSet.currentGame.teamB).toBe(15) // teamB untouched
  })

  it("ignores a match prop older than the server revision", () => {
    const updateMatch = vi.fn()
    // First paint at revision = 10 — latestMatchRef captures this.
    const initial = makeMatch({ revision: 10 })
    const { rerender } = render(<ScoreBoard match={initial} updateMatch={updateMatch} />)

    // Click teamA — engine bumps score to 15; component's optimistic local
    // state shows 15. updateMatch is invoked once with the new snapshot.
    const zeros = screen.getAllByRole("button", { name: "0" })
    fireEvent.click(zeros[0])
    expect(updateMatch).toHaveBeenCalledTimes(1)

    // Simulate a late stale snapshot: parent re-renders with an older revision.
    // Without the revision guard in
    // the useEffect this would clobber the optimistic 15 — slow-network
    // flicker — and the next click would start from a stale base.
    rerender(<ScoreBoard match={makeMatch({ revision: 9 })} updateMatch={updateMatch} />)

    // Optimistic "15" must remain; stale "0" must not have come back.
    const fifteen = screen.queryAllByRole("button", { name: "15" })
    expect(fifteen.length).toBeGreaterThanOrEqual(1)
    const zerosAfter = screen.queryAllByRole("button", { name: "0" })
    // Initially two 0 buttons; after the click only teamB's 0 remains.
    expect(zerosAfter.length).toBeLessThan(2)
  })

  it("accepts a rejection snapshot at the same authoritative revision", () => {
    const updateMatch = vi.fn()
    const { rerender } = render(<ScoreBoard match={makeMatch({ revision: 10 })} updateMatch={updateMatch} />)
    fireEvent.click(screen.getAllByRole("button", { name: "0" })[0])
    expect(screen.queryAllByRole("button", { name: "15" }).length).toBeGreaterThan(0)
    rerender(<ScoreBoard match={makeMatch({ revision: 10 })} updateMatch={updateMatch} />)
    expect(screen.queryAllByRole("button", { name: "15" })).toHaveLength(0)
  })
})

describe("ScoreBoard: serve reminder after a tiebreak", () => {
  const afterTiebreak = () =>
    makeMatch({
      score: {
        teamA: 1, teamB: 0,
        sets: [{ teamA: 7, teamB: 6, winner: "teamA", tiebreak: { teamA: 7, teamB: 3 } }],
        currentSet: { teamA: 0, teamB: 0, games: [], currentGame: { teamA: 0, teamB: 0 }, isTiebreak: false },
      },
    })

  it("shows the reminder in the event line at the start of a set after a tiebreak", () => {
    const { container } = render(<ScoreBoard presentation="referee" match={afterTiebreak()} updateMatch={vi.fn()} />)
    expect(screen.getByText("Проверьте подачу — по правилам после тай-брейка")).toBeDefined()
    expect(container.querySelector(".referee-serving.is-reminder")).not.toBeNull()
  })

  it("is gone once the first point of the new set is played", () => {
    const m = afterTiebreak()
    m.score.currentSet.currentGame = { teamA: 15, teamB: 0 }
    const { container } = render(<ScoreBoard presentation="referee" match={m} updateMatch={vi.fn()} />)
    expect(screen.queryByText(/Проверьте подачу/)).toBeNull()
    expect(container.querySelector(".referee-serving.is-reminder")).toBeNull()
  })

  it("names the simplified rule when the order just continues", () => {
    const m = afterTiebreak()
    m.settings = { ...m.settings, serveAfterTiebreak: "continue" } as any
    render(<ScoreBoard presentation="referee" match={m} updateMatch={vi.fn()} />)
    expect(screen.getByText("Проверьте подачу — по очереди после тай-брейка")).toBeDefined()
  })
})
