package expo.modules.calldeskdialer

import android.os.Build
import android.telecom.Call
import android.telecom.CallAudioState
import android.telecom.DisconnectCause
import android.telecom.VideoProfile

/**
 * The calls Android has handed to CallDesk. Lives in the app process, not in JavaScript, so a call is
 * tracked even when the JavaScript runtime has not started. Touched only on the main thread.
 */
object CallRegistry {
  class Tracked(val call: Call, val id: String, val incoming: Boolean) {
    val startedAt: Long = System.currentTimeMillis()
    var connectedAt: Long? = null
    var endedAt: Long? = null
    var disconnectCause: String? = null
  }

  private val calls = LinkedHashMap<Call, Tracked>()
  private val listeners = mutableSetOf<(Map<String, Any?>) -> Unit>()
  private var counter = 0

  var service: CallDeskInCallService? = null

  fun addListener(l: (Map<String, Any?>) -> Unit) { listeners.add(l) }
  fun removeListener(l: (Map<String, Any?>) -> Unit) { listeners.remove(l) }

  @Suppress("DEPRECATION")
  fun stateOf(call: Call): Int =
    if (Build.VERSION.SDK_INT >= 31) call.details.state else call.state

  fun add(call: Call): Tracked {
    counter += 1
    val tracked = Tracked(call, "${System.currentTimeMillis()}-$counter", stateOf(call) == Call.STATE_RINGING)
    calls[call] = tracked
    changed(call)
    return tracked
  }

  fun changed(call: Call) {
    val t = calls[call] ?: return
    val state = stateOf(call)
    if (state == Call.STATE_ACTIVE && t.connectedAt == null) {
      val fromSystem = call.details.connectTimeMillis
      t.connectedAt = if (fromSystem > 0) fromSystem else System.currentTimeMillis()
    }
    if (state == Call.STATE_DISCONNECTED) {
      if (t.endedAt == null) t.endedAt = System.currentTimeMillis()
      t.disconnectCause = causeName(call.details.disconnectCause)
    }
    emit(snapshot(t))
  }

  fun remove(call: Call) {
    val t = calls.remove(call) ?: return
    if (t.endedAt == null) t.endedAt = System.currentTimeMillis()
    if (t.disconnectCause == null) t.disconnectCause = causeName(call.details.disconnectCause)
    emit(snapshot(t, "disconnected"))
    // A call that was waiting or held is now the current one.
    current()?.let { emit(snapshot(it)) }
  }

  fun clear() {
    calls.keys.toList().forEach { remove(it) }
  }

  /** A ringing call first, so it can be answered; otherwise the call being talked on. */
  fun current(): Tracked? {
    val live = calls.values.filter { stateOf(it.call) != Call.STATE_DISCONNECTED }
    return live.lastOrNull { stateOf(it.call) == Call.STATE_RINGING }
      ?: live.lastOrNull { stateOf(it.call) != Call.STATE_HOLDING }
      ?: live.lastOrNull()
  }

  fun currentSnapshot(): Map<String, Any?>? = current()?.let { snapshot(it) }

  fun audioChanged() {
    current()?.let { emit(snapshot(it)) }
  }

  @Suppress("DEPRECATION")
  fun isMuted(): Boolean = service?.callAudioState?.isMuted == true

  @Suppress("DEPRECATION")
  fun isSpeaker(): Boolean = service?.callAudioState?.route == CallAudioState.ROUTE_SPEAKER

  fun answer() {
    current()?.call?.answer(VideoProfile.STATE_AUDIO_ONLY)
  }

  fun reject() {
    val call = current()?.call ?: return
    if (stateOf(call) == Call.STATE_RINGING) call.reject(false, null) else call.disconnect()
  }

  fun hangUp() = reject()

  fun setMuted(muted: Boolean) {
    service?.setMuted(muted)
  }

  @Suppress("DEPRECATION")
  fun setSpeaker(on: Boolean) {
    // WIRED_OR_EARPIECE goes back to a plugged-in headset if there is one.
    service?.setAudioRoute(if (on) CallAudioState.ROUTE_SPEAKER else CallAudioState.ROUTE_WIRED_OR_EARPIECE)
  }

  fun sendDtmf(digit: Char) {
    val call = current()?.call ?: return
    call.playDtmfTone(digit)
    call.stopDtmfTone()
  }

  fun setHold(hold: Boolean) {
    if (hold) {
      current()?.call?.hold()
    } else {
      calls.keys.lastOrNull { stateOf(it) == Call.STATE_HOLDING }?.unhold()
    }
  }

  private fun emit(event: Map<String, Any?>) {
    listeners.toList().forEach { it(event) }
  }

  private fun snapshot(t: Tracked, forced: String? = null): Map<String, Any?> = mapOf(
    "id" to t.id,
    "number" to (t.call.details.handle?.schemeSpecificPart ?: ""),
    "direction" to if (t.incoming) "incoming" else "outgoing",
    "state" to (forced ?: stateName(stateOf(t.call), t.incoming)),
    "startedAt" to t.startedAt.toDouble(),
    "connectedAt" to t.connectedAt?.toDouble(),
    "endedAt" to t.endedAt?.toDouble(),
    "disconnectCause" to t.disconnectCause,
    "muted" to isMuted(),
    "speaker" to isSpeaker()
  )

  private fun stateName(state: Int, incoming: Boolean): String = when (state) {
    Call.STATE_RINGING -> "ringing"
    Call.STATE_ACTIVE -> "active"
    Call.STATE_HOLDING -> "holding"
    Call.STATE_DISCONNECTED, Call.STATE_DISCONNECTING -> "disconnected"
    else -> if (incoming) "ringing" else "dialing"
  }

  private fun causeName(cause: DisconnectCause?): String? = when (cause?.code) {
    null -> null
    DisconnectCause.LOCAL -> "local"
    DisconnectCause.REMOTE -> "remote"
    DisconnectCause.BUSY -> "busy"
    DisconnectCause.REJECTED -> "rejected"
    DisconnectCause.MISSED -> "missed"
    DisconnectCause.CANCELED -> "canceled"
    DisconnectCause.ERROR -> "error"
    else -> "other"
  }
}
