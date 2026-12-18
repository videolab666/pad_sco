"use client"
import { Trophy, Repeat, Crown } from "lucide-react"
import { WorkspacePage, WorkspaceCard } from "@/components/workspace-page"
import { useLanguage } from "@/contexts/language-context"
import { uiCopy } from "@/lib/ui-copy"

export default function TournamentsPage() {
  const { language } = useLanguage()
  const copy = uiCopy(language)
  return <WorkspacePage title={copy.tournaments} description={copy.tournamentDescription}><div className="workspace-card-grid">
    <WorkspaceCard href="/americano" title={copy.americano} description={copy.americanoDescription} icon={<Repeat />} />
    <WorkspaceCard href="/king-of-court" title={copy.king} description={copy.kingDescription} icon={<Crown />} />
    <WorkspaceCard href="/leagues" title={copy.leagues} description={copy.leaguesDescription} icon={<Trophy />} />
  </div></WorkspacePage>
}
