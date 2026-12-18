import { test, expect } from "@playwright/test"

const fixture = {
  id: "ui-fixture-1", type: "padel", format: "doubles", createdAt: "2026-09-09T00:00:00.000Z",
  settings: { sets: 3, scoringSystem: "classic", gamesPerSet: 6, tiebreakEnabled: true, tiebreakAt: "6-6", tiebreakLength: 7, finalSetFinish: "standard-7" },
  teamA: { players: [{ name: "Иванов" }, { name: "Петров" }] },
  teamB: { players: [{ name: "Сидоренко" }, { name: "Коваленко" }] },
  score: { teamA: 0, teamB: 0, sets: [], currentSet: { teamA: 3, teamB: 2, games: [], currentGame: { teamA: 0, teamB: 0 }, isTiebreak: false } },
  currentServer: { team: "teamA", playerIndex: 0 }, courtSides: { teamA: "left", teamB: "right" },
  courtNumber: 1, shouldChangeSides: false, isCompleted: false, revision: 0, history: [],
}

test.beforeEach(async ({ page }) => {
  // Isolated UI fixture: browser requests never read or mutate real club data.
  await page.route("**/*", async route => {
    const url = new URL(route.request().url())
    if (url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
      return route.fulfill({ status: 503, contentType: "application/json", body: '{"message":"isolated UI test"}' })
    }
    if (url.pathname.startsWith("/api/")) {
      const body = url.pathname === "/api/settings/login" ? { authenticated: true }
        : url.pathname === "/api/v1/dashboard" ? { courts: [], summary: {} } : {}
      return route.fulfill({ status: route.request().method() === "GET" ? 200 : 503, contentType: "application/json", body: JSON.stringify(body) })
    }
    return route.continue()
  })
  await page.routeWebSocket(/supabase/, socket => socket.close())
  await page.addInitScript(m => {
    localStorage.setItem("tennis_padel_matches", JSON.stringify([m]))
    localStorage.setItem("main_page_auth", "true")
    localStorage.setItem("main_page_auth_date", new Date().toISOString())
    localStorage.setItem("language", "ru")
  }, fixture)
})

for (const size of [{ width: 390, height: 844 }, { width: 320, height: 640 }, { width: 1440, height: 1000 }]) {
  test(`referee workspace ${size.width}: scoring, undo, layout and tools`, async ({ page }) => {
    await page.setViewportSize(size)
    const errors: string[] = []
    page.on("pageerror", error => errors.push(error.message))
    await page.goto(`/match/${fixture.id}`)
    const pointA = page.getByRole("button", { name: "Очко: Иванов / Петров", exact: true })
    await expect(pointA).toBeVisible()
    await expect(page.getByTestId("referee-score")).toHaveCount(1)
    const lastAction = page.getByRole("status", { name: "Последнее действие", exact: true })
    if (size.width < 1024) {
      await expect(page.locator(".workspace-bottom-nav")).toBeVisible()
      await expect(page.locator(".workspace-sidebar")).toBeHidden()
      const pointBox = await pointA.boundingBox()
      const navBox = await page.locator(".workspace-bottom-nav").boundingBox()
      expect(pointBox!.y + pointBox!.height).toBeLessThanOrEqual(navBox!.y)
      expect(await page.evaluate(() => scrollY)).toBe(0)
      for (const control of [page.locator(".referee-undo"), lastAction]) {
        const box = await control.boundingBox()
        expect(box!.y + box!.height).toBeLessThanOrEqual(navBox!.y)
      }
    } else {
      await expect(page.locator(".workspace-sidebar")).toBeVisible()
      await expect(page.locator(".workspace-bottom-nav")).toBeHidden()
      const scoreBox = await page.getByTestId("referee-score").boundingBox()
      for (const panel of [page.locator("#actions"), page.locator("#history")]) {
        const box = await panel.boundingBox()
        expect(box!.x).toBeGreaterThan(scoreBox!.x + scoreBox!.width)
        expect(box!.y).toBeLessThan(size.height)
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    await pointA.click()
    await expect(pointA.locator(".referee-point-value")).toHaveText("15")
    await expect(lastAction).toContainText("Очко Иванов / Петров")
    await page.locator(".referee-undo").click()
    await expect(pointA.locator(".referee-point-value")).toHaveText("0")
    await expect(lastAction).toContainText("Последнее очко отменено")
    if (size.width < 1024) {
      await page.evaluate(() => scrollTo(0, 0))
      const lastBox = await lastAction.boundingBox()
      const navBox = await page.locator(".workspace-bottom-nav").boundingBox()
      expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual(navBox!.y)
    }
    await expect(page.getByText("JSON матча", { exact: true })).toHaveCount(0)
    await page.screenshot({ path: `logs/ui-referee-${size.width}.png`, fullPage: true, style: "nextjs-portal { visibility: hidden; }" })
    const actions = page.locator("#actions")
    const moreActions = actions.locator("summary").filter({ hasText: /^Действия$/ })
    await moreActions.click()
    await expect(actions.getByRole("button", { name: "Жребий", exact: true })).toBeVisible()
    await expect(actions.getByRole("button", { name: "Правка", exact: true })).toBeVisible()
    await expect(actions.locator("summary").filter({ hasText: /^Правила и настройки матча$/ })).toBeVisible()
    const finish = actions.getByRole("button", { name: "Завершить матч", exact: true })
    await expect(finish).toBeVisible()
    expect(await finish.evaluate(el => el.closest("details") === null)).toBe(true)
    expect(errors).toEqual([])
  })
}

test("admin tools, settings deep link, recent matches and frameless broadcast", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")
  await expect(page.getByText("Последние матчи", { exact: true })).toBeVisible()
  await expect(page.getByText("JSON данные", { exact: true })).toHaveCount(0)
  await page.goto("/admin")
  await expect(page.getByRole("heading", { name: "Инструменты администратора" })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  await page.getByLabel("Код или ссылка на матч").fill(fixture.id)
  await page.getByRole("button", { name: "Открыть инструменты" }).click()
  await expect(page).toHaveURL(new RegExp(`/admin/match/${fixture.id}$`))
  await expect(page.getByRole("heading", { name: "Экспорт и импорт матча", exact: true })).toBeVisible()
  await expect(page.getByTestId("referee-score")).toHaveCount(0)
  await page.goto("/settings#integrations")
  await expect(page.getByRole("tab", { name: "Интеграции", exact: true })).toHaveAttribute("aria-selected", "true")
  await page.goto(`/vmix/${fixture.id}`)
  await expect(page.getByText("Иванов", { exact: true }).first()).toBeVisible()
  await expect(page.locator(".workspace-sidebar")).toHaveCount(0)
  await expect(page.locator(".workspace-bottom-nav")).toHaveCount(0)
})

test("viewer joins in read-only mode and keeps the player navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/watch")
  await page.getByLabel("Код матча", { exact: true }).fill(fixture.id)
  await page.getByRole("button", { name: "Смотреть", exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/match/${fixture.id}/view$`))
  await expect(page.getByTestId("referee-score")).toHaveCount(0)
  await expect(page.locator("#workspace-mobile")).toHaveValue("player")
  await page.locator(".workspace-bottom-nav").getByRole("link", { name: "Смотреть", exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.locator("#workspace-mobile")).toHaveValue("player")
  await page.locator(".workspace-bottom-nav").getByRole("link", { name: "Результаты", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Результаты", exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Удалить", exact: true })).toHaveCount(0)
})
