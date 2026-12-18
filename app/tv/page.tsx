"use client"

// Multi-court TV wall: /tv?courts=1,2,3,4 — a grid of court scoreboards for a
// TV. Each tile embeds the regular court scoreboard in tile mode (display
// only), so tiles keep their own realtime updates, next-match switching and
// court ads, and scale to the tile because the scoreboard uses viewport units.
// Courts come from ?courts, else the choice saved on this device, else 1–4.

import { Suspense, useEffect, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Maximize2, Minimize2, Settings } from "lucide-react"
import { useLanguage } from "@/contexts/language-context"
import { uiCopy } from "@/lib/ui-copy"
import {
  MAX_COURT, MAX_TV_COURTS, TV_COURTS_STORAGE_KEY,
  formatTvCourts, parseTvCourts, toggleTvCourt, tvGridSize, tvTileUrl,
} from "@/lib/tv-grid"

const CONTROLS_HIDE_MS = 3000

function readSavedCourts(): string | null {
  try {
    return localStorage.getItem(TV_COURTS_STORAGE_KEY)
  } catch {
    return null
  }
}

function TvWall() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { language, t } = useLanguage()
  const copy = uiCopy(language)
  const urlCourts = searchParams.get("courts")
  const [savedCourts, setSavedCourts] = useState<string | null>(null)
  useEffect(() => setSavedCourts(readSavedCourts()), [])
  const courts = parseTvCourts(urlCourts ?? savedCourts)
  const { cols, rows } = tvGridSize(courts.length)

  const [isFullscreen, setIsFullscreen] = useState(false)
  const [controlsVisible, setControlsVisible] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [draft, setDraft] = useState<number[]>([])
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Show the buttons on pointer activity, hide them (and the cursor) when
  // idle so nothing covers the scoreboards on the TV. Settings keep them up.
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

  const openSettings = () => {
    setDraft(courts)
    setSettingsOpen(true)
  }

  const applySettings = () => {
    if (!draft.length) return
    const value = formatTvCourts(draft)
    try {
      localStorage.setItem(TV_COURTS_STORAGE_KEY, value)
    } catch { /* the URL still carries the choice */ }
    setSavedCourts(value)
    const params = new URLSearchParams(searchParams.toString())
    params.set("courts", value)
    router.replace(`/tv?${params.toString()}`)
    setSettingsOpen(false)
  }

  const showControls = controlsVisible || settingsOpen

  return (
    <div
      className="tv-wall"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`, cursor: showControls ? "default" : "none" }}
      onMouseMove={revealControls}
      onTouchStart={revealControls}
    >
      <style jsx global>{`
        html, body { margin: 0; padding: 0; height: 100%; overflow: hidden; background: #000; }
        .tv-wall { position: fixed; inset: 0; display: grid; gap: 4px; background: #000; }
        .tv-tile { width: 100%; height: 100%; border: 0; display: block; background: #000; }
        .tv-controls { position: fixed; top: 12px; right: 12px; z-index: 10; display: flex; gap: 8px; transition: opacity .3s; }
        .tv-button { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 10px; border: 0;
          background: rgba(255,255,255,.18); color: #fff; font: 600 15px Arial, sans-serif; cursor: pointer; }
        .tv-button:hover { background: rgba(255,255,255,.3); }
        .tv-settings { position: fixed; top: 64px; right: 12px; z-index: 11; width: min(360px, calc(100vw - 24px));
          padding: 16px; border-radius: 14px; background: #111c; backdrop-filter: blur(8px); color: #fff; font: 15px Arial, sans-serif;
          box-shadow: 0 10px 40px #0008; }
        .tv-settings h2 { font-size: 16px; font-weight: 700; margin: 0 0 4px; }
        .tv-settings p { font-size: 12px; opacity: .75; margin: 0 0 12px; }
        .tv-courts { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 14px; }
        .tv-court { min-height: 44px; border-radius: 8px; border: 1px solid #fff4; background: transparent; color: #fff; font-weight: 700; font-size: 16px; cursor: pointer; }
        .tv-court[aria-pressed="true"] { background: #a4fb23; border-color: #a4fb23; color: #000; }
        .tv-court:disabled { opacity: .35; cursor: default; }
        .tv-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .tv-actions button { min-height: 44px; border-radius: 8px; border: 0; font-weight: 700; cursor: pointer; }
        .tv-apply { background: #a4fb23; color: #000; }
        .tv-apply:disabled { opacity: .4; cursor: default; }
        .tv-cancel { background: #fff2; color: #fff; }
      `}</style>
      {courts.map((court) => (
        <iframe
          key={court}
          className="tv-tile"
          src={tvTileUrl(court, new URLSearchParams(searchParams.toString()))}
          title={`${t("scoreboard.court")} ${court}`}
          allow="autoplay; fullscreen"
        />
      ))}
      <div className="tv-controls" style={{ opacity: showControls ? 1 : 0, pointerEvents: showControls ? "auto" : "none" }}>
        <button type="button" className="tv-button" onClick={settingsOpen ? () => setSettingsOpen(false) : openSettings} aria-expanded={settingsOpen}>
          <Settings size={18} aria-hidden="true" />
          {copy.tvSettings}
        </button>
        <button type="button" className="tv-button" onClick={toggleFullscreen}>
          {isFullscreen ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
          {isFullscreen ? copy.tvExitFullscreen : copy.tvFullscreen}
        </button>
      </div>
      {settingsOpen && (
        <div className="tv-settings" role="dialog" aria-label={copy.tvSettings}>
          <h2>{copy.tvCourtsLabel}</h2>
          <p>{copy.tvCourtsHint}</p>
          <div className="tv-courts">
            {Array.from({ length: MAX_COURT }, (_, i) => i + 1).map((court) => {
              const selected = draft.includes(court)
              return (
                <button
                  key={court}
                  type="button"
                  className="tv-court"
                  aria-pressed={selected}
                  aria-label={`${t("scoreboard.court")} ${court}`}
                  disabled={!selected && draft.length >= MAX_TV_COURTS}
                  onClick={() => setDraft((d) => toggleTvCourt(d, court))}
                >
                  {court}
                </button>
              )
            })}
          </div>
          <div className="tv-actions">
            <button type="button" className="tv-cancel" onClick={() => setSettingsOpen(false)}>{copy.tvCancel}</button>
            <button type="button" className="tv-apply" onClick={applySettings} disabled={!draft.length}>{copy.tvApply}</button>
          </div>
        </div>
      )}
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
