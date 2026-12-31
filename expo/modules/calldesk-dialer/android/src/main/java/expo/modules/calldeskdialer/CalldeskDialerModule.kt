package expo.modules.calldeskdialer

import android.app.Activity
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.telecom.TelecomManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val ROLE_REQUEST = 7302

class CalldeskDialerModule : Module() {
  private var pendingRole: Promise? = null

  private val context: Context
    get() = appContext.reactContext ?: throw CodedException("The app is not ready")

  private val listener: (Map<String, Any?>) -> Unit = { sendEvent("onCallChanged", it) }

  private fun isDefault(): Boolean =
    context.getSystemService(TelecomManager::class.java).defaultDialerPackage == context.packageName

  override fun definition() = ModuleDefinition {
    Name("CalldeskDialer")
    Events("onCallChanged")

    OnCreate { CallRegistry.addListener(listener) }
    OnDestroy { CallRegistry.removeListener(listener) }

    AsyncFunction("isDefaultDialer") { isDefault() }

    AsyncFunction("requestDefaultDialer") { promise: Promise ->
      if (isDefault()) {
        promise.resolve(true)
        return@AsyncFunction
      }
      val activity = appContext.currentActivity
      if (activity == null || pendingRole != null) {
        promise.resolve(false)
        return@AsyncFunction
      }
      val intent: Intent? = if (Build.VERSION.SDK_INT >= 29) {
        val roles = activity.getSystemService(RoleManager::class.java)
        if (roles.isRoleAvailable(RoleManager.ROLE_DIALER)) roles.createRequestRoleIntent(RoleManager.ROLE_DIALER) else null
      } else {
        Intent(TelecomManager.ACTION_CHANGE_DEFAULT_DIALER)
          .putExtra(TelecomManager.EXTRA_CHANGE_DEFAULT_DIALER_PACKAGE_NAME, activity.packageName)
      }
      if (intent == null) {
        promise.resolve(false)
        return@AsyncFunction
      }
      pendingRole = promise
      try {
        activity.startActivityForResult(intent, ROLE_REQUEST)
      } catch (e: Exception) {
        pendingRole = null
        promise.resolve(false)
      }
    }.runOnQueue(Queues.MAIN)

    OnActivityResult { _: Activity, payload ->
      if (payload.requestCode == ROLE_REQUEST) {
        pendingRole?.resolve(isDefault())
        pendingRole = null
      }
    }

    AsyncFunction("placeCall") { number: String ->
      DialerCalls.place(context, number)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("getCurrentCall") { CallRegistry.currentSnapshot() }.runOnQueue(Queues.MAIN)
    AsyncFunction("answer") { CallRegistry.answer() }.runOnQueue(Queues.MAIN)
    AsyncFunction("reject") { CallRegistry.reject() }.runOnQueue(Queues.MAIN)
    AsyncFunction("hangUp") { CallRegistry.hangUp() }.runOnQueue(Queues.MAIN)
    AsyncFunction("setMuted") { on: Boolean -> CallRegistry.setMuted(on) }.runOnQueue(Queues.MAIN)
    AsyncFunction("setSpeaker") { on: Boolean -> CallRegistry.setSpeaker(on) }.runOnQueue(Queues.MAIN)
    AsyncFunction("setHold") { on: Boolean -> CallRegistry.setHold(on) }.runOnQueue(Queues.MAIN)
    AsyncFunction("sendDtmf") { digit: String ->
      digit.firstOrNull()?.let { CallRegistry.sendDtmf(it) }
    }.runOnQueue(Queues.MAIN)
  }
}
