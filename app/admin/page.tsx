"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Settings, Video, Plug, Bug, Trophy, Grid2X2 } from "lucide-react"
import { useLanguage } from "@/contexts/language-context"
import { uiCopy } from "@/lib/ui-copy"
import { WorkspacePage, WorkspaceCard } from "@/components/workspace-page"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function AdminPage() {
  const { language } = useLanguage()
  const copy = uiCopy(language)
  const router = useRouter()
  const [code, setCode] = useState("")
  const [error, setError] = useState(false)
  const openTools = (event: React.FormEvent) => {
    event.preventDefault()
    let id = code.trim()
    if (id.includes("/")) {
      try {
        const url = new URL(id, window.location.origin)
        if (url.origin !== window.location.origin) throw new Error("foreign origin")
        const found = /^\/(?:admin\/)?match\/([^/]+)(?:\/view)?\/?$/.exec(url.pathname)
        if (!found) throw new Error("not a match")
        id = decodeURIComponent(found[1])
      } catch { setError(true); return }
    }
    if (!/^[\w-]+$/.test(id)) { setError(true); return }
    router.push(`/admin/match/${encodeURIComponent(id)}`)
  }
  return <WorkspacePage title={copy.administrative} description={copy.adminDescription}>
    <div className="workspace-card-grid">
      <WorkspaceCard href="/dashboard" title={copy.courts} icon={<Grid2X2 />} />
      <WorkspaceCard href="/tournaments" title={copy.tournaments} description={copy.tournamentDescription} icon={<Trophy />} />
      <WorkspaceCard href="/settings" title={copy.settings} description={copy.clubSettings} icon={<Settings />} />
      <WorkspaceCard href="/admin/broadcast" title={copy.broadcasts} description={copy.broadcastDescription} icon={<Video />} />
      <WorkspaceCard href="/settings#integrations" title={copy.integrations} icon={<Plug />} />
      <WorkspaceCard href="/debug" title={copy.diagnostics} icon={<Bug />} />
    </div>
    <section className="workspace-section"><h2>{copy.export}</h2><p className="mb-3 text-sm text-slate-600">{copy.exportDescription}</p>
      <form className="workspace-tool-form" onSubmit={openTools}><label htmlFor="admin-match-code">{copy.matchCode}</label><div className="workspace-tool-form-row"><Input id="admin-match-code" value={code} onChange={e => { setCode(e.target.value); setError(false) }} required aria-invalid={error} aria-describedby={error ? "admin-match-error" : undefined} /><Button type="submit">{copy.openTools}</Button></div>{error && <p className="mt-2 text-sm text-red-700" id="admin-match-error" role="alert">{copy.invalidCode}</p>}</form>
    </section>
  </WorkspacePage>
}
