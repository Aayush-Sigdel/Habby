// Keep the generated native project disposable. Never ship with Expo's sample debug key.
const {
  withAppBuildGradle,
  withMainApplication,
  withMainActivity,
  withAndroidManifest,
  AndroidConfig,
} = require('expo/config-plugins');
module.exports = function withAndroid(config) {
  // Local notifications need no remote messaging registration or analytics.
  config = withAndroidManifest(config, (mod) => {
    // React Native 0.88 relays font size changes to the active surfaces.
    // A second Activity can otherwise lose an editor draft during the change.
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults);
    const changes = activity.$['android:configChanges']?.split('|').filter(Boolean) ?? [];
    activity.$['android:configChanges'] = [...new Set([...changes, 'fontScale'])].join('|');

    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    for (const name of [
      'firebase_messaging_auto_init_enabled',
      'firebase_analytics_collection_enabled',
    ]) {
      AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, name, 'false');
    }
    return mod;
  });
  // Android can recreate the previous task after process death and deliver the
  // widget or countdown tap before React's URL listener exists. Linking reads
  // the activity intent on startup, so keep the latest Flow destination there.
  config = withMainActivity(config, (mod) => {
    const code = mod.modResults.contents;
    const anchor = 'class MainActivity : ReactActivity() {';
    if (!code.includes('// Flow shortcut intent')) {
      if (!code.includes(anchor) || code.includes('override fun onNewIntent('))
        throw Error('Review Flow shortcut handling for this Android activity template.');
      mod.modResults.contents = code.replace(
        anchor,
        anchor +
          `
  // Flow shortcut intent
  override fun onNewIntent(intent: android.content.Intent) {
    if (intent.action == android.content.Intent.ACTION_VIEW &&
        (intent.dataString == "flow://home" || intent.dataString == "flow://focus")) {
      setIntent(intent)
    }
    super.onNewIntent(intent)
  }
`,
      );
    }
    return mod;
  });
  // Opt out of Metro discovery only for debug:apk, whose dev JS is embedded.
  // A regular debug session should connect to Metro exactly as before.
  config = withMainApplication(config, (mod) => {
    const host = mod.modResults.contents;
    if (!host.includes('BuildConfig.FLOW_EMBED_PREVIEW')) {
      const anchor = 'ExpoReactHostFactory.getDefaultReactHost(';
      if (!host.includes(anchor)) throw Error('Unexpected Expo React host template');
      mod.modResults.contents = host.replace(
        anchor,
        anchor + '\n      useDevSupport = BuildConfig.DEBUG && !BuildConfig.FLOW_EMBED_PREVIEW,',
      );
    }
    return mod;
  });
  return withAppBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes('FLOW_EMBED_PREVIEW')) {
      mod.modResults.contents = mod.modResults.contents.replace(
        /defaultConfig\s*\{/,
        (match) =>
          match +
          '\n        buildConfigField "boolean", "FLOW_EMBED_PREVIEW", project.hasProperty("flowDebugDir").toString()',
      );
    }
    const contents = mod.modResults.contents.replace(
      /(\brelease\s*\{)([^{}]*?)signingConfig signingConfigs\.debug/,
      '$1$2// Signing is supplied separately by the build service.',
    );
    if (/\brelease\s*\{[^{}]*signingConfig signingConfigs\.debug/.test(contents)) {
      throw new Error('Unexpected release signing fallback');
    }
    // Preserve the four Expo Modules v2 enums used by haptics and SQLite.
    // Keep the rules in source control, outside the generated Android directory.
    const rules = "rootProject.file('../plugins/flow-enums.pro')";
    const anchor =
      /^(\s*proguardFiles\s+getDefaultProguardFile\([^\n]+\)\s*,\s*["']proguard-rules\.pro["'])\s*$/m;
    if (!contents.includes(rules) && !anchor.test(contents))
      throw Error('Review the Expo Android R8 configuration.');
    mod.modResults.contents = contents.includes(rules)
      ? contents
      : contents.replace(anchor, '$1, ' + rules);
    return mod;
  });
};
