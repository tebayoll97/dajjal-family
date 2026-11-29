package com.dajjalfamily.autotap

import android.app.AlertDialog
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.text.InputType
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.WindowManager.LayoutParams
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView

class FloatingControlService : Service() {
    private data class OverlayEntry(val view: View, val params: LayoutParams)

    private inner class EyeController(
        val id: Int,
        val marker: TextView,
        val panel: LinearLayout,
        val markerParams: LayoutParams,
        val panelParams: LayoutParams,
        val status: TextView,
        val counter: TextView,
        var sequenceMs: MutableList<Long>
    ) {
        var x = 0f
        var y = 0f
        var targetReady = false
        var running = false
        var tapCount = 0
        var sequenceIndex = 0
        lateinit var tick: Runnable
    }

    companion object {
        private var current: FloatingControlService? = null
        fun stopFromAccessibility() { current?.stopAllEyes("ACCESSIBILITY INTERRUPTED") }
    }

    private lateinit var windowManager: WindowManager
    private lateinit var bubble: TextView
    private lateinit var masterPanel: LinearLayout
    private lateinit var masterStatus: TextView
    private lateinit var bubbleParams: LayoutParams
    private lateinit var masterParams: LayoutParams
    private val handler = Handler(Looper.getMainLooper())
    private val eyes = mutableListOf<EyeController>()
    private val overlayEntries = mutableListOf<OverlayEntry>()
    private var destroyed = false
    private var masterExpanded = true
    private var nextEyeId = 1
    private var countLimit = 100

    override fun onCreate() {
        super.onCreate()
        current = this
        startForeground(77, notification())
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        val prefs = getSharedPreferences("auto_tap", Context.MODE_PRIVATE)
        countLimit = prefs.getInt("count", 100).coerceIn(0, 10000)
        createBubble()
        createMasterPanel()
        addEye()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int = START_STICKY

    private fun overlayParams(width: Int, height: Int) = LayoutParams(
        width, height,
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) LayoutParams.TYPE_APPLICATION_OVERLAY else LayoutParams.TYPE_PHONE,
        LayoutParams.FLAG_NOT_FOCUSABLE or LayoutParams.FLAG_LAYOUT_IN_SCREEN,
        PixelFormat.TRANSLUCENT
    ).apply { gravity = Gravity.TOP or Gravity.START }

    private fun registerOverlay(view: View, params: LayoutParams) {
        overlayEntries.add(OverlayEntry(view, params))
        windowManager.addView(view, params)
    }

