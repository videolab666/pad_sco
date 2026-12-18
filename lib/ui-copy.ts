import type { Language } from "@/lib/translations"

const ru = {
  referee: "Судья", admin: "Администратор", player: "Игрок / зритель", workspace: "Рабочее место",
  courts: "Корты", matches: "Матчи", players: "Игроки", tournaments: "Турниры", settings: "Настройки",
  tools: "Инструменты", more: "Ещё", currentMatch: "Текущий матч", score: "Счёт", history: "История действий",
  actions: "Действия", join: "Присоединиться", watch: "Смотреть", results: "Результаты", records: "Мои записи",
  navigation: "Навигация", skip: "К содержимому", refereeDesk: "Пульт судьи", chooseMatch: "Откройте матч, чтобы вести счёт, менять подачу и просматривать историю действий.",
  newMatch: "Новый матч", recentMatches: "Последние матчи", point: "Очко", addPoint: "+ Очко", serving: "Подаёт",
  games: "Геймы", completed: "Матч завершён", live: "Матч идёт", ready: "Начните с первого очка", undoPoint: "Отменить последнее очко",
  noActions: "В истории пока нет действий", left: "Слева", right: "Справа",
  correction: "Корректировка счёта", decrease: "Убрать очко", courtView: "Расстановка на корте", rules: "Правила и настройки матча",
  sharing: "Поделиться и результат", administrative: "Инструменты администратора", backToMatch: "Вернуться к матчу",
  adminDescription: "Управление клубом, турнирами и трансляциями — в одном месте.",
  broadcasts: "Трансляции и vMix", broadcastDescription: "Табло, настройки vMix и JSON для каждого корта.",
  export: "Экспорт и импорт матча", exportDescription: "Откройте инструменты нужного матча по его коду или ссылке.",
  matchCode: "Код или ссылка на матч", openTools: "Открыть инструменты", invalidCode: "Введите код матча или ссылку на страницу матча этого приложения.",
  integrations: "Интеграции", diagnostics: "Диагностика", clubSettings: "Корты, видео, реклама и оформление клуба.",
  tournamentDescription: "Выберите формат турнира или откройте лиги.", leagues: "Лиги", americano: "Американо", king: "Король корта",
  americanoDescription: "Ротация партнёров и турнирные раунды.", kingDescription: "Матчи с переходами между кортами.", leaguesDescription: "Участники, группы и результаты лиг.",
  open: "Открыть", lastAction: "Последнее действие", serverSide: "Сторона подачи", allMatches: "Выбрать матч",
  shareViewerLink: "Ссылка для зрителей", shareRefereeLink: "Ссылка для судьи (ведение счёта)", shareCard: "Картинка с результатом",
  shareCardWide: "Широкая (1200×630)", shareCardSquare: "Квадрат (1080×1080, Instagram)",
}

