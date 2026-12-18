"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Pencil, RotateCcw, Undo2 } from "lucide-react"
import { useLanguage } from "@/contexts/language-context"
import { adjustCurrentGame, adjustCurrentSet, adjustCurrentServer } from "@/lib/match-adjust"
import { reseedJournal, undoBackOneGame, undoBackOneSet, verifyJournal } from "@/lib/match-undo"
import type { TeamKey } from "@/lib/types"

interface Props {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  match: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  updateMatch: any
  /** "dialog" (default): button + modal. "inline": an always-rendered <details> spoiler. */
  variant?: "dialog" | "inline"
}

const GAME_OPTIONS: { value: 0 | 1 | 2 | 3 | "Ad"; label: string }[] = [
  { value: 0, label: "0" },
  { value: 1, label: "15" },
  { value: 2, label: "30" },
  { value: 3, label: "40" },
  { value: "Ad", label: "Ad" },
]

export function AdjustScoreDialog({ match, updateMatch, variant = "dialog" }: Props) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)

  const cs = match?.score?.currentSet
  const cg = cs?.currentGame ?? { teamA: 0, teamB: 0 }
  const [gameA, setGameA] = useState<0 | 1 | 2 | 3 | "Ad">(toPointIndex(cg.teamA))
  const [gameB, setGameB] = useState<0 | 1 | 2 | 3 | "Ad">(toPointIndex(cg.teamB))
  const [setA, setSetA] = useState<number>(cs?.teamA ?? 0)
  const [setB, setSetB] = useState<number>(cs?.teamB ?? 0)

  // Journal-based undo availability (same cheap probe the scoreboard uses;
  // integrity is fully verified at click time by verifyJournal).
  const canUndo = verifyJournal(match).canUndo

  const detailsRef = useRef<HTMLDetailsElement>(null)
  const inline = variant === "inline"

  const resetFromMatch = () => {
    setGameA(toPointIndex(cg.teamA))
    setGameB(toPointIndex(cg.teamB))
    setSetA(cs?.teamA ?? 0)
    setSetB(cs?.teamB ?? 0)
  }

  // Inline form stays mounted: follow the live score so "Apply" never writes
  // values picked against an outdated score.
  useEffect(() => {
    if (inline) resetFromMatch()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inline, cg.teamA, cg.teamB, cs?.teamA, cs?.teamB])

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) resetFromMatch()
  }

  const close = () => {
    if (inline) {
      resetFromMatch()
      if (detailsRef.current) detailsRef.current.open = false
    } else {
      setOpen(false)
    }
  }

  // Шаг 3 (§99): коррекции уходят командами; снапшот — локально (один раз
  // на пачку правок, команды — по одной на каждую).
  const sendCommands = (commands: Array<{ command: string; args: Record<string, unknown> }>, next: any) => {
    updateMatch(next, { command: "batch", args: { commands }, clientId: "adjust-dialog" })
  }

  const apply = () => {
    if (!updateMatch || !match) return
    let next = adjustCurrentGame(match, { teamA: gameA, teamB: gameB })
    next = adjustCurrentSet(next, { teamA: setA, teamB: setB })
    sendCommands(
      [
        { command: "adjust-game", args: { teamA: gameA, teamB: gameB } },
        { command: "adjust-set", args: { teamA: setA, teamB: setB } },
      ],
      next,
    )
    close()
  }

  const setServer = (team: TeamKey) => {
    if (!updateMatch || !match) return
    sendCommands([{ command: "set-server", args: { team, playerIndex: 0 } }], adjustCurrentServer(match, team, 0))
  }

  // Undo game/set: the replayed snapshot carries the SEED's revision, so bump
  // it above the live one — otherwise the optimistic-state guard rejects it.
  const undoWithRevision = (undone: any, command: string) => {
    if (!undone || undone === match) return
    undone.revision = typeof match?.revision === "number" ? match.revision : 0
    sendCommands([{ command, args: {} }], undone)
    close()
  }

  const locked = !!match?.isCompleted

  const body = (
        <div className="space-y-3">
          <div>
            <Label className="text-xs">{t("extras.adjustGamePoints")}</Label>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <PointSelect value={gameA} onChange={setGameA} label={t("extras.teamA")} />
              <PointSelect value={gameB} onChange={setGameB} label={t("extras.teamB")} />
            </div>
          </div>
          <div>
            <Label className="text-xs">{t("extras.adjustSetGames")}</Label>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <NumberSpinner value={setA} onChange={setSetA} label={t("extras.teamA")} />
              <NumberSpinner value={setB} onChange={setSetB} label={t("extras.teamB")} />
            </div>
          </div>
          <div>
            <Label className="text-xs">{t("extras.adjustServingTeam")}</Label>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <Button variant={match?.currentServer?.team === "teamA" ? "default" : "outline"} disabled={locked} onClick={() => setServer("teamA")}>{t("extras.teamA")}</Button>
              <Button variant={match?.currentServer?.team === "teamB" ? "default" : "outline"} disabled={locked} onClick={() => setServer("teamB")}>{t("extras.teamB")}</Button>
            </div>
          </div>

          {/* Откаты целого гейма/сета — открывают предыдущий гейм/сет на реальном счёте */}
          <div className="border-t pt-3 space-y-2">
            <Label className="text-xs">{t("extras.undoSection")}</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                className="flex-1 py-2 px-2 bg-gradient-to-br from-blue-800 to-blue-950 hover:from-blue-700 hover:to-blue-900 active:from-blue-600 active:to-blue-800 text-white border border-blue-700 rounded-md text-sm font-medium flex items-center justify-center transition-all shadow-md transform active:scale-95 active:translate-y-1 active:shadow-inner disabled:opacity-50 disabled:pointer-events-none"
                disabled={!canUndo || match?.isCompleted}
                title={!canUndo ? t("match.undoUnavailable") : undefined}
                onClick={() => undoWithRevision(undoBackOneGame(match), "undo-game")}
              >
                <Undo2 className="h-4 w-4 mr-1" />
                {t("match.undoGame")}
              </Button>
              <Button
                className="flex-1 py-2 px-2 bg-gradient-to-br from-blue-800 to-blue-950 hover:from-blue-700 hover:to-blue-900 active:from-blue-600 active:to-blue-800 text-white border border-blue-700 rounded-md text-sm font-medium flex items-center justify-center transition-all shadow-md transform active:scale-95 active:translate-y-1 active:shadow-inner disabled:opacity-50 disabled:pointer-events-none"
                disabled={!canUndo || match?.isCompleted}
                title={!canUndo ? t("match.undoUnavailable") : undefined}
                onClick={() => undoWithRevision(undoBackOneSet(match), "undo-set")}
              >
                <RotateCcw className="h-4 w-4 mr-1" />
                {t("match.undoSet")}
              </Button>
            </div>
            {!canUndo && !match?.isCompleted && (
              <Button variant="outline" size="sm" className="w-full" onClick={() => undoWithRevision(reseedJournal(match), "repair-journal")}>
                <Undo2 className="h-3 w-3 mr-1" />
                {t("extras.undoRepair")}
              </Button>
            )}
            <p className="text-[11px] leading-snug text-muted-foreground">
              {t("extras.undoHint")}
            </p>
          </div>
        </div>
  )

  if (inline) return (
    <details ref={detailsRef} className="referee-section">
      <summary>{t("extras.adjustTitle")}</summary>
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground">{t("extras.adjustDescription")}</p>
        {body}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={close}>{t("extras.cancel")}</Button>
          <Button onClick={apply} disabled={locked}>{t("extras.apply")}</Button>
        </div>
      </div>
    </details>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={locked}>
          <Pencil className="h-4 w-4 mr-1" />
          {t("extras.adjust")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("extras.adjustTitle")}</DialogTitle>
          <DialogDescription>{t("extras.adjustDescription")}</DialogDescription>
        </DialogHeader>
        {body}
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>{t("extras.cancel")}</Button>
          <Button onClick={apply}>{t("extras.apply")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PointSelect({ value, onChange, label }: { value: 0 | 1 | 2 | 3 | "Ad"; onChange: (v: 0 | 1 | 2 | 3 | "Ad") => void; label: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className="flex flex-wrap gap-1">
        {GAME_OPTIONS.map((o) => (
          <Button key={String(o.value)} variant={value === o.value ? "default" : "outline"} size="sm" onClick={() => onChange(o.value)}>
            {o.label}
          </Button>
        ))}
      </div>
    </div>
  )
}

function NumberSpinner({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => onChange(Math.max(0, value - 1))}>−</Button>
        <span className="w-6 text-center font-mono">{value}</span>
        <Button variant="outline" size="sm" onClick={() => onChange(value + 1)}>+</Button>
      </div>
    </div>
  )
}

function toPointIndex(v: unknown): 0 | 1 | 2 | 3 | "Ad" {
  if (v === "Ad") return "Ad"
  if (v === 15) return 1
  if (v === 30) return 2
  if (v === 40) return 3
  return 0
}
