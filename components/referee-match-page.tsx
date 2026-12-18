"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { ArrowLeft, History, Share2, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ScoreBoard } from "@/components/score-board"
import { RefereeCourtPanel, ScoreControls } from "@/components/score-controls"
import { MatchSettings } from "@/components/match-settings"
import { MatchHistoryPanel } from "@/components/match-history-panel"
import { ShareCardButton } from "@/components/share-card-button"
import { OfflineNotice } from "@/components/offline-notice"
import { MatchSyncStatus } from "@/components/match-sync-status"
import { getMatchShareUrl } from "@/lib/match-storage"
import { useMatch } from "@/hooks/use-match"
import { useLanguage } from "@/contexts/language-context"
import { uiCopy } from "@/lib/ui-copy"

export default function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: matchId } = React.use(params)
  const { language, t } = useLanguage()
  const copy = uiCopy(language)
  // One canonical owner across both responsive layouts. Never mount a second scoreboard.
  const { match, loading, error, notice, updateMatch } = useMatch(matchId)
  const [alert, setAlert] = useState("")
  useEffect(() => {
    const onSideChange = () => setAlert(t("matchPage.sidesSwapped"))
    window.addEventListener("courtSidesSwapped", onSideChange)
    return () => window.removeEventListener("courtSidesSwapped", onSideChange)
  }, [language])
  useEffect(() => { if (notice) setAlert(notice) }, [notice])

  useEffect(() => {
    if (!alert) return
    const timer = setTimeout(() => setAlert(""), 3500)
    return () => clearTimeout(timer)
  }, [alert])

  const handleShare = async (audience: "referee" | "viewer") => {
    try {
      const refereeUrl = getMatchShareUrl(matchId)
      const url = audience === "viewer" ? `${refereeUrl}/view` : refereeUrl
      if (navigator.share) await navigator.share({ title: t("matchPage.shareMatchTitle"), url })
      else { await navigator.clipboard.writeText(url); setAlert(t("matchPage.linkCopied")) }
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) setAlert(t("common.error"))
    }
  }

  if (loading) return <div className="workspace-page" role="status">{t("matchPage.loadingMatch")}</div>
  if (error || !match) return <div className="workspace-page"><h1 className="text-2xl font-bold">{t("matchPage.errorTitle")}</h1><p role="alert" className="my-4">{error}</p><Link href="/referee">{copy.allMatches}</Link></div>

  return (
    <section className="referee-page">
      {alert && <div className="referee-alert rounded-xl border bg-white p-4 text-sm" role="status">{alert}</div>}

      <header className="referee-header">
        <h1>{copy.refereeDesk}</h1>
        <div className="referee-header-meta">{match.courtNumber != null && <span>{copy.courts} · {match.courtNumber}</span>}<Link href="/referee" aria-label={copy.allMatches} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border bg-white"><ArrowLeft size={18} aria-hidden="true" /></Link></div>
      </header>
      <OfflineNotice compact />
      <div className="referee-grid">
        <div className="referee-primary" id="score">
          <ScoreBoard match={match} updateMatch={updateMatch} presentation="referee" refereeFooter={<RefereeCourtPanel match={match} updateMatch={updateMatch} />} />
        </div>
        <div className="referee-side">
          <section className="referee-panel" id="actions" aria-labelledby="referee-actions-title">
            <h2 id="referee-actions-title">{copy.actions}</h2>
            <ScoreControls match={match} updateMatch={updateMatch} presentation="referee">
              <MatchSettings match={match} updateMatch={updateMatch} showIntegrations={false} />
            </ScoreControls>
          </section>
          {/* Below the controls: appearing/disappearing must not shift the point buttons. */}
          <MatchSyncStatus matchId={match.id} />
          <section className="referee-panel" id="history" aria-labelledby="referee-history-title">
            <h2 className="referee-history-header" id="referee-history-title"><History size={18} aria-hidden="true" />{copy.history}</h2>
            <MatchHistoryPanel match={match} />
          </section>
          <section className="referee-panel">
            <details><summary>{copy.sharing}</summary><div className="grid gap-2">
              <Button variant="outline" onClick={() => void handleShare("viewer")}><Share2 className="mr-2 h-4 w-4" />{copy.shareViewerLink}</Button>
              <Button variant="outline" onClick={() => void handleShare("referee")}><Share2 className="mr-2 h-4 w-4" />{copy.shareRefereeLink}</Button>
              <Button variant="outline" asChild><Link href={`/match/${encodeURIComponent(matchId)}/view`}><ExternalLink className="mr-2 h-4 w-4" />{t("matchPage.viewScore")}</Link></Button>
              <ShareCardButton matchId={matchId} />
            </div></details>
            {match.created_via_court_link !== true && <Link className="mt-4 inline-flex min-h-11 items-center text-sm underline text-slate-600" href={`/admin/match/${encodeURIComponent(matchId)}`}>{copy.administrative}</Link>}
          </section>
        </div>
      </div>
    </section>
  )
}
