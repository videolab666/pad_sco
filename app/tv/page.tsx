"use client"

// Multi-court TV wall: /tv?courts=1,2,3,4 — a grid of court scoreboards for a
// TV. Each tile embeds the regular court scoreboard in tile mode (display
// only), so tiles keep their own realtime updates, next-match switching and
// court ads, and scale to the tile because the scoreboard uses viewport units.

import { Suspense, useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Maximize2, Minimize2 } from "lucide-react"
import { useLanguage } from "@/contexts/language-context"
import { uiCopy } from "@/lib/ui-copy"
import { parseTvCourts, tvGridSize, tvTileUrl } from "@/lib/tv-grid"

const CONTROLS_HIDE_MS = 3000

function TvWall() {
  const searchParams = useSearchParams()
  const { language } = useLanguage()
  const copy = uiCopy(language)
  const courts = parseTvCourts(searchParams.get("courts"))
  const { cols, rows } = tvGridSize(courts.length)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [controlsVisible, setControlsVisible] = useState(true)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Show the fullscreen button on pointer activity, hide it (and the cursor)
  // when idle so nothing covers the scoreboards on the TV.
  const revealControls = () => {
    setControlsVisible(true)
    if (hideTimer.current) clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setControlsVisible(false), CONTROLS_HIDE_MS)
  }

  useEffect(() => {
    revealControls()
    const onChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener("fullscreenchange", onChange)
    return () => {
      document.removeEventListener("fullscreenchange", onChange)
      if (hideTimer.current) clearTimeout(hideTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else void document.documentElement.requestFullscreen().catch(() => {})
  }

  return (
    <div
      className="tv-wall"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`, cursor: controlsVisible ? "default" : "none" }}
      onMouseMove={revealControls}
      onTouchStart={revealControls}
    >
      <style jsx global>{`
        html, body { margin: 0; padding: 0; height: 100%; overflow: hidden; background: #000; }
        .tv-wall { position: fixed; inset: 0; display: grid; gap: 4px; background: #000; }
        .tv-tile { width: 100%; height: 100%; border: 0; display: block; background: #000; }
        .tv-fullscreen { position: fixed; top: 12px; right: 12px; z-index: 10; display: flex; align-items: center; gap: 8px;
          padding: 10px 14px; border-radius: 10px; border: 0; background: rgba(255,255,255,.18); color: #fff; font: 600 15px Arial, sans-serif;
          cursor: pointer; transition: opacity .3s; }
        .tv-fullscreen:hover { background: rgba(255,255,255,.3); }
      `}</style>
      {courts.map((court) => (
        <iframe
          key={court}
          className="tv-tile"
          src={tvTileUrl(court, new URLSearchParams(searchParams.toString()))}
          title={`${copy.courts} ${court}`}
          allow="autoplay; fullscreen"
        />
      ))}
      <button
        type="button"
        className="tv-fullscreen"
        onClick={toggleFullscreen}
        style={{ opacity: controlsVisible ? 1 : 0, pointerEvents: controlsVisible ? "auto" : "none" }}
      >
        {isFullscreen ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
        {isFullscreen ? copy.tvExitFullscreen : copy.tvFullscreen}
      </button>
    </div>
  )
}

export default function TvPage() {
  return (
    <Suspense fallback={<div style={{ position: "fixed", inset: 0, background: "#000" }} />}>
      <TvWall />
    </Suspense>
  )
}
