"use client"

import type { ReactNode } from "react"
import { ArrowLeftRight, CircleDot, RotateCcw, Trophy } from "lucide-react"
import { useLanguage } from "@/contexts/language-context"
import { uiCopy } from "@/lib/ui-copy"
import { getGameScoreDisplay, getServeReminderAfterTiebreak, getServeSide, isPlayerServing } from "@/lib/match-view"
import type { Match, TeamKey } from "@/lib/types"
import { getLastMatchAction } from "@/lib/match-action-label"

interface Props {
  match: Match
  onPoint: (team: TeamKey) => void
  onUndo: () => void
  canUndo: boolean
  undoNotice: boolean
  fixedSides: boolean
  onFixedSidesChange: (value: boolean) => void
  disabled: boolean
  importantEvent: string
  /** Rendered at the bottom of the card, right after the set scores. */
  footer?: ReactNode
}

/** Presentation only: every command is handled by the existing ScoreBoard owner. */
export function RefereeScoreView({ match, onPoint, onUndo, canUndo, undoNotice, fixedSides, onFixedSidesChange, disabled, importantEvent, footer }: Props) {
  const { language, t } = useLanguage()
  const copy = uiCopy(language)
  const order: TeamKey[] = fixedSides && match.courtSides?.teamA === "right" ? ["teamB", "teamA"] : ["teamA", "teamB"]
  const names = (team: TeamKey) => match[team].players.map(p => p.name).join(" / ")
  const sets: { teamA: number; teamB: number }[] = [...match.score.sets]
  if (!match.isCompleted) sets.push(match.score.currentSet)
  const lastAction = getLastMatchAction(match, language)
  const serveReminder = getServeReminderAfterTiebreak(match)

  return (
    <div className="referee-score" data-testid="referee-score">
      <div className="referee-score-meta">
        <span className="referee-status"><span aria-hidden="true" />{match.isCompleted ? copy.completed : copy.live}</span>
        <button type="button" className="referee-layout-toggle" aria-pressed={fixedSides} onClick={() => onFixedSidesChange(!fixedSides)}>
          <ArrowLeftRight size={15} aria-hidden="true" />{t(fixedSides ? "match.fixedSides" : "match.fixedPlayers")}
        </button>
      </div>
      <div className="referee-teams">
        {order.map(team => (
          <div className="referee-team" key={team}>
            <div className="referee-team-heading">
              <span>{t(team === "teamA" ? "match.teamA" : "match.teamB")}</span>
              <span>{match.courtSides?.[team] === "left" ? copy.left : copy.right}</span>
            </div>
            <div className="referee-player-names">
              {match[team].players.map((player, index) => (
                <div className="referee-player" key={index} title={player.name}>
                  <span>{player.name}</span>
                  {isPlayerServing(match, team, index) && !match.isCompleted && <CircleDot size={17} aria-label={copy.serving} className="referee-serve-dot" />}
                </div>
              ))}
            </div>
            <button type="button" className="referee-point" data-team={team} aria-label={`${copy.point}: ${names(team)}`} onClick={() => onPoint(team)} disabled={disabled}>
              <span className="referee-point-value">{getGameScoreDisplay(match, team)}</span>
              <span className="referee-point-label">{match.isCompleted ? copy.completed : copy.addPoint}</span>
            </button>
            <div className="referee-games"><span>{copy.games}</span><strong>{match.score.currentSet[team]}</strong>{match.winner === team && match.isCompleted && <Trophy size={18} aria-label={copy.completed} />}</div>
          </div>
        ))}
      </div>
      <div className={`referee-serving${serveReminder ? " is-reminder" : ""}`} aria-live="polite">
        {match.isCompleted ? copy.completed : `${copy.serving}: ${match[match.currentServer.team].players[match.currentServer.playerIndex]?.name ?? "—"} · ${t(getServeSide(match) === "R" ? "match.rightSide" : "match.leftSide")}`}
      </div>
      <button type="button" className="referee-undo" onClick={onUndo} disabled={disabled || !canUndo}><RotateCcw size={18} aria-hidden="true" />{copy.undoPoint}</button>
      <div className="referee-last-action" role="status" aria-label={copy.lastAction} aria-live="polite" aria-atomic="true">
        <span>{copy.lastAction}</span><strong>{lastAction ?? copy.noActions}</strong>
      </div>
      {undoNotice && <p role="status" className="referee-notice">{t("match.undoUnavailable")}</p>}
      {/* The event line keeps its height; at a new set after a tiebreak (no point
          yet) it carries the serve reminder, so nothing shifts. */}
      <div className={`referee-event${!importantEvent && serveReminder ? " is-reminder" : ""}`} role="status">
        {importantEvent || (serveReminder ? (serveReminder === "continue" ? copy.serveReminderContinue : copy.serveReminderRules) : "\u00a0")}
      </div>
      <div className="referee-sets" aria-label={t("match.set")}>
        {sets.map((set, i) => <div className="referee-set" key={i}><span>{t("match.set")} {i + 1}</span><strong>{set[order[0]]} : {set[order[1]]}</strong></div>)}
      </div>
      {footer}
    </div>
  )
}
