const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
if (process.env.EXPO_PUBLIC_EMBED_PREVIEW === '1') {
  // The standalone debug preview has no Metro server. Exclude only the
  // development message socket. Keep LogBox and other diagnostics enabled.
  const resolve = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, name, platform) => {
    const parent = context.originModulePath.replaceAll('\\', '/');
    if (
      platform === 'android' &&
      ((name === './async-require/messageSocket' &&
        /\/expo\/(src|build)\/Expo\.fx\.[jt]sx?$/.test(parent)) ||
        (name === './messageSocket' &&
          /\/expo\/(src|build)\/async-require\/setup\.[jt]s$/.test(parent)))
    ) {
      return { type: 'empty' };
    }
    return (resolve ?? context.resolveRequest)(context, name, platform);
  };
}
module.exports = config;
