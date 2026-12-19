package com.pyritestudio.flow.play

import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FlowPlayModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FlowPlay")

    AsyncFunction("keyIsValid") { publicKey: String ->
      PlayVerifier.keyIsValid(publicKey)
    }

    AsyncFunction("verify") { publicKey: String, originalJson: String, signature: String,
                              productId: String, purchaseToken: String ->
      PlayVerifier.verify(
        publicKey, originalJson, signature, productId, purchaseToken,
        appContext.reactContext?.applicationContext?.packageName
      )
    }

    AsyncFunction("isOnline") {
      isOnline()
    }
  }

  private fun isOnline(): Boolean {
    return try {
      val manager = appContext.reactContext?.getSystemService(ConnectivityManager::class.java)
        ?: return false
      val network = manager.activeNetwork ?: return false
      manager.getNetworkCapabilities(network)
        ?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true
    } catch (_: RuntimeException) {
      false
    }
  }
}
