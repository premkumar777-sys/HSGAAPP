/**
 * HSGA Mobile Design System - Theme Tokens
 * Organisation: Hindustan Scouts & Guides Association, Telangana State Branch
 * 
 * Design Principles:
 * - Professional, trustworthy, modern, and institutional.
 * - Restrained HSGA-inspired palette (Scout Navy, Forest Green, Deep Saffron).
 * - High contrast, accessible typography hierarchy, consistent Android-safe touch targets (min 48dp).
 * - Crisp surfaces and borders; no excessive shadows, gradients, or emoji icons.
 */

export const Palette = {
  // Institutional Scout Navy (Authority, Integrity, Trust)
  navy900: '#091824',
  navy800: '#0F2537', // Primary Brand Color
  navy700: '#17364F',
  navy600: '#204B6D',
  navy100: '#E6EEF5',
  navy50: '#F0F5FA',

  // Scout Forest Green (Woodcraft, Growth, Field Discipline)
  green800: '#143D26',
  green700: '#1E5A38', // Secondary Brand Color
  green600: '#28774A',
  green500: '#34A064',
  green100: '#DCFCE7',
  green50: '#F0FDF4',

  // Indian Scout Saffron / Amber Accent (Honor, Merit, Attention)
  amber700: '#9A4B00',
  amber600: '#C86200', // Institutional Accent
  amber500: '#D97706',
  amber100: '#FEF3C7',
  amber50: '#FFFBEB',

  // Neutrals / Surfaces (Clean slate canvas)
  white: '#FFFFFF',
  slate50: '#F8FAFC',
  slate100: '#F1F5F9',
  slate200: '#E2E8F0',
  slate300: '#CBD5E1',
  slate400: '#94A3B8',
  slate500: '#64748B',
  slate600: '#475569',
  slate700: '#334155',
  slate800: '#1E293B',
  slate900: '#0F172A',
  black: '#000000',

  // Semantic Status Colors
  successText: '#15803D',
  successBg: '#F0FDF4',
  successBorder: '#BBF7D0',

  warningText: '#B45309',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',

  dangerText: '#B91C1C',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FECACA',

  infoText: '#1D4ED8',
  infoBg: '#EFF6FF',
  infoBorder: '#BFDBFE',
} as const;

export const Colors = {
  light: {
    primary: Palette.navy800,
    primaryMuted: Palette.navy700,
    primaryLight: Palette.navy50,
    secondary: Palette.green700,
    secondaryLight: Palette.green50,
    accent: Palette.amber600,
    accentLight: Palette.amber50,

    background: Palette.slate50,
    surface: Palette.white,
    surfaceSubtle: Palette.slate100,
    surfaceMuted: Palette.slate50,

    border: Palette.slate200,
    borderStrong: Palette.slate300,
    borderSubtle: Palette.slate100,

    text: Palette.slate900,
    textSecondary: Palette.slate600,
    textMuted: Palette.slate500,
    textInverse: Palette.white,

    status: {
      success: {
        text: Palette.successText,
        bg: Palette.successBg,
        border: Palette.successBorder,
      },
      warning: {
        text: Palette.warningText,
        bg: Palette.warningBg,
        border: Palette.warningBorder,
      },
      danger: {
        text: Palette.dangerText,
        bg: Palette.dangerBg,
        border: Palette.dangerBorder,
      },
      info: {
        text: Palette.infoText,
        bg: Palette.infoBg,
        border: Palette.infoBorder,
      },
    },
  },
  dark: {
    primary: '#1E3A52',
    primaryMuted: '#2A5274',
    primaryLight: '#0F2537',
    secondary: '#28774A',
    secondaryLight: '#143D26',
    accent: '#D97706',
    accentLight: '#3D2200',

    background: '#0B111A',
    surface: '#121D2B',
    surfaceSubtle: '#18273A',
    surfaceMuted: '#101B28',

    border: '#24374E',
    borderStrong: '#314A69',
    borderSubtle: '#1B2C3F',

    text: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    textInverse: '#0F172A',

    status: {
      success: {
        text: '#4ADE80',
        bg: '#052E16',
        border: '#14532D',
      },
      warning: {
        text: '#FBBF24',
        bg: '#451A03',
        border: '#78350F',
      },
      danger: {
        text: '#F87171',
        bg: '#450A0A',
        border: '#7F1D1D',
      },
      info: {
        text: '#60A5FA',
        bg: '#172554',
        border: '#1E3A8A',
      },
    },
  },
} as const;

export type ThemeColors = typeof Colors.light;

export const Typography = {
  fontSizes: {
    xs: 11,
    sm: 13,
    base: 15,
    md: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    display: 28,
  },
  fontWeights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
  lineHeights: {
    xs: 14,
    sm: 18,
    base: 22,
    md: 24,
    lg: 26,
    xl: 28,
    xxl: 32,
    display: 36,
  },
} as const;

export const Spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const BorderRadius = {
  none: 0,
  xs: 4,
  sm: 6,
  md: 8,
  lg: 10,
  xl: 14,
  full: 9999,
} as const;

export const TouchTarget = {
  minHeight: 48,
  minWidth: 48,
} as const;

export const Elevation = {
  none: {
    elevation: 0,
  },
  flat: {
    elevation: 1,
  },
  subtle: {
    elevation: 2,
  },
} as const;
