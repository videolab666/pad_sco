"use client"

import { Button } from "@/components/ui/button"
import { ArrowLeftRightIcon, RepeatIcon } from "lucide-react"
import { useSoundEffects } from "@/hooks/use-sound-effects"
import { useLanguage } from "@/contexts/language-context"
import { useEffect, useState, type ReactNode } from "react"
import CourtPreview from "@/components/court-svg-preview"
import { switchServer, swapCourtSides } from "@/lib/scoring-logic"
import { NewBallsIndicator } from "@/components/new-balls-indicator"
import { MatchTimerPanel } from "@/components/match-timer-panel"
import { TossDialog } from "@/components/toss-dialog"
import { EndMatchDialog } from "@/components/end-match-dialog"
import { AdjustScoreDialog } from "@/components/adjust-score-dialog"
import { MatchHistoryPanel } from "@/components/match-history-panel"
import { TiebreakChoiceDialog } from "@/components/tiebreak-choice-dialog"
import { OfficialCallDialog } from "@/components/official-call-dialog"
import { PowerPlayControls } from "@/components/power-play-controls"
import { RallyStatsDialog } from "@/components/rally-stats-dialog"
import { uiCopy } from "@/lib/ui-copy"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function manualSwitchSides(match: any, updateMatch: any) {
  const updatedMatch = { ...match, history: [] }
  updatedMatch.courtSides = swapCourtSides(updatedMatch.courtSides)
  updatedMatch.shouldChangeSides = false
  updateMatch(updatedMatch, { command: "switch-sides", args: {}, clientId: "score-controls" })
}

// Stage 3 / B4: switchServer теперь единый — импортируется из движка.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function manualSwitchServer(match: any, updateMatch: any) {
  // Deep copy: switchServer mutates currentServer, shared by a shallow copy.
  const updatedMatch = { ...JSON.parse(JSON.stringify(match)), history: [] }
  switchServer(updatedMatch)
  updateMatch(updatedMatch, {
    command: "set-server",
    args: { team: updatedMatch.currentServer.team, playerIndex: updatedMatch.currentServer.playerIndex },
    clientId: "score-controls",
  })
}

