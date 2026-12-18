"use client"
import { MonitorPlay } from "lucide-react"
import { CourtsList } from "@/components/courts-list"
import { WorkspaceCard, WorkspacePage } from "@/components/workspace-page"
import { useLanguage } from "@/contexts/language-context"
import { uiCopy } from "@/lib/ui-copy"

export default function BroadcastPage() {
  const { language } = useLanguage()
  const copy = uiCopy(language)
  return (
    <WorkspacePage title={copy.broadcasts} description={copy.broadcastDescription}>
      <div className="mb-4">
        <WorkspaceCard href="/tv?courts=1,2,3,4" title={copy.tvWall} description={copy.tvWallDescription} icon={<MonitorPlay size={20} aria-hidden="true" />} />
      </div>
      <CourtsList technical />
    </WorkspacePage>
  )
}
