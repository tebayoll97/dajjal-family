package com.dajjalfamily.autotap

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
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView

class FloatingControlService : Service() {
    companion object {
        private var current: FloatingControlService? = null
        fun stopFromAccessibility() { current?.stopMacro() }
    }

    private lateinit var windowManager: WindowManager
    private lateinit var bubble: TextView
    private lateinit var panel: LinearLayout
    private lateinit var target: TextView
    private lateinit var bubbleParams: WindowManager.LayoutParams
    private lateinit var panelParams: WindowManager.LayoutParams
    private lateinit var targetParams: WindowManager.LayoutParams
    private lateinit var status: TextView
    private val handler = Handler(Looper.getMainLooper())
    private var running = false
    private var destroyed = false
    private var expanded = false
    private var tapCount = 0
    private var targetX = 0f
    private var targetY = 0f
    private var targetReady = false
    private var countLimit = 100
    private var intervalMs = 1000L

    override fun onCreate() {
        super.onCreate()
        current = this
        startForeground(77, notification())
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        val prefs = getSharedPreferences("auto_tap", Context.MODE_PRIVATE)
        countLimit = prefs.getInt("count", 100)
        intervalMs = prefs.getLong("interval", 1000L).coerceIn(250, 60000)
        createBubble()
        createPanel()
        createTarget()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int = START_STICKY

    private fun overlayParams(width: Int, height: Int, gravity: Int = Gravity.TOP or Gravity.START) =
        WindowManager.LayoutParams(
            width, height,
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY else WindowManager.LayoutParams.TYPE_PHONE,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply { this.gravity = gravity }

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
            setOnClickListener { togglePanel() }
            setOnTouchListener(dragListener { view, dx, dy ->
                bubbleParams.x += dx.toInt(); bubbleParams.y += dy.toInt()
                windowManager.updateViewLayout(view, bubbleParams)
            })
        }
        bubbleParams = overlayParams(dp(54), dp(54)).apply { x = dp(16); y = dp(240) }
        windowManager.addView(bubble, bubbleParams)
    }

