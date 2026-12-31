package expo.modules.calldeskdialer

import android.app.Activity
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/** The few views the native screens need, in the app's dark palette (lib/theme.ts). */
internal object Ui {
  val BACKGROUND = Color.parseColor("#0b1110")
  val FOREGROUND = Color.parseColor("#f2f5f3")
  val MUTED = Color.parseColor("#9aa8a3")
  val GREEN = Color.parseColor("#35d07f")
  val RED = Color.parseColor("#ff6b5e")
  val QUIET = Color.parseColor("#1e2927")

  fun dp(activity: Activity, value: Int): Int = (value * activity.resources.displayMetrics.density).toInt()

  fun column(activity: Activity) = LinearLayout(activity).apply {
    orientation = LinearLayout.VERTICAL
    gravity = Gravity.CENTER_HORIZONTAL or Gravity.BOTTOM
    setBackgroundColor(BACKGROUND)
    fitsSystemWindows = true
    setPadding(dp(activity, 20), dp(activity, 48), dp(activity, 20), dp(activity, 32))
  }

  fun text(activity: Activity, size: Float, color: Int) = TextView(activity).apply {
    textSize = size
    setTextColor(color)
    gravity = Gravity.CENTER
    setPadding(0, dp(activity, 8), 0, dp(activity, 8))
  }

  fun button(activity: Activity, label: String, color: Int, onClick: () -> Unit) = Button(activity).apply {
    text = label
    textSize = 19f
    isAllCaps = false
    setTextColor(if (color == QUIET) FOREGROUND else BACKGROUND)
    background = GradientDrawable().apply {
      setColor(color)
      cornerRadius = dp(activity, 16).toFloat()
    }
    layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(activity, 68))
      .apply { topMargin = dp(activity, 12) }
    setOnClickListener { onClick() }
  }
}
