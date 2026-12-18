// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest"

// Live match subscription: the polling fallback must probe the revision only
// (~100 bytes) and download the full row (25–75 KB with the journal) only when
// it changed — important on slow mobile links and TV walls with many tiles.

const state = vi.hoisted(() => ({
  row: null as any,
  selects: [] as string[],
  realtime: null as any,
  status: null as any,
}))
vi.mock("../lib/error-logger", () => ({ logEvent: vi.fn() }))
vi.mock("../lib/match-sync", () => ({
  syncMatchToServer: vi.fn(), initSyncRecovery: vi.fn(), reconcileServerSnapshot: vi.fn(),
  getMatchDisplaySnapshot: (m: any) => m,
}))
vi.mock("../lib/supabase", () => ({
  createClientSupabaseClient: () => ({
    from: () => {
      let cols = "*"
      const q: any = {
        select: (c: string) => { cols = c; state.selects.push(c); return q },
        eq: () => q, order: () => q, limit: () => q, abortSignal: () => q,
        maybeSingle: () => q, single: () => q,
        then: (resolve: any) => {
          const data = state.row
            ? cols === "*" ? structuredClone(state.row)
              : { revision: state.row.revision, court_number: state.row.court_number, is_completed: state.row.is_completed }
            : null
          return Promise.resolve({ data, error: null }).then(resolve)
        },
      }
      return q
    },
    channel: () => {
      const c: any = {
        on: (_e: string, _f: any, cb: any) => { state.realtime = cb; return c },
        subscribe: (fn: any) => { state.status = fn; return c },
      }
      return c
    },
    removeChannel: vi.fn(),
  }),
  checkAndEnableRealtime: vi.fn(),
  isSupabaseAvailable: vi.fn(async () => true),
}))

import { isCompleteMatchRow, matchChangeKey, subscribeToMatchUpdates } from "../lib/match-storage"

const ID = "11111111-1111-4111-8111-111111111111"

const row = (revision: number) => ({
  id: ID, revision, court_number: 1, is_completed: false, type: "padel", format: "doubles",
  settings: {}, team_a: { players: [] }, team_b: { players: [] },
  score: { teamA: 0, teamB: 0, sets: [], currentSet: { teamA: 0, teamB: 0, games: [], currentGame: { teamA: 0, teamB: 0 }, isTiebreak: false } },
  extras: { events: [] },
})

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); state.row = row(5); state.selects = []; state.realtime = null })
afterEach(() => vi.useRealTimers())

describe("live match subscription", () => {
  it("probes the revision while nothing changes and downloads only on a new revision", async () => {
    const callback = vi.fn()
    const stop = subscribeToMatchUpdates(ID, callback)
    await vi.advanceTimersByTimeAsync(100)
    state.status?.("SUBSCRIBED")
    await vi.advanceTimersByTimeAsync(100)
    expect(callback).toHaveBeenCalled()

    state.selects = []
    callback.mockClear()
    await vi.advanceTimersByTimeAsync(9100) // three polls, nothing changed
    expect(state.selects.filter((c) => c === "*")).toHaveLength(0)
    expect(state.selects.some((c) => c.startsWith("revision"))).toBe(true)
    expect(callback).not.toHaveBeenCalled()

    state.row = row(6) // another referee scored
    await vi.advanceTimersByTimeAsync(3100)
    expect(state.selects.filter((c) => c === "*")).toHaveLength(1)
    expect(callback.mock.lastCall?.[0].revision).toBe(6)
    stop()
  })

  it("fetches the full row when a realtime payload arrives truncated", async () => {
    const callback = vi.fn()
    const stop = subscribeToMatchUpdates(ID, callback)
    await vi.advanceTimersByTimeAsync(100)
    state.status?.("SUBSCRIBED")
    await vi.advanceTimersByTimeAsync(100)
    state.selects = []
    state.row = row(7)
    state.realtime?.({ eventType: "UPDATE", new: { id: ID, revision: 7 } }) // fields over 64 bytes dropped
    await vi.advanceTimersByTimeAsync(100)
    expect(state.selects).toContain("*")
    expect(callback.mock.lastCall?.[0].revision).toBe(7)
    stop()
  })
})

describe("helpers", () => {
  it("matchChangeKey reacts to revision, court and completion", () => {
    expect(matchChangeKey({ revision: 1, court_number: 2, is_completed: false })).not.toBe(matchChangeKey({ revision: 2, court_number: 2, is_completed: false }))
    expect(matchChangeKey({ revision: 1, court_number: 2, is_completed: false })).not.toBe(matchChangeKey({ revision: 1, court_number: 3, is_completed: false }))
    expect(matchChangeKey({ revision: 1, court_number: 2, is_completed: false })).not.toBe(matchChangeKey({ revision: 1, court_number: 2, is_completed: true }))
  })
  it("isCompleteMatchRow rejects a truncated row", () => {
    expect(isCompleteMatchRow(row(1))).toBe(true)
    expect(isCompleteMatchRow({ id: "m1", revision: 1 })).toBe(false)
  })
})
