"use client"
import { WorkspacePage } from "@/components/workspace-page"
import { MatchHistoryList } from "@/components/match-history-list"
import { useLanguage } from "@/contexts/language-context"
import { uiCopy } from "@/lib/ui-copy"

export default function ResultsPage() {
  const { language } = useLanguage()
  return <WorkspacePage title={uiCopy(language).results}><MatchHistoryList showControls={false} showViewerLink /></WorkspacePage>
}