    private fun createPanel() {
        panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(10))
            background = GradientDrawable().apply {
                setColor(Color.rgb(15, 18, 27))
                cornerRadius = dp(16).toFloat()
                setStroke(dp(1), Color.rgb(49, 83, 119))
            }
        }
        val panelHeader = text("DAJJAL FAMILY  /  AUTO TAP  ⋮⋮", 11, Color.rgb(91, 174, 255), true)
        panelHeader.setOnTouchListener(dragListener { _, dx, dy ->
            panelParams.x += dx.toInt(); panelParams.y += dy.toInt()
            if (panel.parent != null) windowManager.updateViewLayout(panel, panelParams)
        })
        panel.addView(panelHeader)
        status = text("TARGET NOT SET", 13, Color.WHITE, true)
        panel.addView(status)
        panel.addView(text("Tap: 0 / ${if (countLimit == 0) "∞" else countLimit}   ·   ${intervalMs}ms", 12, Color.LTGRAY).apply { tag = "counter" })
        panel.addView(action("START", Color.rgb(26, 112, 78)) { startMacro() })
        panel.addView(action("STOP", Color.rgb(139, 43, 55)) { stopMacro() })
        panel.addView(action("HIDE PANEL", Color.rgb(43, 50, 65)) { togglePanel() })
        panel.addView(action("EXIT FLOATING CONTROL", Color.rgb(54, 34, 42)) { stopSelf() })
        panel.addView(text("dajjalfamily.com", 10, Color.rgb(91, 174, 255)).apply { gravity = Gravity.END })
        panelParams = overlayParams(dp(224), WindowManager.LayoutParams.WRAP_CONTENT).apply {
            x = dp(12); y = dp(305)
        }
    }

    private fun createTarget() {
        target = TextView(this).apply {
            text = "◎"
            textSize = 36f
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                setColor(Color.argb(205, 120, 28, 47))
                cornerRadius = dp(28).toFloat()
                setStroke(dp(2), Color.rgb(91, 174, 255))
            }
            setOnTouchListener(dragListener { view, dx, dy ->
                targetParams.x += dx.toInt(); targetParams.y += dy.toInt()
                targetReady = true
                targetX = targetParams.x + dp(28).toFloat()
                targetY = targetParams.y + dp(28).toFloat()
                windowManager.updateViewLayout(view, targetParams)
                status.text = "TARGET READY  ·  ${targetX.toInt()}, ${targetY.toInt()}"
            })
        }
        targetParams = overlayParams(dp(56), dp(56)).apply { x = dp(170); y = dp(500) }
        windowManager.addView(target, targetParams)
    }

    private fun togglePanel() {
        expanded = !expanded
        if (expanded) {
            if (panel.parent == null) windowManager.addView(panel, panelParams)
        } else if (panel.parent != null) windowManager.removeView(panel)
    }

    private fun startMacro() {
        if (running) return
        if (!targetReady) {
            status.text = "DRAG TARGET TO HELP BUTTON FIRST"
            if (!expanded) togglePanel()
            return
        }
        if (AutoTapAccessibilityService.active == null) {
            status.text = "ACCESSIBILITY SERVICE NOT READY"
            return
        }
        tapCount = 0
        running = true
        status.text = "RUNNING  ·  TAP 0"
        performNextTap()
    }

    private fun performNextTap() {
        if (!running) return
        if (countLimit > 0 && tapCount >= countLimit) {
            stopMacro()
            status.text = "COMPLETED  ·  $tapCount TAPS"
            return
        }
        val service = AutoTapAccessibilityService.active
        if (service == null) {
            stopMacro()
            status.text = "ACCESSIBILITY DISCONNECTED"
            return
        }
        if (target.parent != null) windowManager.removeView(target)
        service.tapAt(targetX, targetY, 70L) { completed ->
            if (!destroyed && target.parent == null) runCatching { windowManager.addView(target, targetParams) }
            if (!running || destroyed) return@tapAt
            if (!completed) {
                stopMacro()
                status.text = "GESTURE FAILED  ·  STOPPED"
                return@tapAt
            }
            tapCount++
            status.text = "RUNNING  ·  TAP $tapCount"
            panel.findViewWithTag<TextView>("counter")?.text =
                "Tap: $tapCount / ${if (countLimit == 0) "∞" else countLimit}   ·   ${intervalMs}ms"
            if (countLimit == 0 || tapCount < countLimit) {
                handler.postDelayed({ performNextTap() }, intervalMs)
            } else {
                stopMacro()
                status.text = "COMPLETED  ·  $tapCount TAPS"
            }
        }
    }

    private fun stopMacro() {
        running = false
        handler.removeCallbacksAndMessages(null)
        if (!destroyed && ::target.isInitialized && target.parent == null) runCatching { windowManager.addView(target, targetParams) }
        if (::status.isInitialized) status.text = "STOPPED  ·  $tapCount TAPS"
    }

    private fun notification(): Notification {
        val manager = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        val channelId = "auto_tap_controls"
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(NotificationChannel(channelId, "Auto Tap controls", NotificationManager.IMPORTANCE_LOW))
        }
        return if (Build.VERSION.SDK_INT >= 26) {
            Notification.Builder(this, channelId)
                .setContentTitle("DAJJAL FAMILY Auto Tap")
                .setContentText("Floating controls are active. Tap STOP to end the macro.")
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setOngoing(true)
                .build()
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
                .setContentTitle("DAJJAL FAMILY Auto Tap")
                .setContentText("Floating controls are active.")
                .setSmallIcon(android.R.drawable.ic_media_play)
                .build()
        }
    }

    private fun action(label: String, color: Int, run: () -> Unit) = TextView(this).apply {
        text = label
        textSize = 13f
        gravity = Gravity.CENTER
        setTextColor(Color.WHITE)
        setPadding(0, dp(11), 0, dp(11))
        background = GradientDrawable().apply {
            setColor(color)
            cornerRadius = dp(10).toFloat()
            setStroke(dp(1), Color.argb(110, 91, 174, 255))
        }
        setOnClickListener { run() }
        val params = LinearLayout.LayoutParams(-1, dp(42))
        params.topMargin = dp(8)
        layoutParams = params
    }

    private fun text(value: String, size: Int, color: Int, bold: Boolean = false) = TextView(this).apply {
        text = value
        textSize = size.toFloat()
        setTextColor(color)
        if (bold) setTypeface(typeface, android.graphics.Typeface.BOLD)
        setPadding(0, dp(4), 0, dp(4))
    }

    private fun dragListener(move: (View, Float, Float) -> Unit) = object : View.OnTouchListener {
        private var downX = 0f
        private var downY = 0f
        private var startX = 0f
        private var startY = 0f
        override fun onTouch(view: View, event: MotionEvent): Boolean {
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    downX = event.rawX; downY = event.rawY
                    startX = event.rawX; startY = event.rawY
                    return true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = event.rawX - startX; val dy = event.rawY - startY
                    move(view, dx, dy)
                    startX = event.rawX; startY = event.rawY
                    return true
                }
                MotionEvent.ACTION_UP -> {
                    if (kotlin.math.abs(event.rawX - downX) < dp(6) && kotlin.math.abs(event.rawY - downY) < dp(6) && view === bubble) togglePanel()
                    return true
                }
            }
            return false
        }
    }

    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

    override fun onDestroy() {
        destroyed = true
        stopMacro()
        listOf(bubble, panel, target).forEach { view ->
            if (view.parent != null) runCatching { windowManager.removeView(view) }
        }
        if (current === this) current = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
