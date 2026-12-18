package com.padel.cameraagent

/**
 * Сторож камеры внутри приложения (порт из Pitel NDI 2026-11-03): ошибки
 * открытия/конфигурации сессии и тишина камеры раньше не замечались — стрим
 * висел без кадров, пока Magisk-watchdog не ловил 90 с без прогресса SRT.
 * Считаются кадры камеры (capture results), не отправленные в SRT: обрыв
 * сети — не сбой камеры.
 */
object CameraWatchdogPolicy {
    const val CHECK_INTERVAL_MS = 1_000L
    /** Камера молчит дольше — сессия считается упавшей. */
    const val NO_FRAMES_TIMEOUT_MS = 6_000L
    /** Столько без сбоя после старта — счётчик сбоев подряд обнуляется. */
    const val HEALTHY_AFTER_MS = 10_000L
    const val FIRST_RESTART_DELAY_MS = 2_000L
    const val MAX_RESTART_DELAY_MS = 60_000L

    fun isStalled(nowMs: Long, lastProgressMs: Long): Boolean =
        nowMs - lastProgressMs > NO_FRAMES_TIMEOUT_MS

    /** Пауза перед рестримом: 2, 4, 8 … 60 с — камеру не долбим в цикле. */
    fun restartDelayMs(consecutiveFailures: Int): Long =
        (FIRST_RESTART_DELAY_MS shl consecutiveFailures.coerceIn(0, 5)).coerceAtMost(MAX_RESTART_DELAY_MS)
}
