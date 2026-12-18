"use client"
import { CourtsList } from "@/components/courts-list"
import { WorkspacePage } from "@/components/workspace-page"
import { useLanguage } from "@/contexts/language-context"
import { uiCopy } from "@/lib/ui-copy"

export default function BroadcastPage() {
  const { language } = useLanguage()
  const copy = uiCopy(language)
  return <WorkspacePage title={copy.broadcasts} description={copy.broadcastDescription}><CourtsList technical /></WorkspacePage>
}
