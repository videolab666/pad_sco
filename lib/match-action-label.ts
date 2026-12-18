import type { Match, MatchEventType } from "@/lib/types"
import type { Language } from "@/lib/translations"
import { translations } from "@/lib/translations"

const labels: Record<Language, Record<MatchEventType, string>> = {
  ru: {
    point: "Очко", undo: "Действие отменено", "manual-score-edit": "Счёт скорректирован",
    "roster-edit": "Состав команды изменён", "side-change": "Стороны изменены", timer: "Таймер изменён",
    timeout: "Тайм-аут", "new-balls": "Мячи заменены", toss: "Жеребьёвка проведена",
    "rally-stat": "Розыгрыш отмечен", conduct: "Замечание игроку", appeal: "Решение по апелляции",
    "power-play": "Power Play", "broken-equipment": "Повреждение инвентаря",
    "end-match-manual": "Матч завершён", "match-end": "Матч завершён", "result-poster": "Отправка результата",
  },
  en: {
    point: "Point", undo: "Action undone", "manual-score-edit": "Score adjusted",
    "roster-edit": "Team updated", "side-change": "Sides changed", timer: "Timer updated",
    timeout: "Time-out", "new-balls": "Balls changed", toss: "Toss completed",
    "rally-stat": "Rally recorded", conduct: "Player warning", appeal: "Appeal decision",
    "power-play": "Power Play", "broken-equipment": "Broken equipment",
    "end-match-manual": "Match completed", "match-end": "Match completed", "result-poster": "Result delivery",
  },
  uk: {
    point: "Очко", undo: "Дію скасовано", "manual-score-edit": "Рахунок скориговано",
    "roster-edit": "Склад команди змінено", "side-change": "Сторони змінено", timer: "Таймер змінено",
    timeout: "Тайм-аут", "new-balls": "М’ячі замінено", toss: "Жеребкування проведено",
    "rally-stat": "Розіграш позначено", conduct: "Зауваження гравцю", appeal: "Рішення щодо апеляції",
    "power-play": "Power Play", "broken-equipment": "Пошкодження інвентарю",
    "end-match-manual": "Матч завершено", "match-end": "Матч завершено", "result-poster": "Надсилання результату",
  },
}

/** Read the displayed journal, including optimistic commands and remote updates. */
export function getLastMatchAction(match: Pick<Match, "events" | "teamA" | "teamB">, language: Language): string | null {
  const event = match.events?.at(-1)
  if (!event) return null
  if (event.type === "undo" && event.payload?.undoneEventType === "point") {
    return { ru: "Последнее очко отменено", en: "Last point undone", uk: "Останнє очко скасовано" }[language]
  }
  const label = labels[language][event.type] ?? { ru: "Действие записано", en: "Action recorded", uk: "Дію записано" }[language]
  if (event.actor === "teamA" || event.actor === "teamB") {
    const name = match[event.actor]?.players?.map(player => player.name).filter(Boolean).join(" / ")
    return `${label} ${name || translations[language].match[event.actor]}`
  }
  return label
}
