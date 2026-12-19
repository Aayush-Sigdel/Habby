package com.arnapurnalabs.flow.widget

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.text.format.DateFormat
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

internal data class WidgetCard(
  val heading: String,
  val progress: String,
  val focus: String,
  val detail: String = "",
  val nextRefresh: Long? = null
) {
  companion object {
    fun empty(context: Context) = WidgetCard(
      context.getString(R.string.flow_widget_brand),
      context.getString(R.string.flow_widget_open_today),
      context.getString(R.string.flow_widget_open_focus)
    )

    fun from(context: Context, raw: String): WidgetCard {
      val json = JSONObject(raw)
      require(json.getInt("version") == 1)
      val now = Calendar.getInstance(Locale.US)
      val key = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now.time)
      val days = json.getJSONArray("days")
      val day = (0 until days.length()).map { days.getJSONObject(it) }
        .firstOrNull { it.getString("day") == key } ?: return empty(context)
      val complete = day.getInt("complete")
      val total = day.getInt("total")
      val weekly = day.getInt("weekly")
      require(complete in 0..total && weekly >= 0)
      val locale = Locale.getDefault()
      val date = SimpleDateFormat(DateFormat.getBestDateTimePattern(locale, "MMMd"), locale)
      val label = date.format(now.time)
      val heading = if (weekly > 0 && total > 0) {
        context.getString(R.string.flow_widget_mixed, label, weekly)
      } else {
        context.getString(R.string.flow_widget_date, label)
      }
      val progress = when {
        total > 0 -> context.getString(R.string.flow_widget_done, complete, total)
        weekly > 0 -> context.resources.getQuantityString(R.plurals.flow_widget_weekly, weekly, weekly)
        json.getBoolean("active") -> context.getString(R.string.flow_widget_rest)
        else -> context.getString(R.string.flow_widget_no_habits)
      }

      // Calendar arithmetic follows the local day even across DST changes.
      val tomorrow = (now.clone() as Calendar).apply {
        add(Calendar.DAY_OF_MONTH, 1)
        set(Calendar.HOUR_OF_DAY, 0)
        set(Calendar.MINUTE, 0)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
      }.timeInMillis
      var next = tomorrow
      var title = context.getString(R.string.flow_widget_open_focus)
      var detail = ""
      val timer = json.optJSONObject("timer")
      if (timer != null) {
        val rest = timer.getString("phase") == "break"
        if (timer.isNull("deadline")) {
          title = context.getString(if (rest) R.string.flow_widget_break_paused else R.string.flow_widget_paused)
          // Match the clock in Flow, including seconds when the session is paused.
          val seconds = (timer.getLong("remainingMs") + 999L) / 1000L
          detail = context.getString(R.string.flow_widget_left, seconds / 60, seconds % 60)
        } else {
          val deadline = timer.getLong("deadline")
          if (deadline > now.timeInMillis) {
            next = minOf(deadline, tomorrow)
            title = context.getString(if (rest) R.string.flow_widget_break_target else R.string.flow_widget_target)
            val end = Date(deadline)
            detail = context.getString(
              R.string.flow_widget_when, date.format(end), DateFormat.getTimeFormat(context).format(end)
            )
          } else {
            // Only Flow can settle the session, credit a habit or start a break.
            title = context.getString(R.string.flow_widget_check_focus)
          }
        }
      }
      return WidgetCard(heading, progress, title, detail, next)
    }
  }

  fun views(context: Context) = RemoteViews(context.packageName, R.layout.flow_widget).apply {
    setTextViewText(R.id.flow_widget_heading, heading)
    setTextViewText(R.id.flow_widget_progress, progress)
    setTextViewText(R.id.flow_widget_focus_title, focus)
    setTextViewText(R.id.flow_widget_detail, detail)
    setViewVisibility(R.id.flow_widget_detail, if (detail.isEmpty()) View.GONE else View.VISIBLE)
    val todayLabel = if (nextRefresh == null) progress
      else context.getString(R.string.flow_widget_today_a11y, heading, progress)
    val focusLabel = if (detail.isEmpty()) focus
      else context.getString(R.string.flow_widget_focus_a11y, focus, detail)
    setContentDescription(R.id.flow_widget_today, todayLabel)
    setContentDescription(R.id.flow_widget_focus, focusLabel)
    setOnClickPendingIntent(R.id.flow_widget_today, open(context, "home", 1))
    setOnClickPendingIntent(R.id.flow_widget_focus, open(context, "focus", 2))
  }

  private fun open(context: Context, route: String, code: Int): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("flow://$route"))
      .setClassName(context, "com.arnapurnalabs.flow.MainActivity")
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(
      context, code, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
  }
}