type Copy = typeof ru
const en: Copy = {
  referee: "Referee", admin: "Administrator", player: "Player / viewer", workspace: "Workspace",
  courts: "Courts", matches: "Matches", players: "Players", tournaments: "Tournaments", settings: "Settings",
  tools: "Tools", more: "More", currentMatch: "Current match", score: "Score", history: "Action history",
  actions: "Actions", join: "Join", watch: "Watch", results: "Results", records: "My recordings",
  navigation: "Navigation", skip: "Skip to content", refereeDesk: "Referee desk", chooseMatch: "Open a match to keep score, change the server and review actions.",
  newMatch: "New match", recentMatches: "Recent matches", point: "Point", addPoint: "+ Point", serving: "Serving",
  games: "Games", completed: "Match completed", live: "Match in progress", ready: "Start with the first point", undoPoint: "Undo last point",
  noActions: "No actions recorded yet", left: "Left", right: "Right",
  correction: "Score correction", decrease: "Remove point", courtView: "Court positions", rules: "Match rules and settings",
  sharing: "Share and result", administrative: "Administrator tools", backToMatch: "Back to match",
  adminDescription: "Manage the club, tournaments and broadcasts in one place.",
  broadcasts: "Broadcasts and vMix", broadcastDescription: "Scoreboards, vMix settings and JSON for each court.",
  export: "Match export and import", exportDescription: "Open match tools using its code or link.",
  matchCode: "Match code or link", openTools: "Open tools", invalidCode: "Enter a match code or a link to a match in this application.",
  integrations: "Integrations", diagnostics: "Diagnostics", clubSettings: "Courts, video, advertising and club branding.",
  tournamentDescription: "Choose a tournament format or open leagues.", leagues: "Leagues", americano: "Americano", king: "King of the court",
  americanoDescription: "Partner rotation and tournament rounds.", kingDescription: "Matches with movement between courts.", leaguesDescription: "League players, groups and results.",
  open: "Open", lastAction: "Last action", serverSide: "Service side", allMatches: "Choose match",
  shareViewerLink: "Link for viewers", shareRefereeLink: "Link for referee (scoring)", shareCard: "Result image",
  shareCardWide: "Wide (1200×630)", shareCardSquare: "Square (1080×1080, Instagram)",
}
const uk: Copy = {
  referee: "Суддя", admin: "Адміністратор", player: "Гравець / глядач", workspace: "Робоче місце",
  courts: "Корти", matches: "Матчі", players: "Гравці", tournaments: "Турніри", settings: "Налаштування",
  tools: "Інструменти", more: "Ще", currentMatch: "Поточний матч", score: "Рахунок", history: "Історія дій",
  actions: "Дії", join: "Приєднатися", watch: "Дивитися", results: "Результати", records: "Мої записи",
  navigation: "Навігація", skip: "До вмісту", refereeDesk: "Пульт судді", chooseMatch: "Відкрийте матч, щоб вести рахунок, змінювати подачу та переглядати історію дій.",
  newMatch: "Новий матч", recentMatches: "Останні матчі", point: "Очко", addPoint: "+ Очко", serving: "Подає",
  games: "Гейми", completed: "Матч завершено", live: "Матч триває", ready: "Почніть із першого очка", undoPoint: "Скасувати останнє очко",
  noActions: "В історії поки немає дій", left: "Ліворуч", right: "Праворуч",
  correction: "Коригування рахунку", decrease: "Прибрати очко", courtView: "Розстановка на корті", rules: "Правила та налаштування матчу",
  sharing: "Поділитися та результат", administrative: "Інструменти адміністратора", backToMatch: "Повернутися до матчу",
  adminDescription: "Керування клубом, турнірами та трансляціями в одному місці.",
  broadcasts: "Трансляції та vMix", broadcastDescription: "Табло, налаштування vMix та JSON для кожного корту.",
  export: "Експорт та імпорт матчу", exportDescription: "Відкрийте інструменти потрібного матчу за його кодом або посиланням.",
  matchCode: "Код або посилання на матч", openTools: "Відкрити інструменти", invalidCode: "Введіть код матчу або посилання на сторінку матчу цього застосунку.",
  integrations: "Інтеграції", diagnostics: "Діагностика", clubSettings: "Корти, відео, реклама та оформлення клубу.",
  tournamentDescription: "Оберіть формат турніру або відкрийте ліги.", leagues: "Ліги", americano: "Американо", king: "Король корту",
  americanoDescription: "Ротація партнерів і турнірні раунди.", kingDescription: "Матчі з переходами між кортами.", leaguesDescription: "Учасники, групи та результати ліг.",
  open: "Відкрити", lastAction: "Остання дія", serverSide: "Сторона подачі", allMatches: "Обрати матч",
  shareViewerLink: "Посилання для глядачів", shareRefereeLink: "Посилання для судді (ведення рахунку)", shareCard: "Картинка з результатом",
  shareCardWide: "Широка (1200×630)", shareCardSquare: "Квадрат (1080×1080, Instagram)",
}

export function uiCopy(language: Language): Copy {
  return ({ ru, en, uk })[language] ?? ru
}
