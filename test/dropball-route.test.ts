import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import showcase from "./fixtures/dropball/showcase.json"
import tokenFixture from "./fixtures/dropball/drim-token.json"
import guestFixture from "./fixtures/dropball/drim-guest.json"

const KEY = "ot_kde3xwsjczq6qtd8jfpm"

type Handler = (url: URL, headers: Record<string, string>) => { status: number; body: unknown }

function stubFetch(handler: Handler) {
  const fn = vi.fn(async (input: string, init?: { headers?: Record<string, string> }) => {
    const { status, body } = handler(new URL(input), init?.headers ?? {})
    return { ok: status < 400, status, json: async () => body }
  })
  vi.stubGlobal("fetch", fn)
  return fn
}

// Token path: info → draw per division.
const tokenUpstream: Handler = (url, headers) => {
  if (headers["x-api-key"] !== "dbp_live_TEST_secret") return { status: 401, body: {} }
  if (url.pathname.endsWith("/official_tournaments/info")) return { status: 200, body: tokenFixture.info }
  if (url.pathname.endsWith("/official_tournaments/draw")) {
    const div = url.searchParams.get("division")!
    return { status: 200, body: (tokenFixture.draws as Record<string, unknown>)[div] }
  }
  return { status: 404, body: {} }
}

const guestUpstream: Handler = (url) =>
  url.pathname.endsWith("/share/official/board")
    ? { status: 200, body: guestFixture }
    : { status: 401, body: {} }

async function call(query: string) {
  // Fresh module per call: the route keeps an in-memory cache.
  vi.resetModules()
  const { GET } = await import("../app/api/dropball/route")
  const req = { nextUrl: new URL(`http://localhost/api/dropball?${query}`) }
  const res = await GET(req as never)
  const text = await res.text()
  return { status: res.status, body: JSON.parse(text), text }
}

beforeEach(() => {
  delete process.env.DROPBALL_TOKEN
})
afterEach(() => {
  vi.unstubAllGlobals()
  delete process.env.DROPBALL_TOKEN
})

describe("/api/dropball", () => {
  it("lists current and past tournaments", async () => {
    stubFetch((url) => ({
      status: 200,
      body: url.pathname.endsWith("showcase_past") ? [{ key: "ot_past0001", name: "Past" }] : showcase,
    }))
    const { status, body } = await call("op=tournaments")
    expect(status).toBe(200)
    expect(body.map((t: { FeedMatches: string }) => t.FeedMatches)).toEqual([
      ...showcase.map((t) => `dropball:${t.key}`),
      "dropball:ot_past0001",
    ])
  })

  it("uses the server token for full names and never returns it", async () => {
    process.env.DROPBALL_TOKEN = "dbp_live_TEST_secret"
    const fetchMock = stubFetch(tokenUpstream)
    const { status, body, text } = await call(`op=players&key=${KEY}`)
    expect(status).toBe(200)
    expect(body["Мікст"][0]).toEqual({ name: "Євген Сукіясов", dyId: "db:6aETMEd.11MVIRAr7Ji0t" })
    expect(text).not.toContain("dbp_live_")
    expect(fetchMock.mock.calls.every(([u]) => new URL(u).hostname === "gateway.dropball.app")).toBe(true)
  })

  it("falls back to the public board when the token is rejected", async () => {
    process.env.DROPBALL_TOKEN = "dbp_live_REVOKED"
    stubFetch((url, headers) =>
      headers["x-api-key"] ? { status: 401, body: {} } : guestUpstream(url, headers))
    const { status, body } = await call(`op=matches&key=${KEY}`)
    expect(status).toBe(200)
    expect(body["Мікст"]).toHaveLength(20)
    expect(body["Мікст"][0].A.name).toContain(".")
  })

  it("works without a token configured", async () => {
    stubFetch(guestUpstream)
    const { status, body } = await call(`op=players&key=${KEY}`)
    expect(status).toBe(200)
    expect(body["Мікст"][0]).toEqual({ name: "Євген С." })
  })

  it("rejects a malformed tournament key without calling upstream", async () => {
    const fetchMock = stubFetch(guestUpstream)
    const { status } = await call("op=matches&key=https://evil.example/x")
    expect(status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("reports 502 when DropBall is unavailable", async () => {
    stubFetch(() => ({ status: 500, body: {} }))
    const { status } = await call(`op=matches&key=${KEY}`)
    expect(status).toBe(502)
  })
})
