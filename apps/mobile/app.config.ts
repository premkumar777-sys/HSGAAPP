import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Builds on app.json. APP_VARIANT is set per build profile in eas.json.
 *
 * - "localtest": an APK for trying the app against the Supabase running on a
 *   developer's Mac over Wi-Fi. That is plain http, which Android blocks in
 *   installed apps unless cleartext traffic is allowed, so only this variant
 *   allows it. It installs as a separate app ("HSGA Local Test") so it never
 *   replaces the real one.
 * - anything else (release): cleartext traffic stays blocked; the app may only
 *   talk to https servers.
 *
 * Push notifications on Android need Firebase's google-services.json (one file
 * holds both app variants). It is not in git: EAS builds get it from the
 * GOOGLE_SERVICES_JSON file variable, local builds from ./google-services.json.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const localTest = process.env.APP_VARIANT === 'localtest';
  return {
    ...config,
    name: localTest ? 'HSGA Local Test' : (config.name ?? 'HSGA Telangana'),
    slug: config.slug ?? 'hsga-telangana',
    android: {
      ...config.android,
      package: localTest ? 'org.hsga.telangana.localtest' : config.android?.package,
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
    },
    plugins: [
      ...(config.plugins ?? []),
      ['expo-build-properties', { android: { usesCleartextTraffic: localTest } }],
    ],
  };
};
