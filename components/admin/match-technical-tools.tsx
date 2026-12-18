"use client"
import { Button } from "@/components/ui/button"
import { ExternalLink, Copy } from "lucide-react"
import { VmixButton } from "@/components/vmix-button"
import { useLanguage } from "@/contexts/language-context"
import { translations } from "@/lib/translations"

export function MatchTechnicalTools({ match, matchId, copyMatchId }: { match: any; matchId: string; copyMatchId: () => void }) {
  const { language } = useLanguage()
  const t = translations[language]
  return (          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {match?.created_via_court_link === true ? (
              <Button
                variant="outline"
                onClick={() => {
                  const savedSettings = typeof window !== 'undefined' && window.localStorage ? localStorage.getItem("vmix_settings") : null
                  if (savedSettings) {
                    const settings = JSON.parse(savedSettings)
                    const url = new URL(`${window.location.origin}/vmix/${matchId}`)
                    url.searchParams.set("theme", settings.theme || "custom")
                    url.searchParams.set("showNames", (settings.showNames !== undefined ? settings.showNames : true).toString())
                    url.searchParams.set("showPoints", (settings.showPoints !== undefined ? settings.showPoints : true).toString())
                    url.searchParams.set("showSets", (settings.showSets !== undefined ? settings.showSets : true).toString())
                    url.searchParams.set("showServer", (settings.showServer !== undefined ? settings.showServer : true).toString())
                    url.searchParams.set("showCountry", (settings.showCountry !== undefined ? settings.showCountry : false).toString())
                    url.searchParams.set("fontSize", settings.fontSize || "normal")
                    url.searchParams.set("bgOpacity", (settings.bgOpacity !== undefined ? settings.bgOpacity : 0.5).toString())
                    url.searchParams.set("textColor", (settings.textColor || "#ffffff").replace("#", ""))
                    url.searchParams.set("accentColor", (settings.accentColor || "#00ff00").replace("#", ""))
                    url.searchParams.set("namesBgColor", (settings.namesBgColor || "#0369a1").replace("#", ""))
                    url.searchParams.set("countryBgColor", (settings.countryBgColor || "#0369a1").replace("#", ""))
                    url.searchParams.set("serveBgColor", (settings.serveBgColor || "#0369a1").replace("#", ""))
                    url.searchParams.set("pointsBgColor", (settings.pointsBgColor || "#0369a1").replace("#", ""))
                    url.searchParams.set("setsBgColor", (settings.setsBgColor || "#ffffff").replace("#", ""))
                    url.searchParams.set("setsTextColor", (settings.setsTextColor || "#000000").replace("#", ""))
                    url.searchParams.set("namesGradient", (settings.namesGradient !== undefined ? settings.namesGradient : true).toString())
                    url.searchParams.set("namesGradientFrom", (settings.namesGradientFrom || "#0369a1").replace("#", ""))
                    url.searchParams.set("namesGradientTo", (settings.namesGradientTo || "#0284c7").replace("#", ""))
                    url.searchParams.set("countryGradient", (settings.countryGradient !== undefined ? settings.countryGradient : true).toString())
                    url.searchParams.set("countryGradientFrom", (settings.countryGradientFrom || "#0369a1").replace("#", ""))
                    url.searchParams.set("countryGradientTo", (settings.countryGradientTo || "#0284c7").replace("#", ""))
                    url.searchParams.set("serveGradient", (settings.serveGradient !== undefined ? settings.serveGradient : true).toString())
                    url.searchParams.set("serveGradientFrom", (settings.serveGradientFrom || "#0369a1").replace("#", ""))
                    url.searchParams.set("serveGradientTo", (settings.serveGradientTo || "#0284c7").replace("#", ""))
                    url.searchParams.set("pointsGradient", (settings.pointsGradient !== undefined ? settings.pointsGradient : true).toString())
                    url.searchParams.set("pointsGradientFrom", (settings.pointsGradientFrom || "#0369a1").replace("#", ""))
                    url.searchParams.set("pointsGradientTo", (settings.pointsGradientTo || "#0284c7").replace("#", ""))
                    url.searchParams.set("setsGradient", (settings.setsGradient !== undefined ? settings.setsGradient : true).toString())
                    url.searchParams.set("setsGradientFrom", (settings.setsGradientFrom || "#ffffff").replace("#", ""))
                    url.searchParams.set("setsGradientTo", (settings.setsGradientTo || "#f0f0f0").replace("#", ""))
                    url.searchParams.set("indicatorBgColor", (settings.indicatorBgColor || "#7c2d12").replace("#", ""))
                    url.searchParams.set("indicatorTextColor", (settings.indicatorTextColor || "#ffffff").replace("#", ""))
                    url.searchParams.set("indicatorGradient", (settings.indicatorGradient !== undefined ? settings.indicatorGradient : true).toString())
                    url.searchParams.set("indicatorGradientFrom", (settings.indicatorGradientFrom || "#7c2d12").replace("#", ""))
                    url.searchParams.set("indicatorGradientTo", (settings.indicatorGradientTo || "#991b1b").replace("#", ""))
                    url.searchParams.set("animationType", settings.animationType || "fade")
                    url.searchParams.set("animationDuration", (settings.animationDuration || 500).toString())
                    window.open(url.toString(), "_blank")
                  } else {
                    window.open(`/vmix/${matchId}`, "_blank")
                  }
                }}
                className="w-full text-sm shadow-md transition-all duration-200 active:scale-95 hover:bg-gradient-to-b hover:from-white hover:to-[#f5f9fd]"
                size="sm"
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                {t.matchPage.vmixMatch}
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={copyMatchId}
                  className="w-full text-sm shadow-md transition-all duration-200 active:scale-95 hover:bg-gradient-to-b hover:from-white hover:to-[#f5f9fd]"
                  size="sm"
                >
                  <Copy className="mr-2 h-4 w-4" />
                  {t.matchPage.matchCode}
                </Button>
                <VmixButton
                  matchId={matchId}
                  courtNumber={match?.courtNumber}
                  className="w-full text-sm shadow-md transition-all duration-200 active:scale-95 hover:bg-gradient-to-b hover:from-white hover:to-[#f5f9fd]"
                  size="sm"
                />
                {match?.courtNumber && (
                  <Button
                    variant="outline"
                    onClick={() => window.open(`/api/court/${match.courtNumber}`, "_blank")}
                    className="w-full text-sm shadow-md transition-all duration-200 active:scale-95 hover:bg-gradient-to-b hover:from-white hover:to-[#f5f9fd]"
                    size="sm"
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    {t.matchPage.jsonCourt} {match.courtNumber}
                  </Button>
                )}
                {match?.courtNumber && (
                  <Button
                    variant="outline"
                    onClick={() => window.open(`/court-vmix/${match.courtNumber}`, "_blank")}
                    className="w-full text-sm shadow-md transition-all duration-200 active:scale-95 hover:bg-gradient-to-b hover:from-white hover:to-[#f5f9fd]"
                    size="sm"
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    {t.matchPage.vmixCourt} {match.courtNumber}
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => window.open(`/api/vmix/${matchId}`, "_blank")}
                  className="w-full text-sm shadow-md transition-all duration-200 active:scale-95 hover:bg-gradient-to-b hover:from-white hover:to-[#f5f9fd]"
                  size="sm"
                >
                  <ExternalLink className="mr-2 h-4 w-4" />
                  {t.matchPage.jsonMatch}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    // Загружаем сохраненные настройки vMix
                    const savedSettings = typeof window !== 'undefined' && window.localStorage ? localStorage.getItem("vmix_settings") : null
                    if (savedSettings) {
                      const settings = JSON.parse(savedSettings)
                      // Формируем URL с параметрами
                      const url = new URL(`${window.location.origin}/vmix/${matchId}`)

                      // Добавляем основные параметры
                      url.searchParams.set("theme", settings.theme || "custom")
                      url.searchParams.set(
                        "showNames",
                        (settings.showNames !== undefined ? settings.showNames : true).toString(),
                      )
                      url.searchParams.set(
                        "showPoints",
                        (settings.showPoints !== undefined ? settings.showPoints : true).toString(),
                      )
                      url.searchParams.set(
                        "showSets",
                        (settings.showSets !== undefined ? settings.showSets : true).toString(),
                      )
                      url.searchParams.set(
                        "showServer",
                        (settings.showServer !== undefined ? settings.showServer : true).toString(),
                      )
                      url.searchParams.set(
                        "showCountry",
                        (settings.showCountry !== undefined ? settings.showCountry : true).toString(),
                      )
                      url.searchParams.set("fontSize", settings.fontSize || "normal")
                      url.searchParams.set(
                        "bgOpacity",
                        (settings.bgOpacity !== undefined ? settings.bgOpacity : 0.5).toString(),
                      )
                      url.searchParams.set("textColor", (settings.textColor || "#ffffff").replace("#", ""))
                      url.searchParams.set("accentColor", (settings.accentColor || "#fbbf24").replace("#", ""))

                      // Добавляем параметры цветов и градиентов
                      if (settings.theme !== "transparent") {
                        url.searchParams.set("namesBgColor", (settings.namesBgColor || "#0369a1").replace("#", ""))
                        url.searchParams.set("countryBgColor", (settings.countryBgColor || "#0369a1").replace("#", ""))
                        url.searchParams.set("serveBgColor", (settings.serveBgColor || "#000000").replace("#", ""))
                        url.searchParams.set("pointsBgColor", (settings.pointsBgColor || "#0369a1").replace("#", ""))
                        url.searchParams.set("setsBgColor", (settings.setsBgColor || "#ffffff").replace("#", ""))
                        url.searchParams.set("setsTextColor", (settings.setsTextColor || "#000000").replace("#", ""))
                        url.searchParams.set(
                          "namesGradient",
                          (settings.namesGradient !== undefined ? settings.namesGradient : false).toString(),
                        )
                        url.searchParams.set(
                          "namesGradientFrom",
                          (settings.namesGradientFrom || "#0369a1").replace("#", ""),
                        )
                        url.searchParams.set("namesGradientTo", (settings.namesGradientTo || "#0284c7").replace("#", ""))
                        url.searchParams.set(
                          "countryGradient",
                          (settings.countryGradient !== undefined ? settings.countryGradient : false).toString(),
                        )
                        url.searchParams.set(
                          "countryGradientFrom",
                          (settings.countryGradientFrom || "#0369a1").replace("#", ""),
                        )
                        url.searchParams.set(
                          "countryGradientTo",
                          (settings.countryGradientTo || "#0284c7").replace("#", ""),
                        )
                        url.searchParams.set(
                          "serveGradient",
                          (settings.serveGradient !== undefined ? settings.serveGradient : false).toString(),
                        )
                        url.searchParams.set(
                          "serveGradientFrom",
                          (settings.serveGradientFrom || "#000000").replace("#", ""),
                        )
                        url.searchParams.set("serveGradientTo", (settings.serveGradientTo || "#1e1e1e").replace("#", ""))
                        url.searchParams.set(
                          "pointsGradient",
                          (settings.pointsGradient !== undefined ? settings.pointsGradient : false).toString(),
                        )
                        url.searchParams.set(
                          "pointsGradientFrom",
                          (settings.pointsGradientFrom || "#0369a1").replace("#", ""),
                        )
                        url.searchParams.set("pointsGradientTo", (settings.pointsGradientTo || "#0284c7").replace("#", ""))
                        url.searchParams.set(
                          "setsGradient",
                          (settings.setsGradient !== undefined ? settings.setsGradient : false).toString(),
                        )
                        url.searchParams.set("setsGradientFrom", (settings.setsGradientFrom || "#ffffff").replace("#", ""))
                        url.searchParams.set("setsGradientTo", (settings.setsGradientTo || "#f0f0f0").replace("#", ""))

                        // Добавляем параметры для индикатора
                        url.searchParams.set("indicatorBgColor", (settings.indicatorBgColor || "#7c2d12").replace("#", ""))
                        url.searchParams.set(
                          "indicatorTextColor",
                          (settings.indicatorTextColor || "#ffffff").replace("#", ""),
                        )
                        url.searchParams.set(
                          "indicatorGradient",
                          (settings.indicatorGradient !== undefined ? settings.indicatorGradient : false).toString(),
                        )
                        url.searchParams.set(
                          "indicatorGradientFrom",
                          (settings.indicatorGradientFrom || "#7c2d12").replace("#", ""),
                        )
                        url.searchParams.set(
                          "indicatorGradientTo",
                          (settings.indicatorGradientTo || "#991b1b").replace("#", ""),
                        )
                      }

                      // Добавляем параметры анимаций
                      url.searchParams.set("animationType", settings.animationType || "fade")
                      url.searchParams.set("animationDuration", (settings.animationDuration || 500).toString())

                      window.open(url.toString(), "_blank")
                    } else {
                      // Если настройки не найдены, открываем страницу без параметров
                      window.open(`/vmix/${matchId}`, "_blank")
                    }
                  }}
                  className="w-full text-sm shadow-md transition-all duration-200 active:scale-95 hover:bg-gradient-to-b hover:from-white hover:to-[#f5f9fd]"
                  size="sm"
                >
                  <ExternalLink className="mr-2 h-4 w-4" />
                  {t.matchPage.vmixMatch}
                </Button>
              </>
            )}
          </div>)
}
