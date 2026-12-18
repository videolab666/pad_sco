// Task 6 — Extended tiebreak formats.
//
// APK supports five tiebreak win-conditions:
//   - TwoClearPoints              : the standard rule (margin 2)
//   - SuddenDeath                 : margin 1
//   - SelectOneOrTwo              : the receiver picks +1 or +2 at base target
//   - SelectOneTwoOrThree         : picks +1, +2 or +3
//   - SelectOneOrThree            : picks +1 or +3
//
// The engine handles "two-clear" and "sudden-death". The three "select"
// variants (as in the APK / squash "setting"): when the tiebreak is LEVEL one
// point short of its target (6-6 in a tiebreak to 7), the receiver chooses
// how many more points to play — 1 (next point wins) or 2 / 3 (first to 8 /
// 9). From there the first team to reach the new target wins, no two-point
// margin. The choice lives on the current set (`tiebreakPlus`), so it applies
// to this tiebreak only and is asked once.

import type { PendingTiebreakChoice, TeamKey, TiebreakFormatExt } from "./types"
import { appendMatchEvent, appendStateOverrideEvent } from "./match-events"

/** Receiver-select options per format, or null for plain margin formats. */
export function getTiebreakAddOptions(format: string | undefined): number[] | null {
  switch (format) {
    case "receiver-select-1-or-2":
      return [1, 2]
    case "receiver-select-1-2-or-3":
      return [1, 2, 3]
    case "receiver-select-1-or-3":
      return [1, 3]
    default:
      return null
  }
}

/** Numeric margin used by the regular tiebreak win check. */
export function getTiebreakWinMarginExt(format: string | undefined): number {
  if (format === "sudden-death" || getTiebreakAddOptions(format)) return 1
  return 2
}

/** Base tiebreak target (length) for the current set. */
function baseTarget(match: any): number {
  const cs = match?.score?.currentSet
  if (cs?.isSuperTiebreak) {
    return Number(match?.settings?.finalSetTiebreakLength) || 10
  }
  return Number(match?.settings?.tiebreakLength) || 7
}

/**
 * True when a receiver-select tiebreak is level one point short of its target
 * (6-6 in a tiebreak to 7) and the receiver has not chosen yet — the moment
 * the scoreboard stages a pendingTiebreakChoice.
 */
export function shouldAskTiebreakTargetChoice(match: any): boolean {
  const cs = match?.score?.currentSet
  if (!cs?.isTiebreak || cs.tiebreakPlus != null) return false
  const options = getTiebreakAddOptions(match?.settings?.tiebreakFormat)
  if (!options) return false
  const target = baseTarget(match)
  const cg = cs.currentGame ?? { teamA: 0, teamB: 0 }
  const a = typeof cg.teamA === "number" ? cg.teamA : 0
  const b = typeof cg.teamB === "number" ? cg.teamB : 0
  return a === b && a === target - 1
}

/** Build the pending-choice object that the scoreboard dialog will render. */
export function buildPendingTiebreakChoice(match: any, receiver: TeamKey): PendingTiebreakChoice {
  const options = getTiebreakAddOptions(match?.settings?.tiebreakFormat) ?? [2]
  return {
    baseTarget: baseTarget(match),
    options,
    receiverTeam: receiver,
  }
}

/** Stage the pending choice on the match snapshot — does NOT change the score. */
export function stageTiebreakChoice(match: any, receiver: TeamKey, now: Date = new Date()): any {
  if (!match) return match
  const next = JSON.parse(JSON.stringify(match))
  next.pendingTiebreakChoice = buildPendingTiebreakChoice(next, receiver)
  return appendMatchEvent(next, {
    type: "manual-score-edit",
    setIndex: next.score?.sets?.length ?? 0,
    gameIndex: next.score?.currentSet?.games?.length ?? 0,
    payload: { action: "stage-tiebreak-choice", receiver, options: next.pendingTiebreakChoice.options },
    at: now.toISOString(),
  })
}

/**
 * Apply the receiver's choice: play `offset` more points (1 = the next point
 * wins, 2 = first to target + 1, …). Stored on the current set only — the
 * match settings, and so every later tiebreak, keep their configured length.
 */
export function applyTiebreakChoice(match: any, offset: number, now: Date = new Date()): any {
  if (!match?.pendingTiebreakChoice) return match
  const choice = match.pendingTiebreakChoice as PendingTiebreakChoice
  if (!choice.options.includes(offset)) return match

  const next = JSON.parse(JSON.stringify(match))
  const before = { tiebreakPlus: next.score?.currentSet?.tiebreakPlus ?? null }
  if (next.score?.currentSet) next.score.currentSet.tiebreakPlus = offset - 1
  delete next.pendingTiebreakChoice
  // Journaled as a state override (the score carries tiebreakPlus; settings
  // included so a replay matches the live rules exactly) — replay-based undo
  // keeps the choice for the following points.
  return appendStateOverrideEvent(next, "apply-tiebreak-choice", before, { includeSettings: true, now })
}

/** True when the format does not require any operator choice (two-clear / sudden-death). */
export function isPlainTiebreakFormat(format: string | undefined): boolean {
  if (!format) return true
  return format === "two-clear" || format === "sudden-death"
}
