package com.arnapurnalabs.flow.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.util.AtomicFile
import java.io.File
import java.io.FileNotFoundException

// The receiver and the Expo module share one process. AtomicFile alone does
// not serialize a delayed alarm, a save and a clear against one another.
internal object FlowWidget {
  private var shown: Pair<List<Int>, WidgetCard>? = null
  // Keep the latest counts in RAM while the launcher asks to pin the first
  // widget. Write to disk only once a host has actually placed it.
  private var latest: String? = null

  private fun storage(context: Context) = AtomicFile(File(context.noBackupFilesDir, "flow-widget-v1"))

  private fun ids(context: Context): IntArray =
    AppWidgetManager.getInstance(context).getAppWidgetIds(ComponentName(context, FlowWidgetProvider::class.java))

  private fun read(file: AtomicFile): String? = try {
    file.openRead().bufferedReader().use { it.readText() }
  } catch (_: FileNotFoundException) {
    null
  }

  @Synchronized
  fun publish(context: Context, json: String) {
    latest = json
    val ids = ids(context)
    if (ids.isEmpty()) return
    val card = WidgetCard.from(context, json)
    val file = storage(context)
    if (read(file) != json) {
      val output = file.startWrite()
      try {
        output.write(json.toByteArray())
        file.finishWrite(output)
      } catch (error: Exception) {
        file.failWrite(output)
        throw error
      }
      // AtomicFile can log a failed rename without throwing. Let JS retry.
      check(read(file) == json) { "Widget cache write failed" }
    }
    render(context, ids, card)
  }

  @Synchronized
  fun clear(context: Context) {
    latest = null
    val file = storage(context)
    file.delete()
    render(context, ids(context), WidgetCard.empty(context), force = true)
    check(read(file) == null) { "Widget cache removal failed" }
  }

  @Synchronized
  fun refresh(context: Context) {
    val ids = ids(context)
    if (ids.isEmpty()) {
      storage(context).delete()
      shown = null
      schedule(context, null)
      return
    }
    latest?.let {
      // Rebuild even after a launcher reuses an existing ID or changes size.
      shown = null
      try {
        publish(context, it)
        return
      } catch (_: Exception) {
        // Fall back to the last confirmed saved snapshot on IO errors.
      }
    }
    // A cold start, invalid cache or missed midnight must still offer both links.
    val card = try {
      read(storage(context))?.let { WidgetCard.from(context, it) }
    } catch (_: Exception) {
      null
    }
    render(context, ids, card ?: WidgetCard.empty(context), force = true)
  }

  private fun render(context: Context, ids: IntArray, card: WidgetCard, force: Boolean = false) {
    val key = ids.toList() to card
    if (!force && shown == key) return
    shown = null
    if (ids.isNotEmpty()) {
      AppWidgetManager.getInstance(context).updateAppWidget(ids, card.views(context))
    }
    schedule(context, card.nextRefresh)
    if (ids.isNotEmpty()) shown = key
  }

  // One shared, replaceable non-wakeup alarm. Delivery can be late in Doze.
  // No snapshot data is embedded in the intent. The receiver reads the newest file.
  private fun schedule(context: Context, at: Long?) {
    val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val intent = Intent(context, FlowWidgetProvider::class.java).setAction(FlowWidgetProvider.REFRESH)
    val flags = PendingIntent.FLAG_IMMUTABLE or
      (if (at == null) PendingIntent.FLAG_NO_CREATE else PendingIntent.FLAG_UPDATE_CURRENT)
    val action = PendingIntent.getBroadcast(context, 0, intent, flags) ?: return
    if (at == null) {
      manager.cancel(action)
      action.cancel()
    } else {
      manager.set(AlarmManager.RTC, at, action)
    }
  }
}
