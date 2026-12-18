import { describe, it, expect } from "vitest"
import { localStopReason } from "../lib/media-core"

const ON = { stopOnAnyScore: true, stopOnNewMatch: true }

describe("localStopReason", () => {
  it("ignores the first fingerprint and unchanged ones", () => {
    expect(localStopReason("init", "m1|N|0|0|0|null", ON)).toBeNull()
    expect(localStopReason("m1|N|0|1|0|null", "m1|N|0|1|0|null", ON)).toBeNull()
  })

  it("stops on a score change", () => {
    expect(localStopReason("m1|N|0|1|0|null", "m1|N|0|2|0|null", ON)).toBe("score")
  })

  it("stops when a new live match appears", () => {
    expect(localStopReason("none", "m2|N|0|0|0|null", ON)).toBe("new-match")
  })

  it("keeps ads when the board shows the court's last (finished) result", () => {
    expect(localStopReason("none", "m1|Y|2|6|4|null", ON)).toBeNull()
  })

  it("respects disabled triggers", () => {
    const off = { stopOnAnyScore: false, stopOnNewMatch: false }
    expect(localStopReason("m1|N|0|1|0|null", "m1|N|0|2|0|null", off)).toBeNull()
    expect(localStopReason("none", "m2|N|0|0|0|null", off)).toBeNull()
  })
})
