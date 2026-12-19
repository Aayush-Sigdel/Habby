package com.arnapurnalabs.flow.widget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.os.Bundle
import java.util.concurrent.Executors

class FlowWidgetProvider : AppWidgetProvider() {
  companion object {
    const val REFRESH = "com.arnapurnalabs.flow.widget.REFRESH"
    private val executor = Executors.newSingleThreadExecutor()
  }

  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      REFRESH, Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED,
      Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED, Intent.ACTION_LOCALE_CHANGED ->
        refresh(context)
      else -> super.onReceive(context, intent)
    }
  }

  // Android also invokes onUpdate after restoring widget IDs. Always re-query
  // all IDs so a delayed event cannot resurrect a removed instance.
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) =
    refresh(context)

  override fun onAppWidgetOptionsChanged(
    context: Context, manager: AppWidgetManager, id: Int, options: Bundle
  ) = refresh(context)

  override fun onDisabled(context: Context) = refresh(context)

  private fun refresh(context: Context) {
    val result = goAsync()
    executor.execute {
      try {
        FlowWidget.refresh(context.applicationContext)
      } catch (_: Exception) {
        // Hosts can disappear mid-update. The next callback or publish retries.
      } finally {
        result.finish()
      }
    }
  }
}