/** Referee score card footer: court positions plus the server / sides switches. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function RefereeCourtPanel({ match, updateMatch }: { match: any; updateMatch: any }) {
  const { t } = useLanguage()
  if (!match) return null
  return (
    <div className="referee-court">
      <CourtPreview match={match} />
      <div className="referee-quick-actions">
        <Button variant="outline" onClick={() => manualSwitchServer(match, updateMatch)} disabled={match.isCompleted || !updateMatch}><RepeatIcon className="h-4 w-4 mr-2 shrink-0" />{t("match.switchServer")}</Button>
        <Button variant="outline" onClick={() => manualSwitchSides(match, updateMatch)} disabled={match.isCompleted || !updateMatch}><ArrowLeftRightIcon className="h-4 w-4 mr-2 shrink-0" />{t("match.switchSides")}</Button>
      </div>
    </div>
  )
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function ScoreControls({ match, updateMatch, presentation = "default", children }: { match: any; updateMatch: any; presentation?: "default" | "referee"; children?: ReactNode }) {
  const { soundsEnabled, playSound, toggleSounds } = useSoundEffects()
  const { t, language } = useLanguage()
  const copy = uiCopy(language)

  // C3: no local copy of the match — `match` comes straight from the useMatch
  // hook (the single owner). updateMatch() applies optimistically there.
  const [fixedSides, setFixedSides] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("fixedSidesPreference")
      return saved ? saved === "true" : true
    }
    return true
  })


  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("fixedSidesPreference", fixedSides.toString())
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleFixedSidesChanged = (event: any) => {
      if (event.detail && event.detail.value !== undefined) {
        setFixedSides(event.detail.value)
      }
    }

    window.addEventListener("fixedSidesChanged", handleFixedSidesChanged)

    return () => {
      window.removeEventListener("fixedSidesChanged", handleFixedSidesChanged)
    }
  }, [fixedSides])

  if (!match) return null

  const currentSet = match.score.currentSet


  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderPlayerNames = (team: any) => {
    const players = team.players

    if (match.format === "singles" || players.length === 1) {
      return (
        <div className="text-sm text-muted-foreground text-center w-full overflow-hidden truncate">
          {players[0].name}
        </div>
      )
    }

    return (
      <div className="text-sm text-muted-foreground text-center w-full">
        <div className="truncate overflow-hidden">{players[0].name}</div>
        <div className="truncate overflow-hidden">{players[1].name}</div>
      </div>
    )
  }

  const isDecidingSet = match.score.sets.length + 1 === match.settings.sets
  const isTwoSetsMatch = match.settings.sets === 2 && match.score.teamA === 1 && match.score.teamB === 1
  const isFinalSet = isDecidingSet || isTwoSetsMatch

  if (presentation === "referee") return (
    <div>
      {/* Court positions and server / sides switches live in the score card (RefereeCourtPanel). */}
      <TiebreakChoiceDialog match={match} updateMatch={updateMatch} />
      <div><NewBallsIndicator match={match} updateMatch={updateMatch} /></div>
      {/* Flat, sibling sections — no spoiler inside another spoiler. */}
      <details className="referee-section">
        <summary>{copy.duringMatch}</summary>
        <div>
          <div className="referee-action-buttons">
            <OfficialCallDialog match={match} updateMatch={updateMatch} />
            <RallyStatsDialog match={match} updateMatch={updateMatch} />
          </div>
          <div className="mt-3 space-y-2"><PowerPlayControls match={match} updateMatch={updateMatch} /><MatchTimerPanel match={match} updateMatch={updateMatch} /></div>
        </div>
      </details>
      <AdjustScoreDialog match={match} updateMatch={updateMatch} variant="inline" />
      <details className="referee-section">
        <summary>{copy.matchSetup}</summary>
        <div>
          <div className="referee-action-buttons"><TossDialog match={match} updateMatch={updateMatch} /></div>
          {children && <div className="mt-3">{children}</div>}
        </div>
      </details>
      <div className="referee-section pt-3"><EndMatchDialog match={match} updateMatch={updateMatch} triggerClassName="referee-end-match" /></div>
    </div>
  )

  return (
    <div className="w-full space-y-2">
      <CourtPreview match={match} />

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <NewBallsIndicator match={match} updateMatch={updateMatch} />
        <div className="flex gap-1 flex-wrap">
          <TossDialog match={match} updateMatch={updateMatch} />
          <AdjustScoreDialog match={match} updateMatch={updateMatch} />
          <RallyStatsDialog match={match} updateMatch={updateMatch} />
          <OfficialCallDialog match={match} updateMatch={updateMatch} />
          <EndMatchDialog match={match} updateMatch={updateMatch} />
        </div>
      </div>

      <PowerPlayControls match={match} updateMatch={updateMatch} />
      <MatchTimerPanel match={match} updateMatch={updateMatch} />
      <TiebreakChoiceDialog match={match} updateMatch={updateMatch} />

      <div className="flex gap-2">
        <Button
          variant="outline"
          className="flex-1 text-xs sm:text-sm py-1 sm:py-2 score-button transition-all hover:bg-blue-50"
          onClick={() => manualSwitchServer(match, updateMatch)}
          disabled={match.isCompleted}
        >
          <RepeatIcon className="h-4 w-4 mr-1" />
          {t("match.switchServer")}
        </Button>

        <Button
          variant="outline"
          className="flex-1 text-xs sm:text-sm py-1 sm:py-2 score-button transition-all hover:bg-blue-50"
          onClick={() => manualSwitchSides(match, updateMatch)}
          disabled={match.isCompleted}
        >
          <ArrowLeftRightIcon className="h-4 w-4 mr-1" />
          {t("match.switchSides")}
        </Button>
      </div>

      <MatchHistoryPanel match={match} />
    </div>
  )
}
