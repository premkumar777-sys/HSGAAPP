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
    backgroundTrackingEnabled: false, // Invariant: Foreground only, when a leader checks in or takes a camp roll
  },

  // Supabase: publishable key only (see src/lib/supabase.ts).
  supabase: {
    url: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
    publishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
  },
} as const;
