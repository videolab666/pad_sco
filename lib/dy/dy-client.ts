// Client-side helpers: call /api/dy/* and normalize the response.

import { DY_SEQUENCE_KEY } from "./dy-config"
import { splitPlayerEntry } from "./dy-normalize"
import {
  DROPBALL_FEED_PREFIX,
  DROPBALL_PLATFORM_KEY,
  DROPBALL_TOURNAMENTS_FEED,
} from "@/lib/dropball/dropball-config"
import type {
  DyFeedType,
  DyPlayer,
  DyTournament,
  DyMatchesResponse,
  DyPlayersResponse,
} from "./dy-types"

const proxy = (urlOrPath: string) => `/api/dy?url=${encodeURIComponent(urlOrPath)}`

async function getJson<T>(urlOrPath: string): Promise<T> {
  const r = await fetch(proxy(urlOrPath))
  if (!r.ok) throw new Error(`dy fetch ${r.status}`)
  return r.json() as Promise<T>
}

// DropBall is not part of the double-yellow feeds: it is served by our own
// /api/dropball route in the same shapes, under "dropball:…" feed paths.
const isDropball = (path?: string) => !!path?.startsWith(DROPBALL_FEED_PREFIX)
const dropballKey = (path: string) => path.slice(DROPBALL_FEED_PREFIX.length)

async function getDropball<T>(query: string): Promise<T> {
  const r = await fetch(`/api/dropball?${query}`)
  if (!r.ok) throw new Error(`dropball fetch ${r.status}`)
  return r.json() as Promise<T>
}

export const DROPBALL_PLATFORM: DyFeedType = {
  key: DROPBALL_PLATFORM_KEY,
  displayName: "DropBall",
  shortDescription: "Офіційні турніри dropball.app",
  imageUrl: "https://dropball.app/assets/logo-mark.svg",
  bgColor: "#FFFFFF",
  textColor: "#000000",
  subFeedUrl: DROPBALL_TOURNAMENTS_FEED,
  isLeague: false,
}

/** Step 1: list of platforms (feed types) in Sequence-TennisPadel order. */
export async function getPlatforms(): Promise<DyFeedType[]> {
  const root = await getJson<Record<string, any>>("/feed/feeds.php")
  const meta = root.FeedMetaData ?? {}
  const seq: string[] = meta[DY_SEQUENCE_KEY] ?? meta["Sequence"] ?? []
  const lang = "en" // DisplayName-<lang>; "en" is the safe default
  const feeds = seq
    .filter((k) => k !== "FeedMetaData" && !k.startsWith("-"))
    .map((key) => {
      const d = meta[key] ?? {}
      return {
        key,
        displayName: d[`DisplayName-${lang}`] ?? d.DisplayName ?? key,
        shortDescription: d.ShortDescription,
        imageBase64: d.Image,
        imageUrl: d.ImageURL,
        bgColor: d.BGColor ?? "#FFFFFF",
        textColor: d.TextColor ?? "#000000",
        subFeedUrl: typeof root[`${key}.URL`] === "string" ? root[`${key}.URL`] : undefined,
        embedded: Array.isArray(root[key]) ? (root[key] as DyTournament[]) : undefined,
        isLeague: /league/i.test(key),
      } as DyFeedType
    })
    // keep only platforms that actually have tournaments to show
    .filter((p) => p.subFeedUrl || p.embedded)
  return [DROPBALL_PLATFORM, ...feeds]
}

/** Step 2: tournaments of the selected platform. */
export async function getTournaments(platform: DyFeedType): Promise<DyTournament[]> {
  if (isDropball(platform.subFeedUrl)) return getDropball<DyTournament[]>("op=tournaments")
  if (platform.subFeedUrl) return getJson<DyTournament[]>(platform.subFeedUrl)
  return platform.embedded ?? []
}

/** Step 3: matches and players of a specific tournament. */
export const getMatches = (t: DyTournament) =>
  isDropball(t.FeedMatches)
    ? getDropball<DyMatchesResponse>(`op=matches&key=${encodeURIComponent(dropballKey(t.FeedMatches))}`)
    : getJson<DyMatchesResponse>(t.FeedMatches)

/**
 * Players of a tournament, already split into individuals. Doubles feeds
 * (e.g. rankedin) emit one entry per pair ("A/B"), so entries are split
 * here — otherwise a pair would be imported as a single player.
 */
export async function getTournamentPlayers(t: DyTournament): Promise<DyPlayersResponse> {
  if (!t.FeedPlayers) return {}
  // DropBall rows already come split into individual players.
  if (isDropball(t.FeedPlayers)) {
    return getDropball<DyPlayersResponse>(
      `op=players&key=${encodeURIComponent(dropballKey(t.FeedPlayers))}`)
  }
  const resp = await getJson<Record<string, DyPlayer[]>>(t.FeedPlayers)
  const out: DyPlayersResponse = {}
  for (const [cat, arr] of Object.entries(resp)) {
    if (Array.isArray(arr)) out[cat] = arr.flatMap((p) => splitPlayerEntry(p))
  }
  return out
}
