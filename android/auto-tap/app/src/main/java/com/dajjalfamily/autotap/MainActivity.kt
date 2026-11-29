package com.dajjalfamily.autotap

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.accessibility.AccessibilityManager
import android.content.Context
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

class MainActivity : Activity() {
    private val prefs by lazy { getSharedPreferences("auto_tap", Context.MODE_PRIVATE) }
    private lateinit var countInput: EditText
    private lateinit var intervalInput: EditText
    private lateinit var status: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(9, 10, 16)
        window.navigationBarColor = Color.rgb(9, 10, 16)
        consumeConfig(intent?.data)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(22), dp(26), dp(22), dp(24))
            setBackgroundColor(Color.rgb(9, 10, 16))
        }
        val scroll = ScrollView(this).apply { addView(root) }

        root.addView(label("DAJJAL FAMILY  /  FIELD TOOL", 12, Color.rgb(89, 178, 255)))
        root.addView(label("AUTO TAP", 34, Color.WHITE, true))
        root.addView(label("FLOATING CONTROL SYSTEM", 11, Color.rgb(150, 158, 177)))
        root.addView(space(22))
        root.addView(label("MACRO CONFIGURATION", 12, Color.rgb(89, 178, 255), true))
        countInput = field("Jumlah tap (0 = tanpa batas)", prefs.getInt("count", 100).toString())
        intervalInput = field("Interval (ms) · minimum 250", prefs.getLong("interval", 1000L).toString())
        root.addView(countInput)
        root.addView(space(10))
        root.addView(intervalInput)
        root.addView(space(14))

        val save = action("SAVE CONFIGURATION") { saveConfig() }
        root.addView(save)
        root.addView(space(10))
        root.addView(action("1  ·  IZINKAN FLOATING OVERLAY") {
            if (!Settings.canDrawOverlays(this)) {
                startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
            } else refreshStatus()
        })
        root.addView(space(10))
        root.addView(action("2  ·  AKTIFKAN ACCESSIBILITY") {
            startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        })
        root.addView(space(10))
        root.addView(action("3  ·  TAMPILKAN FLOATING CONTROL") {
            saveConfig()
            if (!Settings.canDrawOverlays(this)) {
                status.text = "Aktifkan izin Display over other apps terlebih dahulu."
            } else if (!isAccessibilityEnabled()) {
                status.text = "Aktifkan DAJJAL FAMILY Auto Tap di Accessibility terlebih dahulu."
            } else {
                val service = Intent(this, FloatingControlService::class.java)
                startForegroundService(service)
                status.text = "Floating control dimulai. Buka Darkwar dan geser target."
            }
        })
        root.addView(space(18))
        status = label("", 13, Color.rgb(180, 190, 208))
        root.addView(status)
        root.addView(space(24))
        root.addView(label("Gunakan hanya pada layar dan game yang kamu kendalikan. Makro berhenti saat batas tap tercapai atau ketika Stop ditekan.", 12, Color.rgb(150, 158, 177)))
        root.addView(space(16))
        root.addView(label("dajjalfamily.com", 12, Color.rgb(89, 178, 255), true).apply { gravity = Gravity.END })
        setContentView(scroll)
        refreshStatus()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        consumeConfig(intent.data)
        if (::countInput.isInitialized) {
            countInput.setText(prefs.getInt("count", 100).toString())
            intervalInput.setText(prefs.getLong("interval", 1000L).toString())
        }
    }

    private fun consumeConfig(uri: Uri?) {
        if (uri?.scheme != "dajjalautotap" || uri.host != "configure") return
        val count = uri.getQueryParameter("count")?.toIntOrNull()?.coerceIn(0, 10000) ?: 100
        val interval = uri.getQueryParameter("interval")?.toLongOrNull()?.coerceIn(250, 60000) ?: 1000L
        prefs.edit().putInt("count", count).putLong("interval", interval).apply()
    }

    private fun saveConfig() {
        val count = countInput.text.toString().toIntOrNull()?.coerceIn(0, 10000) ?: 100
        val interval = intervalInput.text.toString().toLongOrNull()?.coerceIn(250, 60000) ?: 1000L
        prefs.edit().putInt("count", count).putLong("interval", interval).apply()
        countInput.setText(count.toString())
        intervalInput.setText(interval.toString())
        status.text = "Konfigurasi tersimpan di perangkat."
    }

    private fun isAccessibilityEnabled(): Boolean {
        val manager = getSystemService(ACCESSIBILITY_SERVICE) as AccessibilityManager
        return manager.getEnabledAccessibilityServiceList(android.accessibilityservice.AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
            .any { it.resolveInfo.serviceInfo.packageName == packageName && it.resolveInfo.serviceInfo.name.endsWith("AutoTapAccessibilityService") }
    }

    private fun refreshStatus() {
        if (!::status.isInitialized) return
        val overlay = Settings.canDrawOverlays(this)
        val accessibility = isAccessibilityEnabled()
        status.text = "Overlay: ${if (overlay) "READY" else "NEEDS PERMISSION"}  ·  Accessibility: ${if (accessibility) "READY" else "NEEDS SETUP"}"
    }

    private fun label(text: String, size: Int, color: Int, bold: Boolean = false) =
        TextView(this).apply {
            this.text = text
            textSize = size.toFloat()
            setTextColor(color)
            if (bold) setTypeface(typeface, android.graphics.Typeface.BOLD)
            setPadding(0, dp(5), 0, dp(5))
        }

    private fun field(hintText: String, value: String) = EditText(this).apply {
        hint = hintText
        setText(value)
        setTextColor(Color.WHITE)
        setHintTextColor(Color.rgb(130, 140, 158))
        textSize = 16f
        setSingleLine(true)
        setPadding(dp(14), dp(12), dp(14), dp(12))
        setBackgroundColor(Color.rgb(28, 32, 43))
        inputType = android.text.InputType.TYPE_CLASS_NUMBER
    }

    private fun action(text: String, run: () -> Unit) = Button(this).apply {
        this.text = text
        isAllCaps = false
        setTextColor(Color.WHITE)
        setBackgroundColor(Color.rgb(39, 91, 150))
        setOnClickListener { run() }
    }

    private fun space(height: Int) = View(this).apply { layoutParams = LinearLayout.LayoutParams(1, dp(height)) }
    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
}
