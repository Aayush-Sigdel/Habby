package com.pyritestudio.flow.play

import java.security.KeyPairGenerator
import java.security.Signature
import kotlin.io.encoding.Base64
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PlayVerifierTest {
  companion object {
    private const val APP = "com.pyritestudio.flow"
    private const val JSON = """{ "packageName":"$APP","productId":"pack","purchaseToken":"fixture","purchaseState":0,"note":"café" }"""
    private val pair = KeyPairGenerator.getInstance("RSA").apply { initialize(2048) }.generateKeyPair()
    private val key = Base64.encode(pair.public.encoded)
  }

  private fun sign(json: String): String = Signature.getInstance("SHA1withRSA").run {
    initSign(pair.private)
    update(json.toByteArray())
    Base64.encode(sign())
  }

  private fun verify(json: String, signature: String = sign(json), app: String? = APP) =
    PlayVerifier.verify(key, json, signature, "pack", "fixture", app)

  @Test fun requiresRsaPublicKey() {
    assertTrue(PlayVerifier.keyIsValid(key))
    assertFalse(PlayVerifier.keyIsValid("bad!"))
    assertFalse(PlayVerifier.keyIsValid(Base64.encode(pair.private.encoded)))
    assertFalse(PlayVerifier.keyIsValid(Base64.encode(pair.public.encoded + 0.toByte())))
  }

  @Test fun acceptsSinglePurchases() {
    assertTrue(verify(JSON))
    assertTrue(verify(JSON.replace("purchaseToken", "token").dropLast(1) + ""","quantity":1}"""))
    assertTrue(verify(JSON.replace(""""productId":"pack"""", """"productIds":["pack"]""")))
  }

  @Test fun verifiesVerbatimBeforeParsing() {
    assertFalse(verify(JSON.replace("{ ", "{"), sign(JSON)))
    assertFalse(verify(JSON, "invalid!"))
    assertFalse(verify(JSON, sign("{}")))
    assertFalse(PlayVerifier.verify("", JSON, sign(JSON), "pack", "fixture", APP))
  }

  @Test fun bindsReceiptToAppProductAndToken() {
    assertFalse(verify(JSON, app = null))
    assertFalse(verify(JSON, app = "other"))
    assertFalse(verify(JSON.replace(APP, "other")))
    assertFalse(verify(JSON.replace(""""pack"""", """"Pack"""")))
    assertFalse(verify(JSON.replace("fixture", "fixture ")))
    assertFalse(verify(JSON.replace("purchaseToken", "other")))
  }

  @Test fun rejectsSignedInvalidOrAmbiguousData() {
    for (state in listOf("1", "2", "4", "\"0\"", "null", "false", "0.5")) {
      assertFalse(verify(JSON.replace(":0", ":$state")))
    }
    assertFalse(verify(JSON.replace("purchaseState", "absent")))
    for (field in listOf(
      "\"quantity\":2", "\"quantity\":0", "\"quantity\":\"1\"", "\"quantity\":null",
      "\"purchaseState\":0", "\"token\":\"other\"", "\"productIds\":[\"other\"]",
      "\"productId\":\"pack\""
    )) {
      assertFalse(verify(JSON.dropLast(1) + ",$field}"))
    }
    assertFalse(verify(JSON.replace(""""productId":"pack"""", """"productIds":["pack","other"]""")))
    assertFalse(verify(JSON + "{}"))
    assertFalse(verify(JSON.dropLast(1)))
  }
}
