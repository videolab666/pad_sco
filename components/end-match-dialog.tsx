"use client"

import { useState } from "react"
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
import { AlertOctagon, CircleSlash, Flag, HeartPulse, Timer } from "lucide-react"
import { useLanguage } from "@/contexts/language-context"
import { endMatchManually } from "@/lib/match-end-reason"
import type { EndMatchReason, TeamKey } from "@/lib/types"

interface Props {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  match: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  updateMatch: any
  /** Extra classes for the trigger button (e.g. full-width colored on the referee desk). */
  triggerClassName?: string
}

type ReasonOption = {
  key: Exclude<EndMatchReason, "completed">
  labelKey: "endMatchRetired" | "endMatchConduct" | "endMatchTime" | "endMatchNoReason"
  descKey: "endMatchRetiredDesc" | "endMatchConductDesc" | "endMatchTimeDesc" | "endMatchNoReasonDesc"
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: any
}

const REASONS: ReasonOption[] = [
  { key: "retired-injury", labelKey: "endMatchRetired", descKey: "endMatchRetiredDesc", icon: HeartPulse },
  { key: "conduct", labelKey: "endMatchConduct", descKey: "endMatchConductDesc", icon: AlertOctagon },
  { key: "time-up", labelKey: "endMatchTime", descKey: "endMatchTimeDesc", icon: Timer },
  { key: "no-reason", labelKey: "endMatchNoReason", descKey: "endMatchNoReasonDesc", icon: CircleSlash },
]

export function EndMatchDialog({ match, updateMatch, triggerClassName }: Props) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<ReasonOption["key"] | null>(null)

  // Doubles: show the whole pair, not just the first player.
  const teamName = (team: TeamKey, fallback: string) =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (match?.[team]?.players ?? []).map((p: any) => p?.name).filter(Boolean).join(" / ") || fallback
  const teamAName = teamName("teamA", t("extras.teamA"))
  const teamBName = teamName("teamB", t("extras.teamB"))

  // winner === null — the match ends without a winner (no ratings applied).
  const onWinner = (winner: TeamKey | null) => {
    if (!reason || !updateMatch) return
    // Шаг 3 (§99): досрочное завершение — командой end-match {reason, winner};
    // снапшот пишем локально (сервер применит ту же endMatchManually).
    const next = endMatchManually(match, reason, winner)
    updateMatch(next, {
      command: "end-match",
      args: { reason, winner },
      clientId: "end-match-dialog",
    })
    setOpen(false)
    setReason(null)
  }

  const chosen = REASONS.find((r) => r.key === reason)
  const ChosenIcon = chosen?.icon

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setReason(null) }}>
      <DialogTrigger asChild>
        <Button variant={triggerClassName ? "default" : "outline"} size={triggerClassName ? "default" : "sm"} className={triggerClassName} disabled={match?.isCompleted}>
          <Flag className="h-4 w-4 mr-1" />
          {t("extras.endMatch")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("extras.endMatchTitle")}</DialogTitle>
          <DialogDescription>
            {!reason ? t("extras.endMatchPickReason") : t("extras.endMatchWhoWins")}
          </DialogDescription>
        </DialogHeader>

        {!reason && (
          <div className="grid grid-cols-1 gap-2">
            {REASONS.map((r) => {
              const Icon = r.icon
              return (
                <Button key={r.key} variant="outline" className="justify-start" onClick={() => setReason(r.key)}>
                  <Icon className="h-4 w-4 mr-2" />
                  <div className="text-left">
                    <div className="font-medium">{t(`extras.${r.labelKey}`)}</div>
                    <div className="text-xs text-muted-foreground">{t(`extras.${r.descKey}`)}</div>
                  </div>
                </Button>
              )
            })}
          </div>
        )}

        {reason && chosen && ChosenIcon && (
          <>
            <div className="flex items-center gap-2 rounded-md border bg-muted/50 px-3 py-2 text-sm">
              <ChosenIcon className="h-4 w-4 shrink-0" />
              <span className="font-medium">{t(`extras.${chosen.labelKey}`)}</span>
              <span className="text-xs text-muted-foreground">{t(`extras.${chosen.descKey}`)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button className="h-auto whitespace-normal py-2" onClick={() => onWinner("teamA")}>
                {t("extras.tossWins", { name: teamAName })}
              </Button>
              <Button className="h-auto whitespace-normal py-2" onClick={() => onWinner("teamB")}>
                {t("extras.tossWins", { name: teamBName })}
              </Button>
              <Button variant="outline" className="col-span-2" onClick={() => onWinner(null)}>
                <CircleSlash className="h-4 w-4 mr-2" />
                {t("extras.endMatchNoWinner")}
              </Button>
            </div>
          </>
        )}

        <DialogFooter>
          {reason && (
            <Button variant="ghost" size="sm" onClick={() => setReason(null)}>
              {t("extras.back")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
