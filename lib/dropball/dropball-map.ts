// Pure mapping: DropBall official-tournament data → the feed shapes the
// import wizard already understands (DyTournament / DyMatch / DyPlayerRow).

import { DROPBALL_FEED_PREFIX } from "./dropball-config"
import type {
  DyMatch,
  DyMatchesResponse,
  DyPlayerRow,
  DyPlayersResponse,
  DyTournament,
} from "@/lib/dy/dy-types"

// ── Raw DropBall shapes (only the fields we use) ─────────────────────────

interface DbPerson {
  key?: string
  name?: string | null
}

export interface DbEntry {
  key: string
  status?: string | null
  seed?: number | null
  captain?: DbPerson | null
  partner?: DbPerson | null
}

interface DbSide {
  entry?: string | null
  source?: unknown
}

export interface DbMatch {
  key: string
  stage?: string | null // group | playin | playoff | lower | place
  round?: number | null
  number?: number | null
  group?: string | null
  place?: number | null
  third_place?: boolean | null
  fifth_place?: boolean | null
  a?: DbSide | null
  b?: DbSide | null
  court?: string | null
  start_at?: string | null // Kyiv wall clock "2026-12-11T17:00:00"
  status?: string | null
  sets?: { a?: number | null; b?: number | null }[] | null
  special?: string | null // walkover | retired | dq
  placeholder?: boolean | null
}

export interface DbDraw {
  matches: DbMatch[]
  entries: DbEntry[]
  [k: string]: unknown
}

export interface DbDivision {
  key: string
  gender?: string | null
  age?: string | null
  name?: string | null
  name_custom?: boolean | null
}

interface DbCourt {
  key: string
  name?: string | null
}

export interface DbBoard {
  key: string
  name: string
  draw: DbDraw
}

/** Normalized tournament data from either source (token or guest). */
export interface DbBoardsData {
  boards: DbBoard[]
  courts: Record<string, string>
  /** Token data carries stable player keys; guest keys change per response. */
  stableIds: boolean
}

// ── Helpers ──────────────────────────────────────────────────────────────

const GENDER: Record<string, string> = { men: "Чоловіки", women: "Жінки", mixed: "Мікст" }
const INACTIVE = new Set(["withdrawn", "looking", "invited", "awaiting_partner", "waitlisted"])

export function divisionName(d: DbDivision): string {
  if (d.name_custom && d.name) return d.name
  let name = GENDER[d.gender ?? ""] ?? d.name ?? "Категорія"
  const age = d.age ?? "all"
  if (age !== "all") name += age.startsWith("u") ? ` ${age.toUpperCase()}` : ` ${age}+`
  return name
}

const courtsMap = (courts?: DbCourt[] | null): Record<string, string> =>
  Object.fromEntries((courts ?? []).map((c) => [c.key, c.name ?? ""]))

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T

/** With token: `official_tournaments/info` + `official_tournaments/draw` per division. */
export function boardsFromToken(
  info: { courts?: DbCourt[] | null; divisions?: DbDivision[] | null },
  draws: Record<string, unknown>,
): DbBoardsData {
  const boards = (info.divisions ?? [])
    .filter((d) => draws[d.key])
    .map((d) => ({ key: d.key, name: divisionName(d), draw: clone(draws[d.key]) as DbDraw }))
  return { boards, courts: courtsMap(info.courts), stableIds: true }
}

/** Without token: public `share/official/board` (abbreviated names). */
export function boardsFromGuest(board: {
  tournament?: { courts?: DbCourt[] | null; divisions?: DbDivision[] | null } | null
  boards?: { division: string; roster?: { pairs?: DbEntry[] | null } | null; draw?: unknown }[] | null
}): DbBoardsData {
  const divs = new Map((board.tournament?.divisions ?? []).map((d) => [d.key, d]))
  const boards = (board.boards ?? []).map((b) => {
    const draw = clone((b.draw ?? {}) as DbDraw)
    draw.matches ??= []
    // Before the draw is formed only the roster lists the pairs.
    if (!draw.entries?.length) draw.entries = clone(b.roster?.pairs ?? [])
    const div = divs.get(b.division) ?? { key: b.division }
    return { key: b.division, name: divisionName(div), draw }
  })
  return { boards, courts: courtsMap(board.tournament?.courts), stableIds: false }
}

// ── Tournaments ──────────────────────────────────────────────────────────

interface DbShowcaseItem {
  key?: string
  name?: string
  start_at?: string | null
  end_at?: string | null
  city?: string | null
  community?: { name?: string | null } | null
}

