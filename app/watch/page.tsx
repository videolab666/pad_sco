"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { WorkspacePage } from "@/components/workspace-page"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { getMatch } from "@/lib/match-storage"
import { useLanguage } from "@/contexts/language-context"
import { uiCopy } from "@/lib/ui-copy"

export default function WatchPage() {
  const { language, t } = useLanguage()
  const copy = uiCopy(language)
  const router = useRouter()
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const join = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy || !code.trim()) return
    setBusy(true)
    setError("")
    try {
      const match = await getMatch(code.trim())
      if (match) router.push(`/match/${encodeURIComponent(match.id)}/view`)
      else setError(t("matchPage.matchNotFound"))
    } catch { setError(t("matchPage.errorLoadingMatch")) }
    finally { setBusy(false) }
  }
  return <WorkspacePage title={copy.join} description={copy.player}><form onSubmit={join} className="workspace-tool-form max-w-xl"><label htmlFor="viewer-code">{t("matchPage.matchCode")}</label><div className="workspace-tool-form-row"><Input id="viewer-code" value={code} onChange={e => setCode(e.target.value)} required disabled={busy} /><Button type="submit" disabled={busy}>{busy ? t("common.loading") : copy.watch}</Button></div>{error && <p role="alert" className="mt-3 text-red-700">{error}</p>}</form></WorkspacePage>
}
