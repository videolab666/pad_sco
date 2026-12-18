// Import players from a feed into local player storage (dedup by dyId / name).

import { v4 as uuidv4 } from "uuid"
import { getPlayers, addPlayer, updatePlayer } from "@/lib/player-storage"
import { hasCyrillic, transliterate } from "@/lib/dy/translit"
import type { Player } from "@/lib/types"

export interface ImportedPlayer {
  id: string
  name: string
}

export interface FeedPlayer {
  name: string
  dyId?: string
  /** ISO2 country code from the feed, when the tournament provides one. */
  country?: string
}

export interface ImportOptions {
  /** Transliterate Cyrillic (Russian/Ukrainian) names to Latin. */
  transliterate?: boolean
}

/** Final display name for an incoming feed name (trimmed, maybe translit). */
function importName(name: string, opts?: ImportOptions): string {
  const trimmed = name.trim()
  return opts?.transliterate && hasCyrillic(trimmed) ? transliterate(trimmed) : trimmed
}

/**
 * Lowercase spellings an existing local player may already use: the display
 * (possibly translit) name plus the original Cyrillic one, so toggling the
 * translit option between imports does not duplicate players.
 */
function dedupNames(rawName: string, displayName: string): string[] {
  return [...new Set([displayName, rawName.trim()])].map((n) => n.toLowerCase())
}

/**
 * Ensures a player exists in the local pool.
 * Dedup: first by dyId, then by name (case-insensitive). Returns the local id.
 */
export async function ensureLocalPlayer(
  feedPlayer: FeedPlayer,
  opts?: ImportOptions,
): Promise<ImportedPlayer> {
  const players = await getPlayers()
  const displayName = importName(feedPlayer.name, opts)
  const names = dedupNames(feedPlayer.name, displayName)
  const byDyId = feedPlayer.dyId
    ? players.find((p: Player) => p.dyId && String(p.dyId) === String(feedPlayer.dyId))
    : undefined
  const sameName = (p: Player, n: string) => p.name.trim().toLowerCase() === n.toLowerCase()
  // The display (possibly transliterated) spelling wins over the raw one, so an
  // existing Latin record is used even when an old Cyrillic duplicate exists.
  const byDisplay = players.find((p: Player) => sameName(p, displayName))
  const byName = byDisplay ?? players.find((p: Player) => names.includes(p.name.trim().toLowerCase()))
  const existing = byDyId ?? byName
  if (existing) {
    const patch: Partial<Player> = {}
    // Feed knows the country but the local record does not — backfill it so
    // the scoreboard can show the flag without manual editing.
    const feedCountry = feedPlayer.country?.trim().toUpperCase()
    if (feedCountry && !existing.country) patch.country = feedCountry
    // Transliteration is on but the only match is a Cyrillic record — rename
    // it, otherwise the scoreboard keeps showing Cyrillic for this player.
    const renameToLatin =
      !byDyId && !byDisplay && opts?.transliterate &&
      hasCyrillic(existing.name) && displayName !== existing.name
    if (renameToLatin) {
      patch.name = displayName
      if (feedPlayer.dyId && !existing.dyId) patch.dyId = feedPlayer.dyId
    }
    if (Object.keys(patch).length > 0) {
      const res = await updatePlayer(existing.id, patch)
      if (renameToLatin && res?.success) return { id: existing.id, name: displayName }
    }
    return { id: existing.id, name: existing.name }
  }

  const newPlayer: Player = {
    id: uuidv4(),
    name: displayName,
    dyId: feedPlayer.dyId,
    country: feedPlayer.country?.trim().toUpperCase() || undefined,
  }
  const res = await addPlayer(newPlayer) // writes to localStorage + Supabase
  if (!res.success) {
    // addPlayer rejected (a player with this name already exists) —
    // resolve to the existing record instead of returning an orphan id.
    const refreshed = await getPlayers()
    const found = refreshed.find((p: Player) => names.includes(p.name.trim().toLowerCase()))
    if (found) return { id: found.id, name: found.name }
  }
  return { id: newPlayer.id, name: newPlayer.name }
}

/** Bulk import (for the "select players from tournament" step). */
export async function importPlayers(
  list: FeedPlayer[],
  opts?: ImportOptions,
): Promise<ImportedPlayer[]> {
  const result: ImportedPlayer[] = []
  for (const p of list) result.push(await ensureLocalPlayer(p, opts))
  return result
}
