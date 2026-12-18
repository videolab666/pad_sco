"use client"

import { useLayoutEffect, useRef, type CSSProperties } from "react"
import { fitFontSize } from "@/lib/fit-text"

/**
 * Text that fills its box: it wraps at spaces (never inside a word) and the
 * font shrinks until everything fits. Re-fits when the box or text changes.
 * The parent must give the box a definite width and height.
 */
export function FitText({
  text,
  maxRatio = 0.92,
  minRatio = 0.12,
  lineHeight = 0.95,
  style,
  capPx,
  onFit,
}: {
  text: string
  /** Largest font size as a share of the box height. */
  maxRatio?: number
  /** Smallest font size as a share of the box height. */
  minRatio?: number
  lineHeight?: number
  style?: CSSProperties
  /** Upper bound shared by a group of texts (e.g. all names on one board). */
  capPx?: number
  /** Reports the largest size this text could take on its own. */
  onFit?: (px: number) => void
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const box = boxRef.current
    const el = textRef.current
    if (!box || !el) return
    const fit = () => {
      const h = box.clientHeight
      const w = box.clientWidth
      if (!h || !w) return
      const size = fitFontSize(
        (px) => {
          el.style.fontSize = `${px}px`
          return el.scrollHeight <= h + 0.5 && el.scrollWidth <= w + 0.5
        },
        Math.max(6, h * minRatio),
        h * maxRatio,
      )
      onFit?.(size)
      el.style.fontSize = `${capPx ? Math.min(size, capPx) : size}px`
    }
    fit()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    void document.fonts?.ready.then(fit)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, maxRatio, minRatio, lineHeight, capPx])

  return (
    <div ref={boxRef} style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", overflow: "hidden", minWidth: 0 }}>
      <div
        ref={textRef}
        style={{ width: "100%", lineHeight, whiteSpace: "normal", overflowWrap: "normal", wordBreak: "normal", ...style }}
      >
        {text}
      </div>
    </div>
  )
}
