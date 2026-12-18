#!/usr/bin/env bash
# The signing job runs on a fresh runner without npm or Gradle.
set -euo pipefail
umask 077
export LC_ALL=C

: "${ANDROID_HOME:?Missing Android SDK}"
: "${ANDROID_KEYSTORE_BASE64:?Set ANDROID_KEYSTORE_BASE64 in android-release}"
: "${ANDROID_KEYSTORE_PASSWORD:?Set ANDROID_KEYSTORE_PASSWORD in android-release}"
: "${ANDROID_KEY_ALIAS:?Set ANDROID_KEY_ALIAS in android-release}"
: "${ANDROID_KEY_PASSWORD:?Set ANDROID_KEY_PASSWORD in android-release}"

tools="$ANDROID_HOME/build-tools/37.0.0"
temp=$(mktemp -d "${RUNNER_TEMP:-/tmp}/flow-sign.XXXXXXXX")
trap 'rm -rf -- "$temp"' EXIT
store="$temp/upload.keystore"
printf '%s' "$ANDROID_KEYSTORE_BASE64" | tr -d '[:space:]' | base64 --decode > "$store"
unset ANDROID_KEYSTORE_BASE64

keytool -exportcert -alias "$ANDROID_KEY_ALIAS" -keystore "$store" \
  -storepass:env ANDROID_KEYSTORE_PASSWORD -file "$temp/signer.der"
subject=$(openssl x509 -inform der -in "$temp/signer.der" -noout -subject)
if [[ "${ANDROID_KEY_ALIAS,,}" == androiddebugkey || "${subject,,}" == *"android debug"* ]]; then
  echo 'Refusing to sign with the Android debug key.' >&2
  exit 1
fi
expected=$(sha256sum "$temp/signer.der" | cut -d ' ' -f 1)

# Align before signing. Rewriting a signed APK invalidates its signature.
"$tools/zipalign" -P 16 4 unsigned/Flow.apk "$temp/aligned.apk"
"$tools/apksigner" sign --ks "$store" --ks-key-alias "$ANDROID_KEY_ALIAS" \
  --ks-pass env:ANDROID_KEYSTORE_PASSWORD --key-pass env:ANDROID_KEY_PASSWORD \
  --v4-signing-enabled false --out "$temp/Flow.apk" "$temp/aligned.apk"
jarsigner -keystore "$store" -storepass:env ANDROID_KEYSTORE_PASSWORD \
  -keypass:env ANDROID_KEY_PASSWORD -signedjar "$temp/Flow.aab" \
  unsigned/Flow.aab "$ANDROID_KEY_ALIAS"
rm -f -- "$store"
unset ANDROID_KEYSTORE_PASSWORD ANDROID_KEY_PASSWORD ANDROID_KEY_ALIAS

"$tools/zipalign" -c -P 16 4 "$temp/Flow.apk"
"$tools/apksigner" verify --print-certs "$temp/Flow.apk" > "$temp/apk-certs.txt"
grep -F "certificate SHA-256 digest: $expected" "$temp/apk-certs.txt"
jarsigner -verify "$temp/Flow.aab" > "$temp/verification.txt"
grep -Fx 'jar verified.' "$temp/verification.txt"
keytool -printcert -jarfile "$temp/Flow.aab" -rfc | \
  openssl x509 -outform DER > "$temp/bundle-signer.der"
cmp "$temp/signer.der" "$temp/bundle-signer.der"

mkdir signed
mv "$temp/Flow.apk" "$temp/Flow.aab" signed/
cd signed
sha256sum Flow.apk Flow.aab | tee SHA256SUMS
