package expo.modules.calldeskdialer

import android.app.Activity
import android.app.KeyguardManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView

/**
 * Native, so a ringing phone never waits for JavaScript to load. On a locked phone the call stays on
 * this screen, which keeps the lead list private; on an unlocked phone it hands over to the app's
 * call screen.
 */
class IncomingCallActivity : Activity() {
  private lateinit var number: TextView
  private lateinit var status: TextView
  private lateinit var answer: Button
  private lateinit var end: Button
  private lateinit var mute: Button
  private lateinit var speaker: Button
  private lateinit var open: Button
  private var handedOver = false

  private val listener: (Map<String, Any?>) -> Unit = { render() }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    showOverLockScreen()

    number = Ui.text(this, 32f, Ui.FOREGROUND)
    status = Ui.text(this, 17f, Ui.MUTED)
    answer = Ui.button(this, "Answer", Ui.GREEN) { CallRegistry.answer() }
    mute = Ui.button(this, "Mute", Ui.QUIET) { CallRegistry.setMuted(!CallRegistry.isMuted()) }
    speaker = Ui.button(this, "Speaker", Ui.QUIET) { CallRegistry.setSpeaker(!CallRegistry.isSpeaker()) }
    open = Ui.button(this, "Unlock for keypad and lead", Ui.QUIET) { unlockAndOpen() }
    end = Ui.button(this, "Decline", Ui.RED) { CallRegistry.hangUp() }

    setContentView(Ui.column(this).apply {
      listOf<View>(number, status, answer, mute, speaker, open, end).forEach { addView(it) }
    })
    handle(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    handle(intent)
  }

  override fun onStart() {
    super.onStart()
    CallRegistry.addListener(listener)
    render()
  }

  override fun onStop() {
    CallRegistry.removeListener(listener)
    super.onStop()
  }

  private fun handle(intent: Intent) {
    when (intent.action) {
      ACTION_ANSWER -> CallRegistry.answer()
      ACTION_OPEN -> if (!locked()) return openApp()
    }
    // Do not answer again if Android recreates the screen.
    intent.action = null
    render()
  }

  private fun render() {
    val call = CallRegistry.currentSnapshot() ?: return finish()
    val state = call["state"] as String
    if (state == "disconnected") return finish()
    val ringing = state == "ringing"
    // Answered on an unlocked phone: the app's own call screen takes over.
    if (!ringing && call["direction"] == "incoming" && !locked()) return openApp()

    number.text = call["number"] as String
    status.text = when (state) {
      "ringing" -> "Incoming call"
      "holding" -> "On hold"
      "dialing" -> "Calling"
      else -> "On call"
    }
    answer.visibility = if (ringing) View.VISIBLE else View.GONE
    listOf(mute, speaker, open).forEach { it.visibility = if (ringing) View.GONE else View.VISIBLE }
    mute.text = if (CallRegistry.isMuted()) "Unmute" else "Mute"
    speaker.text = if (CallRegistry.isSpeaker()) "Speaker off" else "Speaker"
    end.text = if (ringing) "Decline" else "End call"
  }

  private fun locked(): Boolean = getSystemService(KeyguardManager::class.java).isKeyguardLocked

  private fun unlockAndOpen() {
    getSystemService(KeyguardManager::class.java).requestDismissKeyguard(
      this,
      object : KeyguardManager.KeyguardDismissCallback() {
        override fun onDismissSucceeded() = openApp()
      }
    )
  }

  private fun openApp() {
    if (handedOver) return
    handedOver = true
    // app.json's scheme is the package name's last part.
    val scheme = packageName.substringAfterLast('.')
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("$scheme:///call"))
      .setPackage(packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    runCatching { startActivity(intent) }
      .onSuccess { finish() }
      .onFailure { handedOver = false }
  }

  @Suppress("DEPRECATION")
  private fun showOverLockScreen() {
    if (Build.VERSION.SDK_INT >= 27) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    }
  }

  companion object {
    const val ACTION_ANSWER = "expo.modules.calldeskdialer.ANSWER"
    const val ACTION_OPEN = "expo.modules.calldeskdialer.OPEN"
  }
}
