"use client"
import React, { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Download, Upload, ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { WorkspacePage } from "@/components/workspace-page"
import { MatchTechnicalTools } from "@/components/admin/match-technical-tools"
import { ResultPosterSettings } from "@/components/result-poster-settings"
import { useLanguage } from "@/contexts/language-context"
import { translations } from "@/lib/translations"
import { uiCopy } from "@/lib/ui-copy"
import { useMatch } from "@/hooks/use-match"
import { exportMatchToJson, importMatchFromJson } from "@/lib/match-storage"

export default function AdminMatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: matchId } = React.use(params)
  const router = useRouter()
  const { language } = useLanguage()
  const t = translations[language]
  const copy = uiCopy(language)
  const { match, loading, error, updateMatch } = useMatch(matchId)
  const [showAlert, setShowAlert] = useState(false)
  const [alertMessage, setAlertMessage] = useState("")
  const [importData, setImportData] = useState("")
  const [isImporting, setIsImporting] = useState(false)
  const importingRef = useRef(false)
  const copyMatchId = () => {
    navigator.clipboard.writeText(matchId)
    setAlertMessage(t.matchPage.matchCodeCopied)
    setShowAlert(true)
    setTimeout(() => setShowAlert(false), 2000)
  }

  const handleExportMatch = async () => {
    const jsonData = await exportMatchToJson(matchId)
    if (jsonData) {
      navigator.clipboard.writeText(jsonData)
      setAlertMessage(t.matchPage.matchDataCopied)
      setShowAlert(true)
      setTimeout(() => setShowAlert(false), 2000)
    }
  }

  const handleImportMatch = async () => {
    // Защита от двойного импорта (двойной клик / медленная сеть): иначе один
    // JSON импортируется дважды и создаёт дубликат матча.
    if (importingRef.current) return

    if (!importData.trim()) {
      setAlertMessage(t.matchPage.importDataRequired)
      setShowAlert(true)
      setTimeout(() => setShowAlert(false), 2000)
      return
    }

    importingRef.current = true
    setIsImporting(true)

    try {
      const matchId = await importMatchFromJson(importData)
      if (matchId) {
        setAlertMessage(t.matchPage.matchImported)
        setShowAlert(true)
        setTimeout(() => {
          setShowAlert(false)
          router.push(`/match/${matchId}`)
        }, 2000)
      } else {
        throw new Error("Ошибка импорта")
      }
    } catch (err) {
      setAlertMessage(t.matchPage.importError)
      setShowAlert(true)
      setTimeout(() => setShowAlert(false), 3000)
      // Сбрасываем флаг — даём повторить после ошибки.
      importingRef.current = false
      setIsImporting(false)
    }
  }


  return <WorkspacePage title={copy.administrative} description={matchId}>
    <Link href={`/match/${encodeURIComponent(matchId)}`} className="inline-flex items-center gap-2 mb-6 text-sm"><ArrowLeft size={16} />{copy.backToMatch}</Link>
    {showAlert && <p role="status" className="mb-4 rounded-lg border bg-white p-4">{alertMessage}</p>}
    {loading ? <p>{t.matchPage.loadingMatch}</p> : error ? <p role="alert">{error}</p> : <section className="workspace-section"><h2>{copy.broadcasts}</h2><MatchTechnicalTools match={match} matchId={matchId} copyMatchId={copyMatchId} /></section>}
    <section className="workspace-section"><h2>{copy.export}</h2>          <Card className="p-6 space-y-6">
            <div>
              <h3 className="text-lg font-medium mb-2">{t.matchPage.exportMatch}</h3>
              <p className="text-sm text-muted-foreground mb-4">{t.matchPage.exportDescription}</p>
              <Button onClick={handleExportMatch}>
                <Download className="mr-2 h-4 w-4" />
                {t.matchPage.exportButton}
              </Button>
            </div>

            <div>
              <h3 className="text-lg font-medium mb-2">{t.matchPage.importMatch}</h3>
              <p className="text-sm text-muted-foreground mb-4">{t.matchPage.importDescription}</p>
              <Textarea
                placeholder={t.matchPage.importPlaceholder}
                value={importData}
                onChange={(e) => setImportData(e.target.value)}
                className="mb-4"
                rows={6}
              />
              <Button onClick={handleImportMatch} disabled={isImporting}>
                <Upload className="mr-2 h-4 w-4" />
                {t.matchPage.importButton}
              </Button>
            </div>
          </Card>
</section>
    {match && !loading && !error && <section className="workspace-section"><h2>{copy.integrations}</h2><ResultPosterSettings match={match} updateMatch={updateMatch} /></section>}
  </WorkspacePage>
}
