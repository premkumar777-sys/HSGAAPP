/**
 * App Configuration and Environment Placeholders
 * Complies with strict security invariant: Never place service-role keys here.
 */

export const AppConfig = {
  appName: 'HSGA Digital Management Platform',
  shortName: 'HSGA Telangana',
  organisation: 'Hindustan Scouts & Guides Association, Telangana State Branch',
  version: '1.0.0',
  buildNumber: '1',
  androidPackage: 'org.hsga.telangana',

  // Policy & Invariant Defaults
  attendance: {
    onlineOnly: true,
    requiresGeofence: true,
    defaultGeofenceRadiusMetres: Number(process.env.EXPO_PUBLIC_GEOFENCE_DEFAULT_RADIUS_METRES ?? 100),
    maxLocationAgeSeconds: 60,
    backgroundTrackingEnabled: false, // Invariant: Foreground only upon check-in initiation
  },

  // Supabase Client Config (Placeholders for upcoming integration)
  supabase: {
    url: process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://your-project.supabase.co',
    anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'your-publishable-anon-key-placeholder',
  },
} as const;
