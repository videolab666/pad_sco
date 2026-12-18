import { afterEach, describe, expect, it, vi } from "vitest"
import {
  DROPBALL_PLATFORM,
  getMatches,
  getPlatforms,
  getTournamentPlayers,
  getTournaments,
} from "../lib/dy/dy-client"
import type { DyTournament } from "../lib/dy/dy-types"

const calls: string[] = []

function stubFetch(body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      calls.push(url)
      return { ok: true, json: async () => body }
    }),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  calls.length = 0
})

const dropballTournament: DyTournament = {
  Name: "Дрім 17:00",
  FeedMatches: "dropball:ot_kde3xwsjczq6qtd8jfpm",
  FeedPlayers: "dropball:ot_kde3xwsjczq6qtd8jfpm",
}

describe("DropBall routing in dy-client", () => {
  it("lists DropBall first, next to the double-yellow platforms", async () => {
    stubFetch({
      FeedMetaData: { "Sequence-TennisPadel": ["rankedin.padel.tournament"], "rankedin.padel.tournament": {} },
      "rankedin.padel.tournament.URL": "inc/feeds.rankedin.json",
    })
    const list = await getPlatforms()
    expect(list.map((p) => p.key)).toEqual(["dropball.official", "rankedin.padel.tournament"])
  })

  it("loads DropBall tournaments from /api/dropball", async () => {
    stubFetch([dropballTournament])
    expect(await getTournaments(DROPBALL_PLATFORM)).toEqual([dropballTournament])
    expect(calls).toEqual(["/api/dropball?op=tournaments"])
  })

  it("loads matches and players by tournament key", async () => {
    stubFetch({ "Мікст": [] })
    await getMatches(dropballTournament)
    await getTournamentPlayers(dropballTournament)
    expect(calls).toEqual([
      "/api/dropball?op=matches&key=ot_kde3xwsjczq6qtd8jfpm",
      "/api/dropball?op=players&key=ot_kde3xwsjczq6qtd8jfpm",
    ])
  })

  it("passes DropBall player rows through without re-splitting", async () => {
    const rows = { "Мікст": [{ name: "Євген Сукіясов", dyId: "db:6aETMEd.11MVIRAr7Ji0t" }] }
    stubFetch(rows)
    expect(await getTournamentPlayers(dropballTournament)).toEqual(rows)
  })

  it("keeps double-yellow feeds on the /api/dy proxy", async () => {
    stubFetch({})
    await getMatches({ Name: "x", FeedMatches: "rankedin/padel/tournament/1/matches" })
    expect(calls[0]).toMatch(/^\/api\/dy\?url=/)
  })
})
