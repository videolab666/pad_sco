"use client"

import { useState, useEffect, useRef, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, Loader2, Plus, CircleDot, Download } from "lucide-react"
import { v4 as uuidv4 } from "uuid"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { PlayerSelector } from "@/components/player-selector"
import { createMatch } from "@/lib/match-storage"
import { getPlayers, addPlayer } from "@/lib/player-storage"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { SupabaseStatus } from "@/components/supabase-status"
import { OfflineNotice } from "@/components/offline-notice"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { logEvent } from "@/lib/error-logger"
import { useLanguage } from "@/contexts/language-context"
import { ImportFromFeedDialog } from "@/components/feed-import/import-from-feed-dialog"
import { getFast4Defaults } from "@/lib/match-format-rules"
import { uiCopy } from "@/lib/ui-copy"
import { FINAL_SET_FINISH_LABEL_KEYS, getDefaultFinalSetFinishForSelection, getDefaultFinalSetTiebreakForSelection, getFinalSetFinishOptions, normalizeFinalSetFinish } from "@/lib/match-format-rules"
import { getDefaultGoldenPointForScoringSystem } from "@/lib/match-format-rules"
import type { PickedMatch } from "@/components/feed-import/step-select-match"
import type { ImportedPlayer } from "@/lib/dy/dy-import"

// Добавим импорт функций для работы с кортами
import { getOccupiedCourts, isCourtAvailable } from "@/lib/court-utils"
import { fetchActiveCourts, type PublicCourt } from "@/lib/public-courts"

// Custom animations for the button
const customStyles = `
  @keyframes gradient-x {
    0% {
      background-position: 0% 50%;
    }
    50% {
      background-position: 100% 50%;
    }
    100% {
      background-position: 0% 50%;
    }
  }
  
  .animate-gradient-x {
    background-size: 200% 200%;
    animation: gradient-x 3s ease infinite;
  }
  
  .orange-button-container {
    position: relative;
    width: 100%;
    overflow: visible;
  }
  
  .orange-button {
    position: relative;
    display: block;
    width: 100%;
    background: linear-gradient(90deg, #ff9d4d, #ff6b00, #ff9d4d);
    background-size: 200% auto;
    animation: gradient-x 3s ease infinite;
    border-radius: 0.5rem;
    padding: 3px;
    transition: transform 0.3s ease;
  }
  
  .orange-button:hover {
    transform: scale(1.03);
  }
  
  .orange-button-inner {
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(90deg, #ff7e1a, #e65c00, #ff7e1a);
    background-size: 200% auto;
    animation: gradient-x 3s ease infinite;
    border-radius: 0.375rem;
    width: 100%;
    padding: 0.75rem 1rem;
    position: relative;
    z-index: 1;
    transition: all 0.3s ease;
    color: white;
    font-weight: 500;
  }
  
  .orange-button:hover .orange-button-inner {
    background: linear-gradient(90deg, #ff8c33, #ff6600, #ff8c33);
    background-size: 200% auto;
  }
  
  .orange-button-glow {
    position: absolute;
    inset: -4px;
    background: linear-gradient(90deg, rgba(255, 157, 77, 0.5), rgba(255, 107, 0, 0.5), rgba(255, 157, 77, 0.5));
    background-size: 200% auto;
    animation: gradient-x 3s ease infinite;
    border-radius: 0.625rem;
    z-index: 0;
    filter: blur(8px);
    opacity: 0;
    transition: opacity 0.3s ease;
  }
  
  .orange-button:hover .orange-button-glow {
    opacity: 1;
  }
  
  .arrow-icon {
    margin-left: 0.5rem;
    transition: transform 0.3s ease;
  }
  
  .orange-button:hover .arrow-icon {
    transform: translateX(4px);
  }
`

