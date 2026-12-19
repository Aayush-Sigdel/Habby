package com.pyritestudio.flow.play

import android.util.JsonReader
import android.util.JsonToken
import java.security.KeyFactory
import java.security.Signature
import java.security.interfaces.RSAPublicKey
import java.security.spec.X509EncodedKeySpec
import kotlin.io.encoding.Base64

internal object PlayVerifier {
  private const val PACKAGE = "com.pyritestudio.flow"

  private fun parseKey(publicKey: String): RSAPublicKey {
    val bytes = Base64.decode(publicKey)
    val key = KeyFactory.getInstance("RSA")
      .generatePublic(X509EncodedKeySpec(bytes)) as RSAPublicKey
    require(key.encoded.contentEquals(bytes))
    require(key.modulus.bitLength() >= 2048 && key.modulus.testBit(0))
    require(key.publicExponent.bitLength() > 1 && key.publicExponent.testBit(0))
    return key
  }

  fun keyIsValid(publicKey: String): Boolean = try {
    parseKey(publicKey)
    true
  } catch (_: Exception) {
    false
  }

  fun verify(
    publicKey: String,
    originalJson: String,
    signature: String,
    productId: String,
    purchaseToken: String,
    packageName: String?
  ): Boolean {
    if (packageName != PACKAGE || productId.isBlank() || purchaseToken.isBlank()) return false
    return try {
      // Play signs the exact UTF-8 JSON, including whitespace and escaping.
      val verifier = Signature.getInstance("SHA1withRSA")
      verifier.initVerify(parseKey(publicKey))
      verifier.update(originalJson.encodeToByteArray(throwOnInvalidSequence = true))
      verifier.verify(Base64.decode(signature)) &&
        JsonReader(originalJson.reader()).use { it.matchesPurchase(productId, purchaseToken) }
    } catch (_: Exception) {
      false
    }
  }

  private fun JsonReader.matchesPurchase(productId: String, purchaseToken: String): Boolean {
    val names = mutableSetOf<String>()
    beginObject()
    while (hasNext()) {
      val name = nextName()
      if (!names.add(name)) return false
      when (name) {
        "packageName" -> if (!matchesString(PACKAGE)) return false
        "productId" -> if (!matchesString(productId)) return false
        "productIds" -> {
          beginArray()
          if (!matchesString(productId)) return false
          endArray()
        }
        "purchaseToken", "token" -> if (!matchesString(purchaseToken)) return false
        // Raw Play JSON uses 0 for purchased. BillingClient maps it to a different constant.
        "purchaseState" -> if (peek() != JsonToken.NUMBER || nextString() != "0") return false
        // BillingClient defaults an absent quantity to one.
        "quantity" -> if (peek() != JsonToken.NUMBER || nextString() != "1") return false
        else -> skipValue()
      }
    }
    endObject()
    return peek() == JsonToken.END_DOCUMENT &&
      "packageName" in names && "purchaseState" in names &&
      (("productId" in names) xor ("productIds" in names)) &&
      (("purchaseToken" in names) xor ("token" in names))
  }

  private fun JsonReader.matchesString(expected: String) =
    peek() == JsonToken.STRING && nextString() == expected
}
