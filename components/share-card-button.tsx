"use client"

// Share Card Button (§45): opens the result image (share card) in a new tab.
// Sharing the match link itself is a separate button on the match page.

import { Image as ImageIcon, RectangleHorizontal, Square } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useLanguage } from "@/contexts/language-context"
import { uiCopy } from "@/lib/ui-copy"

export function ShareCardButton({ matchId, className = "" }: { matchId: string; className?: string }) {
  const { language } = useLanguage()
  const copy = uiCopy(language)

  const cardUrl = `/api/match/${encodeURIComponent(matchId)}/share-card`
  const squareUrl = `${cardUrl}?format=square`

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className={className}>
          <ImageIcon className="mr-2 h-4 w-4" />
          {copy.shareCard}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => window.open(cardUrl, "_blank")}>
          <RectangleHorizontal className="h-4 w-4 mr-2" />
          {copy.shareCardWide}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => window.open(squareUrl, "_blank")}>
          <Square className="h-4 w-4 mr-2" />
          {copy.shareCardSquare}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