function NewMatchPageContent() {
  const { t, language } = useLanguage()
  const copy = uiCopy(language)
  const router = useRouter()
  const searchParams = useSearchParams()
  const defaultType = "padel"
  const courtParam = searchParams.get("court")

  const [matchType, setMatchType] = useState("padel")
  const [matchFormat, setMatchFormat] = useState("doubles") // Изменено на "doubles" по умолчанию
  const [sets, setSets] = useState("3")
  const [scoringSystem, setScoringSystem] = useState("classic")
  const [gamesPerSet, setGamesPerSet] = useState("6")
  const [gamesPerSetOverrides, setGamesPerSetOverrides] = useState<Record<number, string>>({})
  const [showPerSetGames, setShowPerSetGames] = useState(false)
  const [tiebreakEnabled, setTiebreakEnabled] = useState(true)
  const [tiebreakFormat, setTiebreakFormat] = useState("two-clear")
  const [tiebreakLength, setTiebreakLength] = useState("7")
  const [tiebreakAt, setTiebreakAt] = useState("6-6")
  const [serveAfterTiebreak, setServeAfterTiebreak] = useState<"receiver-first" | "continue">("receiver-first")
  // Official Fast4 tiebreak (3-3, to 5, deciding point at 4-4).
  const applyFast4Defaults = () => {
    const f = getFast4Defaults()
    setGamesPerSet(f.gamesPerSet)
    setTiebreakAt(f.tiebreakAt)
    setTiebreakLength(f.tiebreakLength)
    setTiebreakFormat(f.tiebreakFormat)
  }
  const [finalSetTiebreak, setFinalSetTiebreak] = useState(false)
  const [finalSetFinish, setFinalSetFinish] = useState("standard-7")
  const [finalSetTiebreakLength, setFinalSetTiebreakLength] = useState("10")
  const [goldenPointFormat, setGoldenPointFormat] = useState("none")
  const [goldenGame, setGoldenGame] = useState(false)

  const [windbreak, setWindbreak] = useState(false)
  const [matchRound, setMatchRound] = useState<string | null>(null)
  const [players, setPlayers] = useState<any[]>([])
  const [newPlayerName, setNewPlayerName] = useState("")
  const [loading, setLoading] = useState(true)
  const [isAddingPlayer, setIsAddingPlayer] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [showAlert, setShowAlert] = useState(false)
  const [alertMessage, setAlertMessage] = useState("")
  const [alertType, setAlertType] = useState("success") // success, error, warning
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const playersRef = useRef<any[]>([]) // Reference to keep track of players without re-renders
  const creatingRef = useRef(false) // hard guard against double-submit on "create match"
  const addingPlayerRef = useRef(false) // hard guard against double-add of a player
  const preSuperGamesRef = useRef<string | null>(null) // games-per-set to restore when leaving ПРО сет
  const preGoldenTiebreakRef = useRef<boolean | null>(null) // tiebreak state to restore when golden game goes off

  // Игроки для команд
  const [teamAPlayer1, setTeamAPlayer1] = useState("")
  const [teamAPlayer2, setTeamAPlayer2] = useState("")
  const [teamBPlayer1, setTeamBPlayer1] = useState("")
  const [teamBPlayer2, setTeamBPlayer2] = useState("")

  // Стороны корта
  const [teamASide, setTeamASide] = useState("left")
  const [servingTeam, setServingTeam] = useState("teamA")

  // Импорт из публичного фида турниров
  const [feedOpen, setFeedOpen] = useState(false)

  // Добавим состояние для выбора корта и списка занятых кортов.
  // Шаг 2 (§246): выбор идёт по courtId из реестра (корт может быть назван
  // любым именем); courtNumber — производное от legacy-корта для совместимости.
  const [courtNumber, setCourtNumber] = useState<number | null>(courtParam ? Number(courtParam) : null)
  const [courtId, setCourtId] = useState<string | null>(null)
  const [courtsList, setCourtsList] = useState<PublicCourt[]>([])
  const [occupiedCourts, setOccupiedCourts] = useState<number[]>([])
  const [loadingCourts, setLoadingCourts] = useState(true)
  const [isCourtOccupied, setIsCourtOccupied] = useState(false);

  // Force re-render counter
  const [, setForceUpdate] = useState(0)

  // Функция для проверки, занят ли корт (для выбора корта)
  const isCourtOccupiedFn = (courtNum: number) => occupiedCourts.includes(courtNum);

  // Проверка статуса корта по query-параметру
  const checkCourtStatus = async () => {
    setLoadingCourts(true);
    try {
      // Реестр кортов (может содержать именованные корты без номера) и
      // занятость по legacy-номерам — параллельно.
      const [courts, occupied] = await Promise.all([
        fetchActiveCourts().catch(() => [] as PublicCourt[]),
        getOccupiedCourts(),
      ]);
      setCourtsList(courts);
      setOccupiedCourts(occupied);
      if (courtParam) {
        const courtNum = Number(courtParam);
        setIsCourtOccupied(occupied.includes(courtNum));
        setCourtNumber(courtNum);
        // Предвыбор корта из реестра по legacy-номеру (?court=N).
        const byLegacy = courts.find((c) => c.legacyNumber === courtNum);
        if (byLegacy) setCourtId(byLegacy.id);
      }
    } finally {
      setLoadingCourts(false);
    }
  };

  useEffect(() => {
    const loadPlayers = async () => {
      try {
        const playersList = await getPlayers()
        setPlayers(playersList)
        playersRef.current = playersList // Store in ref for direct access
      } catch (error) {
        console.error("Ошибка при загрузке игроков:", error)
        logEvent("error", "Ошибка при загрузке игроков", "NewMatchPage", error)
      } finally {
        setLoading(false)
      }
    }

    loadPlayers()

    // Set up event listener for storage changes (for cross-tab synchronization)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleStorageChange = (e: any) => {
      if (e.key === "padel-tennis-players") {
        try {
          const updatedPlayers = JSON.parse(e.newValue || "[]")
          setPlayers(updatedPlayers)
          playersRef.current = updatedPlayers
        } catch (error) {
          console.error("Error parsing players from storage:", error)
        }
      }
    }

    window.addEventListener("storage", handleStorageChange)

    return () => {
      window.removeEventListener("storage", handleStorageChange)
    }
  }, [])

  useEffect(() => {
    checkCourtStatus();
  }, [courtParam]);

  useEffect(() => {
    setFinalSetTiebreak(getDefaultFinalSetTiebreakForSelection(sets))
    setFinalSetFinish(getDefaultFinalSetFinishForSelection(sets))
    const defaultFinish = getDefaultFinalSetFinishForSelection(sets)
    setFinalSetTiebreakLength(defaultFinish.endsWith("-7") ? "7" : "10")
  }, [sets])

  // Показать уведомление
  const showNotification = (message: string, type = "success") => {
    setAlertMessage(message)
    setAlertType(type)
    setShowAlert(true)
    setTimeout(() => setShowAlert(false), 3000)
  }

  // Показываем лоадер, пока идет проверка статуса корта
  if (loadingCourts) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="animate-spin w-8 h-8" />
      </div>
    );
  }

  // Conditional court occupied UI (after all hooks)
  if (courtParam && isCourtOccupied) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <Alert variant="destructive">
            <AlertTitle>{t("common.courtStatus.matchInProgress")}</AlertTitle>
            <AlertDescription>
              {t("common.courtStatus.matchInProgressDescription")}
            </AlertDescription>
          </Alert>
          <Button onClick={checkCourtStatus} className="mt-4">
            {t("common.courtStatus.refresh")}
          </Button>
        </div>
      </div>
    );
  }

  // Добавление нового игрока
  const handleAddPlayer = async () => {
    if (!newPlayerName.trim()) return
    // ref срабатывает синхронно — ловит и два клика в одном тике.
    if (addingPlayerRef.current) return

    addingPlayerRef.current = true
    setIsAddingPlayer(true)
    try {
      const newPlayer = {
        id: uuidv4(),
        name: newPlayerName.trim(),
      }

      logEvent("info", "Попытка добавления нового игрока", "NewMatchPage", { name: newPlayerName })

      const result = await addPlayer(newPlayer)

      if (result.success) {
        setNewPlayerName("")
        showNotification(result.message)
        logEvent("info", "Игрок успешно добавлен", "NewMatchPage", { id: newPlayer.id, name: newPlayer.name })

        // Directly update the players array and ref
        const updatedPlayers = [...playersRef.current, newPlayer]
        playersRef.current = updatedPlayers
        setPlayers(updatedPlayers)

        // Force a re-render to ensure UI updates
        setForceUpdate((prev) => prev + 1)

        console.log("Player added:", newPlayer)
        console.log("Updated players list:", updatedPlayers)
      } else {
        showNotification(result.message, "error")
        logEvent("warn", "Не удалось добавить игрока", "NewMatchPage", {
          name: newPlayerName,
          reason: result.message,
        })
      }
    } catch (error) {
      console.error("Ошибка при добавлении игрока:", error)
      showNotification(t("newMatch.errorAddingPlayer"), "error")
      logEvent("error", "Ошибка при добавлении игрока", "NewMatchPage", error)
    } finally {
      addingPlayerRef.current = false
      setIsAddingPlayer(false)
    }
  }

  // Обновить пул игроков (после импорта из фида)
  const reloadPlayers = async () => {
    const list = await getPlayers()
    setPlayers(list)
    playersRef.current = list
  }

  // Импорт матча из публичного фида — предзаполняет форму
  const handlePickMatch = async (d: PickedMatch) => {
    setMatchFormat(d.format)
    setTeamAPlayer1(d.teamA[0]?.id ?? "")
    setTeamAPlayer2(d.teamA[1]?.id ?? "")
    setTeamBPlayer1(d.teamB[0]?.id ?? "")
    setTeamBPlayer2(d.teamB[1]?.id ?? "")
    await reloadPlayers()
    showNotification(t("feedImport.matchLoaded"))
  }

  // Импорт игроков из публичного фида
  const handleImportPlayers = async (imported: ImportedPlayer[]) => {
    await reloadPlayers()
    showNotification(t("feedImport.playersImported").replace("{count}", String(imported.length)))
  }

  // Обновим функцию handleCreateMatch, добавив номер корта
  const handleCreateMatch = async () => {
    // Защита от двойного создания матча (двойной клик / медленная сеть).
    // ref срабатывает синхронно — ловит даже два клика в одном тике.
    if (creatingRef.current) return

    // Проверка, что все необходимые игроки выбраны (только если нет courtParam)
    if (!courtParam) {
      if (!teamAPlayer1 || !teamBPlayer1) {
        showNotification(t("newMatch.selectAllPlayers"), "error")
        return
      }
      if (matchFormat === "doubles" && (!teamAPlayer2 || !teamBPlayer2)) {
        showNotification(t("newMatch.selectAllPlayersForDoubles"), "error")
        return
      }
    }

    creatingRef.current = true
    setIsCreating(true)

    // Проверка доступности корта
    if (courtNumber !== null) {
      const isAvailable = await isCourtAvailable(courtNumber)
      if (!isAvailable) {
        showNotification(t("newMatch.courtOccupied") + " " + courtNumber, "error")
        creatingRef.current = false
        setIsCreating(false)
        return
      }
    }

    // Создание объекта матча
    const generateNumericId = () => {
      // Генерируем 11-значный цифровой код
      let numericId = ""
      for (let i = 0; i < 11; i++) {
        numericId += Math.floor(Math.random() * 10).toString()
      }
      return numericId
    }

    const parsedGamesPerSet = Number.parseInt(gamesPerSet)
    const overrides: Record<number, number> = {}
    for (const [k, v] of Object.entries(gamesPerSetOverrides)) {
      const n = Number.parseInt(v)
      if (!isNaN(n) && n >= 1 && n <= 20) overrides[Number(k)] = n
    }

    const matchSettings = {
      sets: sets === "super" ? 1 : Number.parseInt(sets),
      scoringSystem: scoringSystem,
      gamesPerSet: sets === "super" ? 8 : parsedGamesPerSet,
      gamesPerSetOverrides: sets === "super" ? {} : overrides,
      tiebreakEnabled: sets === "super" ? true : tiebreakEnabled,
      tiebreakFormat,
      tiebreakLength: sets === "super" ? 7 : Number.parseInt(tiebreakLength),
      tiebreakAt: sets === "super" ? "8-8" : tiebreakAt,
      finalSetTiebreak: sets === "super" ? false : getDefaultFinalSetTiebreakForSelection(sets),
      finalSetFinish: sets === "super" ? "standard-7" : finalSetFinish,
      finalSetTiebreakLength: Number.parseInt(finalSetTiebreakLength) || 10,
      goldenPointFormat,
      goldenGame,
      windbreak,
      serveAfterTiebreak,
      isSuperSet: sets === "super",
      superSetTarget: 8,
      superSetTiebreakAt: 8,
    }

    // Добавляем отладочную информацию
    console.log("Creating match with settings:", {
      sets: sets,
      finalSetTiebreak: matchSettings.finalSetTiebreak,
      finalSetTiebreakLength: matchSettings.finalSetTiebreakLength,
      tiebreakFormat: matchSettings.tiebreakFormat,
    })


    /** Full player record for a match: copies the extended display fields
     * (country/club/avatar/seed/...) from the player pool, not just the name. */
    const matchPlayer = (playerId: string | undefined, fallbackName?: string) => {
      const pool = players.find((p) => p.id === playerId)
      if (!pool) return { id: playerId, name: fallbackName ?? playerId }
      const { local_expire_at: _exp, dyId: _dy, ...rest } = pool as any
      return rest
    }

    const match = {
      id: generateNumericId(),
      type: matchType,
      format: matchFormat,
      createdAt: new Date().toISOString(),
      matchRound: matchRound, // Добавляем тип игры
      settings: matchSettings,
      teamA: {
        players: courtParam
          ? [
            { id: teamAPlayer1 || 'teamA-p1', name: teamAPlayer1 ? (players.find((p) => p.id === teamAPlayer1)?.name || teamAPlayer1) : 'Team1 - Player1' },
            ...(matchFormat === "doubles"
              ? [
                { id: teamAPlayer2 || 'teamA-p2', name: teamAPlayer2 ? (players.find((p) => p.id === teamAPlayer2)?.name || teamAPlayer2) : 'Team1 - Player2' },
              ]
              : []),
          ]
          : [
            matchPlayer(teamAPlayer1),
            ...(teamAPlayer2
              ? [matchPlayer(teamAPlayer2)]
              : []),
          ],
        isServing: servingTeam === "teamA",
      },
      teamB: {
        players: courtParam
          ? [
            { id: teamBPlayer1 || 'teamB-p1', name: teamBPlayer1 ? (players.find((p) => p.id === teamBPlayer1)?.name || teamBPlayer1) : 'Team2 - Player1' },
            ...(matchFormat === "doubles"
              ? [
                { id: teamBPlayer2 || 'teamB-p2', name: teamBPlayer2 ? (players.find((p) => p.id === teamBPlayer2)?.name || teamBPlayer2) : 'Team2 - Player2' },
              ]
              : []),
          ]
          : [
            matchPlayer(teamBPlayer1),
            ...(teamBPlayer2
              ? [matchPlayer(teamBPlayer2)]
              : []),
          ],
        isServing: servingTeam === "teamB",
      },
      score: {
        teamA: 0,
        teamB: 0,
        sets: [],
        currentSet: {
          teamA: 0,
          teamB: 0,
          games: [],
          currentGame: {
            teamA: 0,
            teamB: 0,
          },
        },
        isTiebreak: false,
      },
      currentServer: {
        team: servingTeam,
        playerIndex: 0,
      },
      courtSides: {
        teamA: teamASide,
        teamB: teamASide === "left" ? "right" : "left",
      },
      shouldChangeSides: false,
      history: [],
      isCompleted: false,
      courtNumber: courtNumber,
      courtId: courtId ?? null,
      created_via_court_link: !!courtParam,
      // Add special handling for Super Set
      superSetRules:
        sets === "super"
          ? {
            target: 8,
            tiebreakAt: 8,
            extendedTarget: 9, // For 7-7 scenario
          }
          : null,
    }

    // Сохранение матча и переход на страницу матча.
    // На успехе уходим со страницы — флаг не сбрасываем (компонент размонтируется);
    // на ошибке сбрасываем, чтобы можно было повторить.
    try {
      const matchId = await createMatch(match)
      if (!matchId) throw new Error("Матч не создан")
      router.push(`/match/${matchId}`)
    } catch (err) {
      console.error("Ошибка создания матча:", err)
      showNotification("Не удалось создать матч. Попробуйте ещё раз.", "error")
      creatingRef.current = false
      setIsCreating(false)
    }
  }


  return (
    <div className="container max-w-2xl mx-auto px-1.5 py-8">
      <style jsx global>
        {customStyles}
      </style>
      {showAlert && (
        <Alert
          className={`fixed top-4 right-4 w-auto z-50 ${alertType === "success"
            ? "bg-green-50 border-green-200"
            : alertType === "error"
              ? "bg-red-50 border-red-200"
              : "bg-amber-50 border-amber-200"
            }`}
        >
          <AlertTitle>
            {alertType === "success"
              ? t("common.success")
              : alertType === "error"
                ? t("common.error")
                : t("common.warning")}
          </AlertTitle>
          <AlertDescription
            className={
              alertType === "success" ? "text-green-800" : alertType === "error" ? "text-red-800" : "text-amber-800"
            }
          >
            {alertMessage}
          </AlertDescription>
        </Alert>
      )}

      <div className="flex justify-between items-center mb-4">
        {!courtParam && (
          <Button variant="ghost" onClick={() => router.push("/")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t("common.back")}
          </Button>
        )}
        <SupabaseStatus />
      </div>

      <OfflineNotice />

      <Card
        className={`${matchType === "tennis"
          ? "bg-gradient-to-r from-[#95ff81] to-[#58964c]"
          : "bg-gradient-to-r from-[#01a0e3] to-[#0056a9]"
          } transition-colors duration-500`}
      >
        <CardHeader className="text-white px-3">
          <CardTitle className="text-center text-white">{t("newMatch.title")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6 px-3">
          <div className="w-full flex justify-center mb-4">
            <div className="flex items-center gap-2 bg-[#f5fef3] rounded-lg px-6 py-2 shadow-md">
              <CircleDot className="h-4 w-4 text-green-700" />
              <span className="font-semibold text-lg text-[#0056a9]">{t("home.padel")}</span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="border rounded-md p-3 bg-[#f8fdf9] shadow-md">
              <Label>{t("newMatch.format")}</Label>
              <Select value={matchFormat} onValueChange={setMatchFormat}>
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder={t("newMatch.selectFormat")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="singles">{t("newMatch.singles")}</SelectItem>
                  <SelectItem value="doubles">{t("newMatch.doubles")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="border rounded-md p-3 bg-[#f8fdf9] shadow-md">
              <Label>{t("newMatch.sets")}</Label>
              <Select value={sets} onValueChange={(value) => {
                setSets(value)
                // ПРО сет is fixed at 8 games — switch the field over and
                // restore the previous value when a normal format is picked.
                if (value === "super") {
                  if (sets !== "super") preSuperGamesRef.current = gamesPerSet
                  setGamesPerSet("8")
                  setGamesPerSetOverrides({})
                  setGoldenGame(false) // ПРО сет ignores golden game in the engine
                } else if (sets === "super") {
                  setGamesPerSet(preSuperGamesRef.current ?? "6")
                  preSuperGamesRef.current = null
                }
                setFinalSetTiebreak(getDefaultFinalSetTiebreakForSelection(value))
                setFinalSetFinish(getDefaultFinalSetFinishForSelection(value))
                const defaultFinish = getDefaultFinalSetFinishForSelection(value)
                setFinalSetTiebreakLength(defaultFinish.endsWith("-7") ? "7" : "10")
              }}>
                <SelectTrigger className="w-full mt-2">
                  <SelectValue placeholder={t("newMatch.selectSets")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">{t("newMatch.setsNnormal", { n: "1" })}</SelectItem>
                  <SelectItem value="2">{t("newMatch.setsNplusTiebreak", { n: "2" })}</SelectItem>
                  <SelectItem value="3">{t("newMatch.setsNnormal", { n: "3" })}</SelectItem>
                  <SelectItem value="4">{t("newMatch.setsNplusTiebreak", { n: "4" })}</SelectItem>
                  <SelectItem value="5">{t("newMatch.setsNnormal", { n: "5" })}</SelectItem>
                  <SelectItem value="6">{t("newMatch.setsNplusTiebreak", { n: "6" })}</SelectItem>
                  <SelectItem value="7">{t("newMatch.setsNnormal", { n: "7" })}</SelectItem>
                  <SelectItem value="super">
                    <div>
                      <span className="font-medium">{t("newMatch.superSet")}</span>
                      <p className="text-xs text-muted-foreground">{t("newMatch.superSetDescription")}</p>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="border border-green-200 rounded-md p-3 bg-green-50 shadow-md">
              <div className="flex items-center justify-between mb-3">
                <Label>{t("newMatch.finalSetTiebreak")}</Label>
                <Switch
                  checked={finalSetTiebreak}
                  onCheckedChange={(checked) => {
                    setFinalSetTiebreak(checked)
                    if (sets !== "super") {
                      const num = Number.parseInt(sets)
                      if (checked && !isNaN(num) && num % 2 !== 0) {
                        const nextSets = (num - 1).toString()
                        setSets(nextSets)
                        setFinalSetFinish(getDefaultFinalSetFinishForSelection(nextSets))
                      } else if (!checked && !isNaN(num) && num % 2 === 0) {
                        const nextSets = (num + 1).toString()
                        setSets(nextSets)
                        setFinalSetFinish(getDefaultFinalSetFinishForSelection(nextSets))
                      }
                    }
                  }}
                  className="data-[state=checked]:bg-green-500 data-[state=unchecked]:bg-red-500"
                />
              </div>

              {finalSetTiebreak && (
                <div className="space-y-2">
                  <Label>{t("newMatch.finalSetFinishLabel")}</Label>
                  <Select
                    value={normalizeFinalSetFinish(sets, finalSetFinish, finalSetTiebreakLength)}
                    onValueChange={(value) => {
                      setFinalSetFinish(value)
                      if (value.endsWith("-7")) setFinalSetTiebreakLength("7")
                      if (value.endsWith("-10")) setFinalSetTiebreakLength("10")
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {/* Only the choices that fit the set count: even → match tiebreak, odd → deciding set. */}
                      {getFinalSetFinishOptions(sets).map((value) => (
                        <SelectItem key={value} value={value}>{t(FINAL_SET_FINISH_LABEL_KEYS[value])}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Label>{t("newMatch.finalSetTiebreakLength")}</Label>
                  <Select
                    value={finalSetTiebreakLength}
                    onValueChange={(value) => {
                      setFinalSetTiebreakLength(value)
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("newMatch.selectTiebreakLength")} />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
                        <SelectItem key={n} value={n.toString()}>{n}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="text-xs text-green-700 mt-1">
                    <p>{t("newMatch.finalSetTiebreakLengthDescription")}</p>
                    <p className="mt-1 font-medium">{t("newMatch.finalSetTiebreakNote")}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="border rounded-md p-3 bg-[#f8fdf9] shadow-md">
              <Label>{t("newMatch.scoringSystem")}</Label>
              <Select value={scoringSystem} onValueChange={(v) => {
                setScoringSystem(v)
                setGoldenPointFormat(getDefaultGoldenPointForScoringSystem(v))
                if (v === "fast4") applyFast4Defaults()
              }}>
                <SelectTrigger className="w-full mt-2">
                  <SelectValue placeholder={t("newMatch.selectScoringSystem")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="classic">{t("newMatch.classicScoring")}</SelectItem>
                  <SelectItem value="no-ad">{t("newMatch.noAdScoring")}</SelectItem>
                  <SelectItem value="fast4">{t("newMatch.fast4Scoring")}</SelectItem>
                </SelectContent>
              </Select>

              {scoringSystem === "classic" && (
                <div className="mt-4 space-y-2">
                  <Label>{t("newMatch.goldenPoint")}</Label>
                  <Select value={goldenPointFormat} onValueChange={setGoldenPointFormat}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t("newMatch.goldenPointOff")}</SelectItem>
                      <SelectItem value="first-deuce">{t("newMatch.goldenPointFirstDeuce")}</SelectItem>
                      <SelectItem value="second-deuce">{t("newMatch.goldenPointSecondDeuce")}</SelectItem>
                      <SelectItem value="third-deuce">{t("newMatch.goldenPointThirdDeuce")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {t("newMatch.goldenPointDescription")}
                  </p>
                </div>
              )}
            </div>

            <div className="border rounded-md p-3 bg-[#f0f4ff] shadow-md">
              <Label className="text-base font-medium">{t("newMatch.gamesPerSet")}</Label>
              <Select
                value={gamesPerSet}
                disabled={sets === "super"}
                onValueChange={(v) => {
                  setGamesPerSet(v)
                  if (v === "4") {
                    setScoringSystem("fast4")
                    applyFast4Defaults()
                  }
                }}
              >
                <SelectTrigger className="w-full mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                    <SelectItem key={n} value={n.toString()}>
                      {n}{n === 6 ? ` ${t("newMatch.gamesStandard")}` : ""}{n === 4 ? ` ${t("newMatch.gamesFast4")}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {sets !== "super" && (() => {
                const totalSets = Number.parseInt(sets) || 3
                if (isNaN(totalSets) || totalSets < 2) return null
                return (
                  <div className="mt-3">
                    <button
                      type="button"
                      className="text-sm text-blue-600 hover:text-blue-800 underline"
                      onClick={() => setShowPerSetGames(!showPerSetGames)}
                    >
                      {showPerSetGames ? t("newMatch.hidePerSetSettings") : t("newMatch.showPerSetSettings")}
                    </button>

                    {showPerSetGames && (
                      <div className="mt-2 space-y-2">
                        {Array.from({ length: totalSets }, (_, i) => i).map((setIdx) => (
                          <div key={setIdx} className="flex items-center gap-2">
                            <span className="text-sm font-medium w-20 shrink-0">{t("newMatch.setNumber", { n: setIdx + 1 })}:</span>
                            <Select
                              value={gamesPerSetOverrides[setIdx] || gamesPerSet}
                              onValueChange={(v) => {
                                setGamesPerSetOverrides((prev) => {
                                  const next = { ...prev }
                                  if (v === gamesPerSet) {
                                    delete next[setIdx]
                                  } else {
                                    next[setIdx] = v
                                  }
                                  return next
                                })
                              }}
                            >
                              <SelectTrigger className="flex-1">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                                  <SelectItem key={n} value={n.toString()}>{n}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })()}
            </div>

            <div className="border rounded-md p-4 bg-[#f3f5f7] shadow-md">
              <div className="flex items-center justify-between mb-4">
                <Label>{t("newMatch.tiebreak")}</Label>
                <Switch
                  checked={tiebreakEnabled}
                  onCheckedChange={setTiebreakEnabled}
                  disabled={goldenGame}
                  className="data-[state=checked]:bg-green-500 data-[state=unchecked]:bg-red-500"
                />
              </div>
              {goldenGame && (
                <p className="text-xs text-amber-600">
                  {t("newMatch.goldenGameTiebreakOff")}
                </p>
              )}

              {tiebreakEnabled && (
                <>
                  <div>
                    <Label>{t("match.tiebreakType")}</Label>
                    <Select value={tiebreakFormat} onValueChange={setTiebreakFormat}>
                      <SelectTrigger className="mt-2">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="two-clear">{t("newMatch.tiebreakTwoClear")}</SelectItem>
                        <SelectItem value="receiver-select-1-or-2">{t("newMatch.tiebreakReceiver12")}</SelectItem>
                        <SelectItem value="receiver-select-1-2-or-3">{t("newMatch.tiebreakReceiver123")}</SelectItem>
                        <SelectItem value="receiver-select-1-or-3">{t("newMatch.tiebreakReceiver13")}</SelectItem>
                        <SelectItem value="sudden-death">{t("newMatch.tiebreakSuddenDeath")}</SelectItem>
                      </SelectContent>
                    </Select>

                    <Label className="mt-4 block">{t("newMatch.tiebreakPoints")}</Label>
                    <Select
                      value={tiebreakLength}
                      onValueChange={(value) => {
                        setTiebreakLength(value)
                      }}
                    >
                      <SelectTrigger className="mt-2">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                          <SelectItem key={n} value={n.toString()}>
                            {n}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground mt-1">
                      {tiebreakFormat === "two-clear" && Number.parseInt(tiebreakLength) > 1 ? t("newMatch.tiebreakWith2Clear") : ""}
                    </p>
                  </div>

                  <div className="mt-4">
                    <Label>{t("newMatch.tiebreakAt")}</Label>
                    <Select value={tiebreakAt} onValueChange={setTiebreakAt}>
                      <SelectTrigger>
                        <SelectValue placeholder={t("newMatch.selectTiebreakScore")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="3-3">3:3</SelectItem>
                        <SelectItem value="4-4">4:4</SelectItem>
                        <SelectItem value="5-5">5:5</SelectItem>
                        <SelectItem value="6-6">6:6</SelectItem>
                        <SelectItem value="7-7">7:7</SelectItem>
                        <SelectItem value="8-8">8:8</SelectItem>
                        <SelectItem value="9-9">9:9</SelectItem>
                        <SelectItem value="10-10">10:10</SelectItem>
                        <SelectItem value="11-11">11:11</SelectItem>
                        <SelectItem value="12-12">12:12</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="mt-4">
                    <Label>{copy.serveAfterTiebreak}</Label>
                    <Select value={serveAfterTiebreak} onValueChange={(v) => setServeAfterTiebreak(v as "receiver-first" | "continue")}>
                      <SelectTrigger className="mt-2">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="receiver-first">{copy.serveAfterTiebreakRules}</SelectItem>
                        <SelectItem value="continue">{copy.serveAfterTiebreakContinue}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
            </div>

            <div className="border rounded-md p-4 bg-[#f8fdf9] shadow-md">
              <Label className="text-base font-medium">{t("newMatch.additional")}</Label>
              <div className="space-y-2 mt-3">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="golden-game"
                    checked={goldenGame}
                    disabled={sets === "super"}
                    onCheckedChange={(c) => {
                      const on = c === true
                      setGoldenGame(on)
                      // Golden game ends the set at 6:5, so a 6:6 tiebreak can
                      // never happen — turn the tiebreak off (and restore it
                      // when golden game goes back off).
                      if (on) {
                        preGoldenTiebreakRef.current = tiebreakEnabled
                        setTiebreakEnabled(false)
                      } else if (preGoldenTiebreakRef.current !== null) {
                        setTiebreakEnabled(preGoldenTiebreakRef.current)
                        preGoldenTiebreakRef.current = null
                      }
                    }}
                  />
                  <Label htmlFor="golden-game" className="text-sm">
                    {t("newMatch.goldenGame")}
                  </Label>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("newMatch.goldenGameDescription")}
                </p>

                <div className="flex items-center space-x-2">
                  <Checkbox id="windbreak" checked={windbreak} onCheckedChange={(c) => setWindbreak(c === true)} />
                  <Label htmlFor="windbreak" className="text-sm">
                    {t("newMatch.windbreak")}
                  </Label>
                </div>
                <div className="mt-4 border rounded-md shadow-md bg-[#fdead1] p-2">
                  <Label>{t("newMatch.matchRound")}</Label>
                  <Select
                    value={matchRound || ""}
                    onValueChange={(value) => setMatchRound(value === "" ? null : value)}
                  >
                    <SelectTrigger className="w-full mt-2">
                      <SelectValue placeholder={t("newMatch.selectMatchRound")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t("newMatch.matchRounds.none")}</SelectItem>
                      <SelectItem value="final">{t("newMatch.matchRounds.final")}</SelectItem>
                      <SelectItem value="semifinal">{t("newMatch.matchRounds.semifinal")}</SelectItem>
                      <SelectItem value="quarterfinal">{t("newMatch.matchRounds.quarterfinal")}</SelectItem>
                      <SelectItem value="round16">{t("newMatch.matchRounds.round16")}</SelectItem>
                      <SelectItem value="round32">{t("newMatch.matchRounds.round32")}</SelectItem>
                      <SelectItem value="round64">{t("newMatch.matchRounds.round64")}</SelectItem>
                      <SelectItem value="round128">{t("newMatch.matchRounds.round128")}</SelectItem>
                      <SelectItem value="qualificationFinal">{t("newMatch.matchRounds.qualificationFinal")}</SelectItem>
                      <SelectItem value="qualificationRound2">{t("newMatch.matchRounds.qualificationRound2")}</SelectItem>
                      <SelectItem value="qualificationRound1">{t("newMatch.matchRounds.qualificationRound1")}</SelectItem>
                      <SelectItem value="prequalifying">{t("newMatch.matchRounds.prequalifying")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          </div>

          <div className="border rounded-md p-4 bg-[#f8fdf9] shadow-md">
            <h3 className="font-medium mb-4">{t("newMatch.players")}</h3>

            <div className="space-y-4">
              <div className="flex gap-2">
                <Input
                  placeholder={t("players.addPlayer")}
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !isAddingPlayer && handleAddPlayer()}
                  disabled={isAddingPlayer}
                />
                <Button onClick={handleAddPlayer} disabled={isAddingPlayer || !newPlayerName.trim()}>
                  {isAddingPlayer ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="mr-2 h-4 w-4" />
                  )}
                  {t("common.add")}
                </Button>
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => setFeedOpen(true)}
              >
                <Download className="mr-2 h-4 w-4" />
                {t("feedImport.importFromTournament")}
              </Button>

              {loading ? (
                <div className="text-center py-4 text-muted-foreground">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                  {t("common.loadingPlayers")}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1">
                  <div className="pl-[0.03125rem] pr-0.5">
                    <Label>{t("match.teamA")}</Label>
                    <div className="space-y-0.5 mt-0.5">
                      <PlayerSelector
                        players={players}
                        value={teamAPlayer1}
                        onChange={setTeamAPlayer1}
                        placeholder={t("newMatch.player1")}
                      />

                      {matchFormat === "doubles" && (
                        <PlayerSelector
                          players={players}
                          value={teamAPlayer2}
                          onChange={setTeamAPlayer2}
                          placeholder={t("newMatch.player2")}
                        />
                      )}
                    </div>
                  </div>

                  <div className="px-0.5">
                    <Label>{t("match.teamB")}</Label>
                    <div className="space-y-0.5 mt-0.5">
                      <PlayerSelector
                        players={players}
                        value={teamBPlayer1}
                        onChange={setTeamBPlayer1}
                        placeholder={t("newMatch.player1")}
                      />

                      {matchFormat === "doubles" && (
                        <PlayerSelector
                          players={players}
                          value={teamBPlayer2}
                          onChange={setTeamBPlayer2}
                          placeholder={t("newMatch.player2")}
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Первая подача - перемещена вверх */}
          <div className="w-full border rounded-md p-2 sm:p-3 mb-4 bg-[#f8fdf9] shadow-md">
            <Label className="block mb-1 sm:mb-2 text-[0.65rem] sm:text-sm">{t("newMatch.firstServe")}</Label>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div
                className={`p-2 rounded cursor-pointer ${servingTeam === "teamA" ? "bg-green-200 font-medium" : "bg-gray-100"}`}
                onClick={() => setServingTeam("teamA")}
              >
                {t("match.teamA")}
              </div>
              <div
                className={`p-2 rounded cursor-pointer ${servingTeam === "teamB" ? "bg-green-200 font-medium" : "bg-gray-100"}`}
                onClick={() => setServingTeam("teamB")}
              >
                {t("match.teamB")}
              </div>
            </div>
          </div>

          {/* Сторона команды A */}
          <div className="w-full border rounded-md p-2 sm:p-3 mb-4 bg-[#f8fdf9] shadow-md">
            <div className="flex justify-between items-center mb-1 sm:mb-2">
              <Label className="text-[0.65rem] sm:text-sm">{t("newMatch.teamASide")}</Label>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div
                className={`p-2 rounded cursor-pointer ${teamASide === "left" ? "bg-blue-200 font-medium" : "bg-gray-100"}`}
                onClick={() => setTeamASide("left")}
              >
                {t("newMatch.left")}
              </div>
              <div
                className={`p-2 rounded cursor-pointer ${teamASide === "right" ? "bg-blue-200 font-medium" : "bg-gray-100"}`}
                onClick={() => setTeamASide("right")}
              >
                {t("newMatch.right")}
              </div>
            </div>
          </div>

          {/* Выбор корта или фиксированная надпись */}
          {courtParam ? (
            <div className="border rounded-md p-4 bg-[#e5febd] shadow-md mb-4 text-center">
              <Label className="text-[1.3rem] sm:text-sm">
                {t("newMatch.selectedCourt")} {courtParam}
              </Label>
            </div>
          ) : (
            <div className="border rounded-md p-4 bg-[#e5febd] shadow-md mb-4">
              <Label className="text-[1.3rem] sm:text-sm">{t("newMatch.courtSelection")}</Label>
              <div className="border rounded-md p-2 sm:p-3 bg-white mt-2">
                <div className="mb-2">
                  <RadioGroup
                    value={courtId === null && courtNumber === null ? "no-court" : courtId ?? (courtNumber !== null ? `legacy-${courtNumber}` : "no-court")}
                    onValueChange={(value) => {
                      if (value === "no-court") {
                        setCourtId(null)
                        setCourtNumber(null)
                      } else if (value.startsWith("legacy-")) {
                        // fallback-режим без реестра — только номера
                        setCourtId(null)
                        setCourtNumber(Number.parseInt(value.slice("legacy-".length)))
                      } else {
                        const court = courtsList.find((c) => c.id === value)
                        setCourtId(value)
                        setCourtNumber(court?.legacyNumber ?? null)
                      }
                    }}
                  >
                    <div className="flex items-center space-x-2 mb-2">
                      <RadioGroupItem value="no-court" id="no-court" className="scale-75 sm:scale-100" />
                      <Label
                        htmlFor="no-court"
                        className={`text-[1.3rem] sm:text-sm px-2 py-1 rounded-md transition-all duration-200 ${courtId === null && courtNumber === null
                          ? "bg-gradient-to-r from-blue-100 to-blue-200 text-blue-800 font-medium shadow-md"
                          : "hover:bg-gray-100"
                          }`}
                      >
                        {t("newMatch.noCourt")}
                      </Label>
                    </div>

                    {courtsList.length > 0 ? (
                      /* Реестр кортов: любой корт, включая именованные (§246) */
                      <div className="grid grid-cols-2 gap-2">
                        {[0, 1].map((col) => (
                          <div key={col} className="space-y-2">
                            {courtsList
                              .filter((_, i) => i % 2 === col)
                              .map((court) => {
                                const occupied = court.legacyNumber !== null && isCourtOccupiedFn(court.legacyNumber)
                                const selected = courtId === court.id
                                const label =
                                  court.legacyNumber !== null
                                    ? `${t("newMatch.court")} ${court.name}`
                                    : court.name
                                return (
                                  <div key={court.id} className="flex items-center space-x-2">
                                    <RadioGroupItem
                                      value={court.id}
                                      id={`court-${court.id}`}
                                      disabled={occupied || loadingCourts}
                                      className="scale-75 sm:scale-100"
                                    />
                                    <Label
                                      htmlFor={`court-${court.id}`}
                                      className={`text-[1.3rem] sm:text-sm px-2 py-1 rounded-md transition-all duration-200 ${selected
                                        ? "bg-gradient-to-r from-green-100 to-green-200 text-green-800 font-medium shadow-md"
                                        : occupied
                                          ? "text-muted-foreground line-through"
                                          : "hover:bg-gray-100"
                                        }`}
                                    >
                                      {label}
                                    </Label>
                                  </div>
                                )
                              })}
                          </div>
                        ))}
                      </div>
                    ) : (
                      /* Fallback: реестр недоступен — прежняя сетка 1..10 */
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-2">
                          {/* Первый столбец: корты 1-5 */}
                          {Array.from({ length: 5 }, (_, i) => i + 1).map((num) => (
                            <div key={num} className="flex items-center space-x-2">
                              <RadioGroupItem
                                value={`legacy-${num}`}
                                id={`court-${num}`}
                                disabled={isCourtOccupiedFn(num) || loadingCourts}
                                className="scale-75 sm:scale-100"
                              />
                              <Label
                                htmlFor={`court-${num}`}
                                className={`text-[1.3rem] sm:text-sm px-2 py-1 rounded-md transition-all duration-200 ${courtNumber === num && courtId === null
                                  ? "bg-gradient-to-r from-green-100 to-green-200 text-green-800 font-medium shadow-md"
                                  : isCourtOccupiedFn(num)
                                    ? "text-muted-foreground line-through"
                                    : "hover:bg-gray-100"
                                  }`}
                              >
                                {t("newMatch.court")} {num}
                              </Label>
                            </div>
                          ))}
                        </div>

                        <div className="space-y-2">
                          {/* Второй столбец: корты 6-10 */}
                          {Array.from({ length: 5 }, (_, i) => i + 6).map((num) => (
                            <div key={num} className="flex items-center space-x-2">
                              <RadioGroupItem
                                value={`legacy-${num}`}
                                id={`court-${num}`}
                                disabled={isCourtOccupiedFn(num) || loadingCourts}
                                className="scale-75 sm:scale-100"
                              />
                              <Label
                                htmlFor={`court-${num}`}
                                className={`text-[1.3rem] sm:text-sm px-2 py-1 rounded-md transition-all duration-200 ${courtNumber === num && courtId === null
                                  ? "bg-gradient-to-r from-green-100 to-green-200 text-green-800 font-medium shadow-md"
                                  : isCourtOccupiedFn(num)
                                    ? "text-muted-foreground line-through"
                                    : "hover:bg-gray-100"
                                  }`}
                              >
                                {t("newMatch.court")} {num}
                              </Label>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </RadioGroup>
                </div>

                {loadingCourts ? (
                  <div className="text-center py-2 text-[1.3rem] sm:text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin inline mr-1" />
                    {t("newMatch.checkingCourtAvailability")}
                  </div>
                ) : occupiedCourts.length > 0 ? (
                  <div className="text-[1.3rem] sm:text-sm text-muted-foreground">
                    {t("newMatch.occupiedCourts")}: {occupiedCourts.sort((a, b) => a - b).join(", ")}
                  </div>
                ) : (
                  <div className="text-[1.3rem] sm:text-sm text-green-600">{t("newMatch.allCourtsAvailable")}</div>
                )}
              </div>
            </div>
          )}
        </CardContent>
        <CardFooter className="px-3">
          <div className="orange-button-container">
            <div className="orange-button">
              <div className="orange-button-glow"></div>
              <button className="orange-button-inner" onClick={handleCreateMatch} disabled={isCreating}>
                {t("newMatch.startMatch")}
                <svg className="arrow-icon h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
            </div>
          </div>
        </CardFooter>
      </Card>

      <ImportFromFeedDialog
        open={feedOpen}
        onOpenChange={setFeedOpen}
        onPickMatch={handlePickMatch}
        onImportPlayers={handleImportPlayers}
      />
    </div>
  )
}

// useSearchParams требует Suspense-границы при статической генерации (Next.js).
export default function NewMatchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-10 w-10 animate-spin text-gray-400" />
        </div>
      }
    >
      <NewMatchPageContent />
    </Suspense>
  )
}
