import { describe, it, expect } from "vitest"
import { fitFontSize } from "../lib/fit-text"

describe("fitFontSize", () => {
  it("returns max when the text fits at full size", () => {
    expect(fitFontSize(() => true, 10, 100)).toBe(100)
  })

  it("finds the largest fitting size", () => {
    const size = fitFontSize((s) => s <= 37, 10, 100)
    expect(size).toBeLessThanOrEqual(37)
    expect(size).toBeGreaterThan(36.9 - 0.1)
  })

  it("falls back to min when nothing fits", () => {
    expect(fitFontSize(() => false, 12, 100)).toBe(12)
  })

  it("handles an empty range", () => {
    expect(fitFontSize(() => true, 20, 10)).toBe(20)
  })
})
