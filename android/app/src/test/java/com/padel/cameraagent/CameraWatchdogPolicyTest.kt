package com.padel.cameraagent

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CameraWatchdogPolicyTest {
    @Test fun recentFramesAreNotStalled() {
        assertFalse(CameraWatchdogPolicy.isStalled(nowMs = 16_000, lastProgressMs = 10_000))
    }

    @Test fun silenceLongerThanTimeoutIsStalled() {
        assertTrue(CameraWatchdogPolicy.isStalled(nowMs = 16_001, lastProgressMs = 10_000))
    }

    @Test fun restartDelayBacksOffAndCaps() {
        assertEquals(2_000, CameraWatchdogPolicy.restartDelayMs(0))
        assertEquals(4_000, CameraWatchdogPolicy.restartDelayMs(1))
        assertEquals(32_000, CameraWatchdogPolicy.restartDelayMs(4))
        assertEquals(60_000, CameraWatchdogPolicy.restartDelayMs(5))
        assertEquals(60_000, CameraWatchdogPolicy.restartDelayMs(50))
    }
}
