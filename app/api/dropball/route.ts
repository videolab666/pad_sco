import { type NextRequest, NextResponse } from "next/server"
import { DROPBALL_API, DROPBALL_KEY_RE } from "@/lib/dropball/dropball-config"
import {
  boardsFromGuest,
  boardsFromToken,
  mapMatches,
  mapPlayers,
  mapShowcase,
  type DbBoardsData,
} from "@/lib/dropball/dropball-map"

// Server-side DropBall reader for the import wizard.
//   ?op=tournaments            → DyTournament[]
//   ?op=matches&key=ot_…       → DyMatchesResponse
//   ?op=players&key=ot_…       → DyPlayersResponse
// With DROPBALL_TOKEN (personal dbp_live_… token, server env only) names are
// full and player ids stable; without it the public board is used.

const TOURNAMENTS_TTL_MS = 5 * 60 * 1000
const BOARDS_TTL_MS = 60 * 1000
const cache = new Map<string, { at: number; data: unknown }>()

async function cached<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < ttl) return hit.data as T
  const data = await load()
  cache.set(key, { at: Date.now(), data })
  return data
}

async function dbGet<T>(action: string, params: Record<string, string>, token?: string): Promise<T> {
  const url = `${DROPBALL_API}/${action}?${new URLSearchParams(params)}`
  const ctrl = new AbortController()
  const tm = setTimeout(() => ctrl.abort(), 15000)
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: { accept: "application/json", ...(token ? { "x-api-key": token } : {}) },
    })
    if (!r.ok) throw new Error(`dropball ${action} ${r.status}`)
    return (await r.json()) as T
  } finally {
    clearTimeout(tm)
  }
}

async function loadBoards(key: string): Promise<DbBoardsData> {
  const token = process.env.DROPBALL_TOKEN?.trim()
  if (token) {
    try {
      const info = await dbGet<{ divisions?: { key: string }[] }>(
        "official_tournaments/info", { target: key }, token)
      const draws: Record<string, unknown> = {}
      // Sequential: the API allows 10 req/s per player.
      for (const d of info.divisions ?? []) {
        draws[d.key] = await dbGet("official_tournaments/draw", { target: key, division: d.key }, token)
      }
      return boardsFromToken(info as Parameters<typeof boardsFromToken>[0], draws)
    } catch {
      // Revoked/expired token or a private tournament — fall back to public data.
    }
  }
  const board = await dbGet<Parameters<typeof boardsFromGuest>[0]>(
    "share/official/board", { target: key })
  return boardsFromGuest(board)
}

export async function GET(req: NextRequest) {
  const op = req.nextUrl.searchParams.get("op")
  try {
    if (op === "tournaments") {
      const list = await cached("tournaments", TOURNAMENTS_TTL_MS, async () => {
        const [current, past] = await Promise.all([
          dbGet<unknown[]>("official_tournaments/showcase", {}),
          dbGet<unknown[]>("official_tournaments/showcase_past", {}).catch(() => []),
        ])
        return mapShowcase([...(current ?? []), ...(past ?? [])] as Parameters<typeof mapShowcase>[0])
      })
      return NextResponse.json(list)
    }
    if (op === "matches" || op === "players") {
      const key = req.nextUrl.searchParams.get("key") ?? ""
      if (!DROPBALL_KEY_RE.test(key)) {
        return NextResponse.json({ error: "bad key" }, { status: 400 })
      }
      const data = await cached(`boards:${key}`, BOARDS_TTL_MS, () => loadBoards(key))
      return NextResponse.json(op === "matches" ? mapMatches(data) : mapPlayers(data))
    }
    return NextResponse.json({ error: "bad op" }, { status: 400 })
  } catch {
    return NextResponse.json({ error: "dropball unavailable" }, { status: 502 })
  }
}
