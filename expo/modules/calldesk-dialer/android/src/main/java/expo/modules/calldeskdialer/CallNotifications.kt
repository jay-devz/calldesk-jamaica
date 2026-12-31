package expo.modules.calldeskdialer

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Person
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.telecom.Call

/**
 * One notification for the current call. The channels are silent because Android itself plays the
 * ringtone: the service does not claim IN_CALL_SERVICE_RINGING.
 */
object CallNotifications {
  private const val ID = 7301
  private const val INCOMING = "calldesk_incoming"
  private const val ONGOING = "calldesk_ongoing"

  fun update(context: Context) {
    val tracked = CallRegistry.current() ?: return cancel(context)
    val manager = context.getSystemService(NotificationManager::class.java)
    channel(manager, INCOMING, "Incoming calls", NotificationManager.IMPORTANCE_HIGH)
    channel(manager, ONGOING, "Ongoing calls", NotificationManager.IMPORTANCE_LOW)

    val ringing = CallRegistry.stateOf(tracked.call) == Call.STATE_RINGING
    val number = tracked.call.details.handle?.schemeSpecificPart ?: "Unknown number"
    manager.notify(ID, if (ringing) incoming(context, number) else ongoing(context, number))

    // With notifications off there is no full-screen notice, so open the ringing screen directly.
    if (ringing && !manager.areNotificationsEnabled()) {
      context.startActivity(Intent(context, IncomingCallActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
  }

  fun cancel(context: Context) {
    context.getSystemService(NotificationManager::class.java).cancel(ID)
  }

  private fun channel(manager: NotificationManager, id: String, name: String, importance: Int) {
    val channel = NotificationChannel(id, name, importance)
    channel.setSound(null, null)
    channel.enableVibration(false)
    channel.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    manager.createNotificationChannel(channel)
  }

  private fun incoming(context: Context, number: String): Notification {
    val screen = activity(context, 1, null)
    // Answer opens the activity directly: Android 12+ blocks opening a screen from a receiver.
    val answer = activity(context, 2, IncomingCallActivity.ACTION_ANSWER)
    val decline = broadcast(context, 3)
    val builder = Notification.Builder(context, INCOMING)
      .setSmallIcon(android.R.drawable.sym_call_incoming)
      .setCategory(Notification.CATEGORY_CALL)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setContentIntent(screen)
      .setFullScreenIntent(screen, true)
    if (Build.VERSION.SDK_INT >= 31) {
      val caller = Person.Builder().setName(number).setImportant(true).build()
      builder.style = Notification.CallStyle.forIncomingCall(caller, decline, answer)
    } else {
      @Suppress("DEPRECATION")
      builder.setContentTitle(number)
        .setContentText("Incoming call")
        .addAction(0, "Decline", decline)
        .addAction(0, "Answer", answer)
    }
    return builder.build()
  }

  @Suppress("DEPRECATION")
  private fun ongoing(context: Context, number: String): Notification =
    Notification.Builder(context, ONGOING)
      .setSmallIcon(android.R.drawable.sym_action_call)
      .setContentTitle(number)
      .setContentText("Call in progress")
      .setCategory(Notification.CATEGORY_CALL)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setContentIntent(activity(context, 4, IncomingCallActivity.ACTION_OPEN))
      .addAction(0, "Hang up", broadcast(context, 5))
      .build()

  private fun activity(context: Context, code: Int, action: String?): PendingIntent {
    val intent = Intent(context, IncomingCallActivity::class.java)
      .setAction(action)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun broadcast(context: Context, code: Int): PendingIntent {
    val intent = Intent(context, CallActionReceiver::class.java).setData(Uri.parse("calldesk://end"))
    return PendingIntent.getBroadcast(context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }
}

/** Decline and Hang up from the notification. */
class CallActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    CallRegistry.hangUp()
  }
}
