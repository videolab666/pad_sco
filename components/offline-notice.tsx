"use client"

import { useState, useEffect } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Info } from "lucide-react"
import { isSupabaseAvailable } from "@/lib/supabase"
import { useLanguage } from "@/contexts/language-context"

export function OfflineNotice({ compact = false }: { compact?: boolean }) {
  const { language } = useLanguage()
  const [isOffline, setIsOffline] = useState(true)
  const [isChecking, setIsChecking] = useState(true)

  useEffect(() => {
    // Проверяем статус Supabase при монтировании компонента
    const checkSupabase = async () => {
      setIsChecking(true)
      const status = await isSupabaseAvailable()
      setIsOffline(!status)
      setIsChecking(false)
    }

    // Проверяем сразу
    checkSupabase()

    // И периодически проверяем статус
    const interval = setInterval(checkSupabase, 30000)

    return () => clearInterval(interval)
  }, [])

  if (isChecking || !isOffline) return null

  if (compact) return <p role="status" className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{language === "en" ? "No server connection" : language === "uk" ? "Немає з’єднання із сервером" : "Нет соединения с сервером"}</p>

  return (
    <Alert className="bg-amber-50 border-amber-200 mb-4">
      <Info className="h-4 w-4 text-amber-800" />
      <AlertTitle className="text-amber-800">Автономный режим</AlertTitle>
      <AlertDescription className="text-amber-800">
        Приложение работает в автономном режиме. Данные сохраняются только на этом устройстве и будут доступны только в
        этом браузере. Экспорт матча доступен в разделе «Инструменты администратора».
      </AlertDescription>
    </Alert>
  )
}