    private fun createBubble() {
        bubble = TextView(this).apply {
            text = "DF"
            textSize = 14f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(Color.rgb(122, 31, 53), Color.rgb(20, 42, 72))).apply {
                cornerRadius = dp(18).toFloat()
                setStroke(dp(1), Color.rgb(91, 174, 255))
            }
            setOnTouchListener(dragListener { view, dx, dy ->
                bubbleParams.x += dx.toInt()
                bubbleParams.y += dy.toInt()
                windowManager.updateViewLayout(view, bubbleParams)
            })
        }
        bubbleParams = overlayParams(dp(54), dp(54)).apply { x = dp(16); y = dp(240) }
        registerOverlay(bubble, bubbleParams)
    }

    private fun createMasterPanel() {
        masterPanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(10))
            background = GradientDrawable().apply {
                setColor(Color.rgb(15, 18, 27))
                cornerRadius = dp(16).toFloat()
                setStroke(dp(1), Color.rgb(49, 83, 119))
            }
        }
        val header = text("DAJJAL FAMILY  /  MULTI-EYE  ⋮⋮", 11, Color.rgb(91, 174, 255), true)
        header.setOnTouchListener(dragListener { _, dx, dy ->
            masterParams.x += dx.toInt()
            masterParams.y += dy.toInt()
            if (masterPanel.parent != null) windowManager.updateViewLayout(masterPanel, masterParams)
        })
        masterPanel.addView(header)
        masterStatus = text("EYES: 0 ACTIVE", 12, Color.WHITE, true)
        masterPanel.addView(masterStatus)
        masterPanel.addView(action("+ ADD EYE  (MAX 8)", Color.rgb(30, 78, 126)) { addEye() })
        masterPanel.addView(action("STOP ALL EYES", Color.rgb(139, 43, 55)) { stopAllEyes("STOPPED BY MASTER") })
        masterPanel.addView(action("HIDE MASTER PANEL", Color.rgb(43, 50, 65)) { toggleMasterPanel() })
        masterPanel.addView(action("EXIT FLOATING CONTROL", Color.rgb(54, 34, 42)) { stopSelf() })
        masterPanel.addView(text("Each eye has its own target and interval sequence.", 10, Color.LTGRAY))
        masterPanel.addView(text("dajjalfamily.com", 10, Color.rgb(91, 174, 255)).apply { gravity = Gravity.END })
        masterParams = overlayParams(dp(246), LayoutParams.WRAP_CONTENT).apply { x = dp(12); y = dp(305) }
        registerOverlay(masterPanel, masterParams)
    }

    private fun addEye() {
        if (eyes.size >= 8) {
            masterStatus.text = "MAXIMUM 8 EYES"
            return
        }
        val id = nextEyeId++
        val prefs = getSharedPreferences("auto_tap", Context.MODE_PRIVATE)
        val defaultInterval = prefs.getLong("interval", 1000L).coerceIn(250L, 60000L)
        val sequence = prefs.getString("eye_${id}_sequence", "$defaultInterval,3000")
            .orEmpty().split(",").mapNotNull { it.trim().toLongOrNull() }
            .filter { it in 250L..60000L }.take(20).toMutableList()
            .ifEmpty { mutableListOf(1000L) }

        val marker = TextView(this).apply {
            text = "◎"
            textSize = 36f
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                setColor(Color.argb(220, 120, 28, 47))
                cornerRadius = dp(28).toFloat()
                setStroke(dp(2), Color.rgb(91, 174, 255))
            }
        }
        val markerParams = overlayParams(dp(56), dp(56)).apply {
            x = dp(170)
            y = dp(490 + ((id - 1) % 4) * 64)
        }

        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12), dp(9), dp(12), dp(9))
            background = GradientDrawable().apply {
                setColor(Color.rgb(15, 18, 27))
                cornerRadius = dp(14).toFloat()
                setStroke(dp(1), Color.rgb(49, 83, 119))
            }
        }
        val header = text("EYE $id  /  DRAG TO MOVE  ⋮⋮", 11, Color.rgb(91, 174, 255), true)
        val status = text("TARGET NOT SET", 11, Color.WHITE, true)
        val counter = text("TAPS: 0  ·  SEQUENCE: ${sequence.joinToString(" → ")} ms", 10, Color.LTGRAY)
        header.setOnTouchListener(dragListener { _, dx, dy ->
            val p = eyeById(id) ?: return@dragListener
            p.panelParams.x += dx.toInt()
            p.panelParams.y += dy.toInt()
            if (p.panel.parent != null) windowManager.updateViewLayout(p.panel, p.panelParams)
        })
        panel.addView(header)
        panel.addView(status)
        panel.addView(counter)
        panel.addView(action("START EYE $id", Color.rgb(26, 112, 78)) { startEye(id) })
        panel.addView(action("STOP EYE $id", Color.rgb(139, 43, 55)) { stopEye(id) })
        panel.addView(action("EDIT INTERVAL SEQUENCE", Color.rgb(30, 78, 126)) { editSequence(id) })
        panel.addView(action("REMOVE EYE", Color.rgb(54, 34, 42)) { removeEye(id) })
        panel.addView(text("dajjalfamily.com", 9, Color.rgb(91, 174, 255)).apply { gravity = Gravity.END })
        val panelParams = overlayParams(dp(242), LayoutParams.WRAP_CONTENT).apply {
            x = dp(12)
            y = dp(380 + ((id - 1) % 3) * 180)
        }

        val eye = EyeController(id, marker, panel, markerParams, panelParams, status, counter, sequence)
        eye.tick = Runnable { performEyeTap(id) }
        marker.setOnTouchListener(dragListener { view, dx, dy ->
            markerParams.x += dx.toInt()
            markerParams.y += dy.toInt()
            windowManager.updateViewLayout(view, markerParams)
            updateTargetFromView(eye)
        })
        eyes.add(eye)
        registerOverlay(marker, markerParams)
        registerOverlay(panel, panelParams)
        refreshMasterStatus()
    }

    private fun updateTargetFromView(eye: EyeController) {
        val location = IntArray(2)
        eye.marker.getLocationOnScreen(location)
        eye.x = location[0] + eye.marker.width / 2f
        eye.y = location[1] + eye.marker.height / 2f
        eye.targetReady = true
        eye.status.text = "TARGET READY  ·  ${eye.x.toInt()}, ${eye.y.toInt()} px"
    }

    private fun eyeById(id: Int) = eyes.firstOrNull { it.id == id }

    private fun editSequence(id: Int) {
        val eye = eyeById(id) ?: return
        val input = EditText(this).apply {
            setText(eye.sequenceMs.joinToString(","))
            hint = "1000,3000,5000"
            inputType = InputType.TYPE_CLASS_TEXT
            minLines = 2
            maxLines = 4
            setPadding(dp(12), dp(10), dp(12), dp(10))
        }
        val dialog = AlertDialog.Builder(this)
            .setTitle("EYE $id · INTERVAL SEQUENCE")
            .setMessage("Enter delays in milliseconds, separated by commas. Each delay is used before the next tap; the sequence repeats until STOP.")
            .setView(input)
            .setNegativeButton("CANCEL", null)
            .setPositiveButton("SAVE", null)
            .create()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            dialog.window?.setType(LayoutParams.TYPE_APPLICATION_OVERLAY)
        }
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val values = input.text.toString().split(",").map { it.trim().toLongOrNull() }
                val valid = values.isNotEmpty() && values.size <= 20 && values.all { it != null && it in 250L..60000L }
                if (!valid) {
                    input.error = "Use 1–20 values, each 250–60000 ms"
                    return@setOnClickListener
                }
                eye.sequenceMs = values.filterNotNull().toMutableList()
                eye.sequenceIndex = 0
                getSharedPreferences("auto_tap", Context.MODE_PRIVATE).edit()
                    .putString("eye_${id}_sequence", eye.sequenceMs.joinToString(",")).apply()
                updateEyeCounter(eye)
                dialog.dismiss()
            }
        }
        dialog.show()
        dialog.window?.setLayout(dp(300), LayoutParams.WRAP_CONTENT)
    }

    private fun updateEyeCounter(eye: EyeController) {
        eye.counter.text = "TAPS: ${eye.tapCount}  ·  ${eye.sequenceMs.joinToString(" → ")} ms"
    }

    private fun startEye(id: Int) {
        val eye = eyeById(id) ?: return
        if (eye.running) return
        if (!eye.targetReady) {
            eye.status.text = "DRAG THIS EYE TO ITS TARGET FIRST"
            return
        }
        if (AutoTapAccessibilityService.active == null) {
            eye.status.text = "ACCESSIBILITY SERVICE NOT READY"
            return
        }
        eye.tapCount = 0
        eye.sequenceIndex = 0
        eye.running = true
        eye.status.text = "RUNNING"
        refreshMasterStatus()
        performEyeTap(id)
    }

    private fun performEyeTap(id: Int) {
        val eye = eyeById(id) ?: return
        if (!eye.running || destroyed) return
        val service = AutoTapAccessibilityService.active
        if (service == null) {
            stopEye(id, "ACCESSIBILITY DISCONNECTED")
            return
        }

        // Re-read the marker's actual on-screen location after layout/inset changes.
        updateTargetFromView(eye)
        val x = eye.x
        val y = eye.y
        hideAllOverlays()
        val restoreGuard = Runnable { restoreAllOverlays() }
        handler.postDelayed(restoreGuard, 1500L)
        service.tapAt(x, y, 100L) { completed ->
            handler.removeCallbacks(restoreGuard)
            restoreAllOverlays()
            val currentEye = eyeById(id) ?: return@tapAt
            if (!currentEye.running || destroyed) return@tapAt
            if (!completed) {
                stopEye(id, "GESTURE FAILED · CHECK TARGET / ACCESSIBILITY")
                return@tapAt
            }
            currentEye.tapCount++
            if (countLimit > 0 && currentEye.tapCount >= countLimit) {
                stopEye(id, "COMPLETED")
                return@tapAt
            }
            val delay = currentEye.sequenceMs[currentEye.sequenceIndex.coerceIn(0, currentEye.sequenceMs.lastIndex)]
            currentEye.sequenceIndex = (currentEye.sequenceIndex + 1) % currentEye.sequenceMs.size
            currentEye.status.text = "RUNNING  ·  NEXT IN ${delay}ms"
            updateEyeCounter(currentEye)
            handler.postDelayed(currentEye.tick, delay)
        }
    }

    private fun hideAllOverlays() {
        overlayEntries.forEach { entry ->
            if (entry.view.parent != null) runCatching { windowManager.removeView(entry.view) }
        }
    }

    private fun restoreAllOverlays() {
        if (destroyed) return
        overlayEntries.forEach { entry ->
            if (entry.view.parent == null) runCatching { windowManager.addView(entry.view, entry.params) }
        }
    }

    private fun stopEye(id: Int, reason: String = "STOPPED") {
        val eye = eyeById(id) ?: return
        eye.running = false
        handler.removeCallbacks(eye.tick)
        eye.status.text = "$reason  ·  ${eye.tapCount} TAPS"
        refreshMasterStatus()
    }

    private fun stopAllEyes(reason: String) {
        eyes.toList().forEach { stopEye(it.id, reason) }
        refreshMasterStatus()
    }

    private fun removeEye(id: Int) {
        val eye = eyeById(id) ?: return
        stopEye(id, "REMOVED")
        listOf(eye.marker, eye.panel).forEach { view ->
            overlayEntries.removeAll { it.view === view }
            if (view.parent != null) runCatching { windowManager.removeView(view) }
        }
        eyes.remove(eye)
        refreshMasterStatus()
    }

    private fun refreshMasterStatus() {
        if (!::masterStatus.isInitialized) return
        val active = eyes.count { it.running }
        masterStatus.text = "EYES: ${eyes.size}  ·  ACTIVE: $active"
    }

    private fun toggleMasterPanel() {
        masterExpanded = !masterExpanded
        if (masterExpanded) {
            if (masterPanel.parent == null) windowManager.addView(masterPanel, masterParams)
        } else if (masterPanel.parent != null) {
            windowManager.removeView(masterPanel)
        }
    }

    private fun notification(): Notification {
        val manager = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        val channelId = "auto_tap_controls"
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(NotificationChannel(channelId, "Auto Tap controls", NotificationManager.IMPORTANCE_LOW))
        }
        return if (Build.VERSION.SDK_INT >= 26) {
            Notification.Builder(this, channelId)
                .setContentTitle("DAJJAL FAMILY Multi-Eye")
                .setContentText("Floating eye controllers are active. Use STOP ALL to end all macros.")
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setOngoing(true)
                .build()
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
                .setContentTitle("DAJJAL FAMILY Multi-Eye")
                .setContentText("Floating eye controllers are active.")
                .setSmallIcon(android.R.drawable.ic_media_play)
                .build()
        }
    }

    private fun action(label: String, color: Int, run: () -> Unit) = TextView(this).apply {
        text = label
        textSize = 11f
        gravity = Gravity.CENTER
        setTextColor(Color.WHITE)
        setPadding(dp(4), dp(9), dp(4), dp(9))
        background = GradientDrawable().apply {
            setColor(color)
            cornerRadius = dp(9).toFloat()
            setStroke(dp(1), Color.argb(110, 91, 174, 255))
        }
        setOnClickListener { run() }
        val params = LinearLayout.LayoutParams(-1, dp(38))
        params.topMargin = dp(6)
        layoutParams = params
    }

    private fun text(value: String, size: Int, color: Int, bold: Boolean = false) = TextView(this).apply {
        text = value
        textSize = size.toFloat()
        setTextColor(color)
        if (bold) setTypeface(typeface, android.graphics.Typeface.BOLD)
        setPadding(0, dp(3), 0, dp(3))
    }

    private fun dragListener(move: (View, Float, Float) -> Unit) = object : View.OnTouchListener {
        private var downX = 0f
        private var downY = 0f
        private var startX = 0f
        private var startY = 0f
        override fun onTouch(view: View, event: MotionEvent): Boolean {
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    downX = event.rawX
                    downY = event.rawY
                    startX = event.rawX
                    startY = event.rawY
                    return true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = event.rawX - startX
                    val dy = event.rawY - startY
                    move(view, dx, dy)
                    startX = event.rawX
                    startY = event.rawY
                    return true
                }
                MotionEvent.ACTION_UP -> {
                    if (view === bubble && kotlin.math.abs(event.rawX - downX) < dp(6) && kotlin.math.abs(event.rawY - downY) < dp(6)) {
                        toggleMasterPanel()
                    }
                    return true
                }
            }
            return false
        }
    }

    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

    override fun onDestroy() {
        destroyed = true
        eyes.toList().forEach { stopEye(it.id, "SERVICE EXITED") }
        overlayEntries.forEach { entry ->
            if (entry.view.parent != null) runCatching { windowManager.removeView(entry.view) }
        }
        overlayEntries.clear()
        eyes.clear()
        if (current === this) current = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
