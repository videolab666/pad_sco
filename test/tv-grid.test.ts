import { describe, it, expect } from "vitest"
import { formatTvCourts, parseTvCourts, toggleTvCourt, tvGridSize, tvTileUrl } from "../lib/tv-grid"

describe("parseTvCourts", () => {
  it("defaults to courts 1-4", () => {
    expect(parseTvCourts(null)).toEqual([1, 2, 3, 4])
    expect(parseTvCourts("")).toEqual([1, 2, 3, 4])
    expect(parseTvCourts("abc,0,99")).toEqual([1, 2, 3, 4])
  })

  it("keeps order, drops invalid and duplicate courts", () => {
    expect(parseTvCourts("5, 2,2,x,11,7")).toEqual([5, 2, 7])
  })

  it("caps the wall at 9 courts", () => {
    expect(parseTvCourts("1,2,3,4,5,6,7,8,9,10")).toHaveLength(9)
  })
})

describe("tvGridSize", () => {
  it("picks a near-square grid", () => {
    expect(tvGridSize(1)).toEqual({ cols: 1, rows: 1 })
    expect(tvGridSize(2)).toEqual({ cols: 2, rows: 1 })
    expect(tvGridSize(4)).toEqual({ cols: 2, rows: 2 })
    expect(tvGridSize(6)).toEqual({ cols: 3, rows: 2 })
    expect(tvGridSize(9)).toEqual({ cols: 3, rows: 3 })
  })
})

describe("tvTileUrl", () => {
  it("passes display settings through and marks the tile", () => {
    const url = tvTileUrl(3, new URLSearchParams("courts=1,3&autoFullscreen=true&theme=dark&language=uk"))
    expect(url.startsWith("/fullscreen-scoreboard/3?")).toBe(true)
    const params = new URLSearchParams(url.split("?")[1])
    expect(params.get("tile")).toBe("1")
    expect(params.get("theme")).toBe("dark")
    expect(params.get("language")).toBe("uk")
    expect(params.has("courts")).toBe(false)
    expect(params.has("autoFullscreen")).toBe(false)
  })
})

describe("court selection", () => {
  it("formats sorted", () => {
    expect(formatTvCourts([3, 1, 2])).toBe("1,2,3")
  })

  it("toggles courts and caps at 9", () => {
    expect(toggleTvCourt([1, 2], 2)).toEqual([1])
    expect(toggleTvCourt([1, 3], 2)).toEqual([1, 2, 3])
    expect(toggleTvCourt([1, 2, 3, 4, 5, 6, 7, 8, 9], 10)).toHaveLength(9)
  })
})
