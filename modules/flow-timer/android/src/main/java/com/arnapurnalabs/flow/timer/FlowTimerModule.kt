package com.arnapurnalabs.flow.timer

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.text.format.DateFormat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Date

// Android draws this countdown itself. The separate local alert signals the end.
// No service, device wakeup or second-by-second React Native message is needed.
class FlowTimerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FlowTimer")

    AsyncFunction("sync") { endMs: Double, onBreak: Boolean ->
      val context = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()
      syncCard(context, endMs.toLong(), onBreak)
    }
  }

  private fun syncCard(context: Context, end: Long, onBreak: Boolean) {
    // API 24 and 25 have a countdown but no timeout. Avoid a stale negative clock.
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(NotificationManager::class.java) ?: return
    val remaining = end - System.currentTimeMillis()
    if (remaining <= 0L || !manager.areNotificationsEnabled()) {
      manager.cancel(TAG, ID)
      return
    }
    if (Build.VERSION.SDK_INT >= 33 &&
      context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) {
      manager.cancel(TAG, ID)
      return
    }

    manager.createNotificationChannel(
      NotificationChannel(CHANNEL, "Live timer", NotificationManager.IMPORTANCE_LOW).apply {
        description = "Silent countdown for your current focus session or break"
        setShowBadge(false)
        setSound(null, null)
        enableVibration(false)
        lockscreenVisibility = Notification.VISIBILITY_PRIVATE
      }
    )
    if (manager.getNotificationChannel(CHANNEL)?.importance == NotificationManager.IMPORTANCE_NONE) return

    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("flow://focus")).apply {
      setClassName(context, context.packageName + ".MainActivity")
      addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
    val open = PendingIntent.getActivity(
      context, ID, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    val finishTime = DateFormat.getTimeFormat(context).format(Date(end))
    val card = Notification.Builder(context, CHANNEL)
      .setSmallIcon(R.drawable.flow_timer_status)
      .setColor(Color.rgb(0, 111, 96))
      .setContentTitle(if (onBreak) "Taking a break" else "Focus in progress")
      .setContentText("Ends at $finishTime · Tap for controls")
      .setContentIntent(open)
      .setVisibility(Notification.VISIBILITY_PRIVATE)
      .setLocalOnly(true)
      .setCategory(Notification.CATEGORY_PROGRESS)
      .setOnlyAlertOnce(true)
      .setShowWhen(true)
      .setWhen(end)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setTimeoutAfter(remaining)
      .build()
    manager.notify(TAG, ID, card)
  }

  private companion object {
    const val TAG = "flow.timer.status"
    const val ID = 7518
    const val CHANNEL = "flow.timer.display"
  }
}
