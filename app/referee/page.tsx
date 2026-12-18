"use client"

import { CircleDot, LogIn, Plus } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { MatchList } from "@/components/match-list"
import { WorkspacePage, WorkspaceCard } from "@/components/workspace-page"
import { useLanguage } from "@/contexts/language-context"
import { uiCopy } from "@/lib/ui-copy"

export default function RefereePage() {
  const { language } = useLanguage()
  const copy = uiCopy(language)
  const [current, setCurrent] = useState<string | null>(null)
  useEffect(() => { try { const path = sessionStorage.getItem("ui-current-match"); if (path && /^\/match\/[^/]+$/.test(path)) setCurrent(path) } catch { /* optional shortcut */ } }, [])
  return <WorkspacePage title={copy.refereeDesk} description={copy.chooseMatch}>
    {current && <Link href={current} className="mb-5 flex min-h-14 items-center gap-3 rounded-xl bg-[#193e58] p-4 font-semibold text-white"><CircleDot size={22} />{copy.currentMatch}</Link>}
    <div className="workspace-card-grid"><WorkspaceCard href="/new-match" title={copy.newMatch} icon={<Plus />} /><WorkspaceCard href="/join-match" title={copy.join} icon={<LogIn />} /></div>
    <section className="workspace-section"><h2>{copy.recentMatches}</h2><MatchList limit={12} /></section>
  </WorkspacePage>
}
