package com.dajjalfamily.autotap

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.view.accessibility.AccessibilityEvent

class AutoTapAccessibilityService : AccessibilityService() {
    companion object {
        @Volatile var active: AutoTapAccessibilityService? = null
            private set
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        active = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) = Unit

    override fun onInterrupt() {
        FloatingControlService.stopFromAccessibility()
    }

    override fun onDestroy() {
        if (active === this) active = null
        FloatingControlService.stopFromAccessibility()
        super.onDestroy()
    }

    fun tapAt(x: Float, y: Float, durationMs: Long, result: (Boolean) -> Unit) {
        val path = Path().apply {
            moveTo(x, y)
            lineTo(x + 0.1f, y + 0.1f)
        }
        val gesture = GestureDescription.Builder()
            .addStroke(GestureDescription.StrokeDescription(path, 0, durationMs.coerceIn(40, 180)))
            .build()

        val accepted = dispatchGesture(gesture, object : GestureResultCallback() {
            override fun onCompleted(gestureDescription: GestureDescription?) = result(true)
            override fun onCancelled(gestureDescription: GestureDescription?) = result(false)
        }, null)
        if (!accepted) result(false)
    }
}
