package expo.modules.calldeskdialer

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.telecom.TelecomManager
import android.text.InputType
import android.widget.EditText
import android.widget.Toast

/**
 * What Android opens for "dial this number" while CallDesk is the phone app. Native and with no
 * JavaScript, so emergency and any other number can always be typed and called.
 */
class DialPadActivity : Activity() {
  private lateinit var field: EditText

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    field = EditText(this).apply {
      inputType = InputType.TYPE_CLASS_PHONE
      textSize = 32f
      setTextColor(Ui.FOREGROUND)
      setHintTextColor(Ui.MUTED)
      hint = "Number"
    }
    setContentView(Ui.column(this).apply {
      addView(field)
      addView(Ui.button(this@DialPadActivity, "Call", Ui.GREEN) { call() })
    })
    fill(intent)
    field.requestFocus()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    fill(intent)
  }

  private fun fill(intent: Intent) {
    val number = intent.data?.takeIf { it.scheme == "tel" }?.schemeSpecificPart ?: return
    field.setText(number)
  }

  private fun call() {
    val number = field.text.toString().trim()
    if (number.isEmpty()) return
    try {
      DialerCalls.place(this, number)
      finish()
    } catch (e: Exception) {
      // Hand over to the phone's built-in dialer rather than losing the call.
      if (!DialerCalls.openSystemDialer(this, number)) {
        Toast.makeText(this, "Could not place the call", Toast.LENGTH_LONG).show()
      }
    }
  }
}

internal object DialerCalls {
  fun place(context: Context, number: String) {
    val telecom = context.getSystemService(TelecomManager::class.java)
    telecom.placeCall(Uri.fromParts("tel", number, null), Bundle())
  }

  fun openSystemDialer(context: Context, number: String): Boolean = runCatching {
    val telecom = context.getSystemService(TelecomManager::class.java)
    val system = if (android.os.Build.VERSION.SDK_INT >= 29) telecom.systemDialerPackage else null
    requireNotNull(system)
    context.startActivity(
      Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", number, null))
        .setPackage(system)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    )
  }.isSuccess
}
