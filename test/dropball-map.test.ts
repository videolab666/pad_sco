import { describe, it, expect } from "vitest"
import {
  boardsFromGuest,
  boardsFromToken,
  mapMatches,
  mapPlayers,
  mapShowcase,
  type DbBoardsData,
} from "../lib/dropball/dropball-map"
import { splitSide } from "../lib/dy/dy-normalize"
import type { DyMatch } from "../lib/dy/dy-types"
import showcase from "./fixtures/dropball/showcase.json"
import tokenFixture from "./fixtures/dropball/drim-token.json"
import guestFixture from "./fixtures/dropball/drim-guest.json"

// Real DropBall responses (trimmed): completed tournament "Дрім 17:00"
// (ot_kde3xwsjczq6qtd8jfpm) — one mixed division, 2 groups of 4,
// playoff with 3rd place, lower bracket with a 7th-place match.
const fromToken = (): DbBoardsData => boardsFromToken(tokenFixture.info, tokenFixture.draws)
const fromGuest = (): DbBoardsData => boardsFromGuest(guestFixture)

const byId = (list: DyMatch[], id: string) => list.find((m) => String(m.id) === id)!

describe("mapShowcase", () => {
  it("maps tournaments to feed tournaments with a dropball: feed path", () => {
    const list = mapShowcase(showcase)
    expect(list[0]).toEqual({
      Name: "APRES BEAT PADEL",
      FeedMatches: "dropball:ot_ghhwsf5dvghdgburvgsz",
      FeedPlayers: "dropball:ot_ghhwsf5dvghdgburvgsz",
      ValidFrom: "2026-12-19",
      ValidTo: "2026-12-19",
      Country: "Україна",
      Section: "Одеса",
      Organization: "BEAT PADEL CLUB",
    })
  })

  it("drops entries without a key and de-duplicates by key", () => {
    const list = mapShowcase([...showcase, showcase[0], { name: "x" }])
    expect(list).toHaveLength(showcase.length)
  })
})

describe("mapMatches (token: full names, stable ids)", () => {
  const resp = mapMatches(fromToken())
  const cat = resp["Мікст"] as DyMatch[]

  it("names the category after the division", () => {
    expect(Object.keys(resp)).toEqual(["Мікст"])
  })

  it("contains all 20 matches: 12 group, 4 playoff, 4 lower", () => {
    expect(cat).toHaveLength(20)
  })

  it("builds sides as slash-joined names with stable db: ids", () => {
    const m = byId(cat, "om_zz9wk5ir8vjx38fkbara")
    expect(m.A.name).toBe("Євген Сукіясов/Володимир Колесніков")
    expect(splitSide(m.A)).toEqual([
      { name: "Євген Сукіясов", dyId: "db:6aETMEd.11MVIRAr7Ji0t" },
      { name: "Володимир Колесніков", dyId: expect.stringMatching(/^db:/) },
    ])
    expect(m.B.name).toMatch(/^Вадим Дубчак\//)
  })

  it("fills date, time, court, round and result", () => {
    const m = byId(cat, "om_zz9wk5ir8vjx38fkbara")
    expect(m).toMatchObject({
      date: "2026-12-11",
      time: "17:00",
      court: "Корт 1",
      round: "Група A · тур 1",
      result: "4:4",
      division: "Мікст",
    })
  })

  it("labels playoff and lower-bracket rounds", () => {
    expect(byId(cat, "om_wdgzuub24m42uf32fdpx").round).toBe("1/2 фіналу")
    expect(byId(cat, "om_2f525vywts8px4ksqbwe").round).toBe("Фінал")
    expect(byId(cat, "om_m9qfmn8euf6mwf5fx4jc").round).toBe("Матч за 3-тє місце")
    expect(byId(cat, "om_fmtmnzfmwjh6bfmmkrew").round).toBe("Нижня сітка · 1/2 фіналу")
    expect(byId(cat, "om_m3kwwcyx34pvqafvgfvf").round).toBe("Нижня сітка · Фінал")
  })

  it("orders matches by start time, then court", () => {
    const keys = cat.map((m) => `${m.date} ${m.time}`)
    expect(keys).toEqual([...keys].sort())
  })

  it("skips matches whose sides are not known yet", () => {
    const data = fromToken()
    const draw = data.boards[0].draw
    draw.matches = [
      ...draw.matches,
      { ...draw.matches[0], key: "om_future", a: { entry: null, source: null } },
    ]
    const ids = (mapMatches(data)["Мікст"] as DyMatch[]).map((m) => String(m.id))
    expect(ids).not.toContain("om_future")
  })

  it("marks unscheduled matches with the feed's 'no date' value", () => {
    const data = fromToken()
    data.boards[0].draw.matches = [{ ...data.boards[0].draw.matches[0], start_at: null }]
    const [m] = mapMatches(data)["Мікст"] as DyMatch[]
    expect(m.date).toBe("0001-01-01")
    expect(m.time).toBe("00:00")
  })
})

describe("mapMatches (guest: abbreviated names)", () => {
  it("does not attach the per-response guest keys as player ids", () => {
    const cat = mapMatches(fromGuest())["Мікст"] as DyMatch[]
    const m = byId(cat, "om_zz9wk5ir8vjx38fkbara")
    expect(m.A.name).toBe("Євген С./Володимир К.")
    expect(splitSide(m.A).map((p) => p.dyId)).toEqual(["", ""])
  })
})

describe("mapPlayers", () => {
  it("lists individual players by seed with stable ids (token)", () => {
    const rows = mapPlayers(fromToken())["Мікст"]
    expect(rows).toHaveLength(16)
    expect(rows[0]).toEqual({ name: "Євген Сукіясов", dyId: "db:6aETMEd.11MVIRAr7Ji0t" })
    expect(rows[2].name).toBe("Дима Крупский")
  })

  it("leaves dyId empty for guest data", () => {
    const rows = mapPlayers(fromGuest())["Мікст"]
    expect(rows).toHaveLength(16)
    expect(rows[0]).toEqual({ name: "Євген С." })
  })

  it("skips withdrawn and waitlisted pairs", () => {
    const data = fromToken()
    data.boards[0].draw.entries[0].status = "withdrawn"
    data.boards[0].draw.entries[1].status = "waitlisted"
    expect(mapPlayers(data)["Мікст"]).toHaveLength(12)
  })
})
