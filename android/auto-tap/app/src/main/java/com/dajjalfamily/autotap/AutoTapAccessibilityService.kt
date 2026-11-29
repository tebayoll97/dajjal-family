package com.dajjalfamily.autotap

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.view.accessibility.AccessibilityEvent
import java.util.ArrayDeque

class AutoTapAccessibilityService : AccessibilityService() {
    private data class TapRequest(
        val x: Float,
        val y: Float,
        val durationMs: Long,
        val result: (Boolean) -> Unit
    )

    private val tapQueue = ArrayDeque<TapRequest>()
    private var dispatching = false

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
        tapQueue.clear()
        dispatching = false
        FloatingControlService.stopFromAccessibility()
    }

    /**
     * Accessibility gesture coordinates are physical screen pixels. Callers must
     * obtain them from View.getLocationOnScreen(), not infer them from window params.
     * Gestures are serialized because dispatchGesture cancels an in-flight gesture
     * when another gesture is dispatched by the same service.
     */
    fun tapAt(x: Float, y: Float, durationMs: Long, result: (Boolean) -> Unit) {
        if (x < 0f || y < 0f || x >= resources.displayMetrics.widthPixels || y >= resources.displayMetrics.heightPixels) {
            result(false)
            return
        }
        tapQueue.addLast(TapRequest(x, y, durationMs.coerceIn(60L, 180L), result))
        dispatchNext()
    }

    private fun dispatchNext() {
        if (dispatching || tapQueue.isEmpty()) return
        val request = tapQueue.removeFirst()
        dispatching = true

        // A short 1px stroke produces a reliable tap-like gesture while avoiding
        // a zero-length Path, which some device implementations handle inconsistently.
        val path = Path().apply {
            moveTo(request.x, request.y)
            lineTo(request.x + 1f, request.y + 1f)
        }
        val gesture = GestureDescription.Builder()
            .addStroke(GestureDescription.StrokeDescription(path, 0L, request.durationMs))
            .build()

        val accepted = runCatching {
            dispatchGesture(gesture, object : GestureResultCallback() {
                override fun onCompleted(gestureDescription: GestureDescription?) {
                    dispatching = false
                    request.result(true)
                    dispatchNext()
                }

                override fun onCancelled(gestureDescription: GestureDescription?) {
                    dispatching = false
                    request.result(false)
                    dispatchNext()
                }
            }, null)
        }.getOrDefault(false)

        if (!accepted) {
            dispatching = false
            request.result(false)
            dispatchNext()
        }
    }

    override fun onDestroy() {
        tapQueue.clear()
        dispatching = false
        if (active === this) active = null
        FloatingControlService.stopFromAccessibility()
        super.onDestroy()
    }
}
