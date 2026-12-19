package com.arnapurnalabs.flow.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FlowWidgetModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("FlowWidget")

    AsyncFunction("publish") { json: String ->
      FlowWidget.publish(context, json)
    }

    AsyncFunction("clear") {
      FlowWidget.clear(context)
    }

    // Only the Settings button should initiate the launcher's confirmation UI.
    AsyncFunction<Boolean>("requestWidget") {
      requestPin()
    }.runOnQueue(Queues.MAIN)
  }

  private fun requestPin(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
    val activity = appContext.currentActivity ?: return false
    if (activity.isFinishing || activity.isDestroyed) return false
    return try {
      val manager = AppWidgetManager.getInstance(activity)
      // Re-query on each tap. The selected launcher can change while Flow is open.
      manager.isRequestPinAppWidgetSupported && manager.requestPinAppWidget(
        ComponentName(activity, FlowWidgetProvider::class.java), null, null
      )
    } catch (_: IllegalStateException) {
      // The app lost foreground status or the device locked during the tap.
      false
    } catch (_: SecurityException) {
      false
    }
  }
}
