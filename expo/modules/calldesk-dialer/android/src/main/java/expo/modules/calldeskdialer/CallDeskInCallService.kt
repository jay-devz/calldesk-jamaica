package expo.modules.calldeskdialer

import android.content.Context
import android.os.PowerManager
import android.telecom.Call
import android.telecom.CallAudioState
import android.telecom.InCallService

/** Android binds this while CallDesk is the default phone app and there is a call. */
class CallDeskInCallService : InCallService() {
  private var proximity: PowerManager.WakeLock? = null

  private val callback = object : Call.Callback() {
    override fun onStateChanged(call: Call, state: Int) = update(call)
    override fun onDetailsChanged(call: Call, details: Call.Details) = update(call)
  }

  override fun onCreate() {
    super.onCreate()
    CallRegistry.service = this
  }

  override fun onCallAdded(call: Call) {
    super.onCallAdded(call)
    CallRegistry.service = this
    call.registerCallback(callback)
    CallRegistry.add(call)
    refresh()
  }

  override fun onCallRemoved(call: Call) {
    super.onCallRemoved(call)
    call.unregisterCallback(callback)
    CallRegistry.remove(call)
    refresh()
  }

  @Deprecated("Deprecated in Java")
  override fun onCallAudioStateChanged(audioState: CallAudioState?) {
    CallRegistry.audioChanged()
    updateProximity()
  }

  override fun onDestroy() {
    CallRegistry.clear()
    CallRegistry.service = null
    CallNotifications.cancel(this)
    releaseProximity()
    super.onDestroy()
  }

  private fun update(call: Call) {
    CallRegistry.changed(call)
    refresh()
  }

  private fun refresh() {
    // A notification problem must never break the call itself.
    runCatching { CallNotifications.update(this) }
    updateProximity()
  }

  /** Blanks the screen at the ear: only while talking or dialing through the earpiece. */
  @Suppress("DEPRECATION")
  private fun updateProximity() {
    val state = CallRegistry.current()?.let { CallRegistry.stateOf(it.call) }
    val atEar = (state == Call.STATE_ACTIVE || state == Call.STATE_DIALING || state == Call.STATE_CONNECTING) &&
      (callAudioState?.route ?: CallAudioState.ROUTE_EARPIECE) == CallAudioState.ROUTE_EARPIECE
    if (!atEar) return releaseProximity()
    if (proximity == null) {
      val power = getSystemService(Context.POWER_SERVICE) as PowerManager
      if (!power.isWakeLockLevelSupported(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)) return
      proximity = power.newWakeLock(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK, "calldesk:proximity")
        .apply { setReferenceCounted(false) }
    }
    if (proximity?.isHeld == false) proximity?.acquire(60 * 60 * 1000L)
  }

  private fun releaseProximity() {
    if (proximity?.isHeld == true) proximity?.release()
  }
}