/** `official_tournaments/showcase` (+ `showcase_past`) → feed tournaments. */
export function mapShowcase(items: DbShowcaseItem[]): DyTournament[] {
  const seen = new Set<string>()
  const out: DyTournament[] = []
  for (const t of items) {
    if (!t.key || seen.has(t.key)) continue
    seen.add(t.key)
    out.push({
      Name: t.name ?? t.key,
      FeedMatches: `${DROPBALL_FEED_PREFIX}${t.key}`,
      FeedPlayers: `${DROPBALL_FEED_PREFIX}${t.key}`,
      ValidFrom: t.start_at?.slice(0, 10),
      ValidTo: (t.end_at ?? t.start_at)?.slice(0, 10),
      Country: "Україна",
      Section: t.city ?? undefined,
      Organization: t.community?.name ?? undefined,
    })
  }
  return out
}

// ── Matches ──────────────────────────────────────────────────────────────

const KNOCKOUT = ["Фінал", "1/2 фіналу", "1/4 фіналу", "1/8 фіналу", "1/16 фіналу"]

function roundLabel(m: DbMatch, topRound: Record<string, number>): string {
  const stage = m.stage ?? ""
  if (stage === "group") return `Група ${m.group ?? "?"} · тур ${m.round ?? 1}`
  if (stage === "playin") return "Плей-ін"
  if (stage === "place") return m.place ? `Матч за ${m.place}-е місце` : "Класифікація"
  let label: string
  if (m.third_place) label = "Матч за 3-тє місце"
  else if (m.fifth_place) label = "Матч за 5-те місце"
  else label = KNOCKOUT[(topRound[stage] ?? 0) - (m.round ?? 0)] ?? `Раунд ${m.round ?? "?"}`
  return stage === "lower" ? `Нижня сітка · ${label}` : label
}

const SPECIAL: Record<string, string> = { walkover: "W.O.", retired: "Ret.", dq: "DQ" }

function resultText(m: DbMatch): string {
  const sets = (m.sets ?? []).map((s) => `${s.a ?? 0}:${s.b ?? 0}`).join(" ")
  const special = SPECIAL[m.special ?? ""] ?? ""
  return [sets, special].filter(Boolean).join(" ")
}

function courtLabel(id: string | null | undefined, courts: Record<string, string>) {
  if (!id) return undefined
  const name = courts[id] ?? id
  return /^\d+$/.test(name) ? `Корт ${name}` : name
}

function side(entry: DbEntry, stableIds: boolean) {
  const people = [entry.captain, entry.partner].filter(
    (p): p is DbPerson => !!p && !!p.name?.trim(),
  )
  return {
    name: people.map((p) => p.name!.trim()).join("/"),
    id: stableIds ? people.map((p) => (p.key ? `db:${p.key}` : "")).join("/") : "",
  }
}

/** Matches with both pairs known, per category, in schedule order. */
export function mapMatches(data: DbBoardsData): DyMatchesResponse {
  const out: DyMatchesResponse = {}
  for (const b of data.boards) {
    const entries = new Map(b.draw.entries.map((e) => [e.key, e]))
    const topRound: Record<string, number> = {}
    for (const m of b.draw.matches) {
      if (m.third_place || m.fifth_place || !m.stage) continue
      topRound[m.stage] = Math.max(topRound[m.stage] ?? 0, m.round ?? 0)
    }
    const list: (DyMatch & { _sort: string })[] = []
    for (const m of b.draw.matches) {
      const ea = m.a?.entry ? entries.get(m.a.entry) : undefined
      const eb = m.b?.entry ? entries.get(m.b.entry) : undefined
      if (!ea || !eb || m.status === "cancelled") continue
      const at = m.start_at ?? ""
      const court = courtLabel(m.court, data.courts)
      list.push({
        id: m.key,
        date: at ? at.slice(0, 10) : "0001-01-01",
        time: at ? at.slice(11, 16) : "00:00",
        A: side(ea, data.stableIds),
        B: side(eb, data.stableIds),
        court,
        result: resultText(m) || undefined,
        round: roundLabel(m, topRound),
        division: b.name,
        _sort: `${at || "9999"}|${court ?? ""}|${String(m.number ?? 0).padStart(3, "0")}`,
      })
    }
    list.sort((x, y) => x._sort.localeCompare(y._sort))
    out[b.name] = list.map(({ _sort, ...m }) => m)
  }
  return out
}

// ── Players ──────────────────────────────────────────────────────────────

/** Individual players per category, pairs in seed order. */
export function mapPlayers(data: DbBoardsData): DyPlayersResponse {
  const out: DyPlayersResponse = {}
  for (const b of data.boards) {
    const pairs = b.draw.entries
      .filter((e) => !INACTIVE.has(e.status ?? ""))
      .sort((x, y) => (x.seed ?? 999) - (y.seed ?? 999))
    const rows: DyPlayerRow[] = []
    for (const e of pairs) {
      for (const p of [e.captain, e.partner]) {
        const name = p?.name?.trim()
        if (!name) continue
        rows.push(data.stableIds && p?.key ? { name, dyId: `db:${p.key}` } : { name })
      }
    }
    out[b.name] = rows
  }
  return out
}
