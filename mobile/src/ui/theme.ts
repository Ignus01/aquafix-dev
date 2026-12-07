// The app's theme: the AquaFix design system tokens (generated into
// ./tokens.ts from design/tokens.mjs), the same ones the web back office and
// the /m PWA use. Screens use semantic roles (colors.primary, colors.muted,
// colors.dangerBg ...), never raw hex.
//
// The app runs in light mode (app.config.ts userInterfaceStyle): field work
// is mostly outdoors in daylight. darkColors is kept in step for when a dark
// theme is turned on.
import { Platform } from "react-native";
import { darkColors, lightColors, statusTone, type Tone } from "./tokens";

export { elevation, fontWeight, motion, radius, size, space, type } from "./tokens";
export type { Tone } from "./tokens";

export const colors = {
  ...lightColors,
  white: "#ffffff",
  black: "#000000",
};

// Status colours drawn on the navy title bar (the sync dot): the dark-theme
// values, which read on chrome navy.
export const onChrome = {
  success: darkColors.success,
  warning: darkColors.warning,
  danger: darkColors.danger,
};

// Record IDs (INC-414, PO-00012) use a monospace face. The PWA uses IBM Plex
// Mono; the phone uses the system monospace so no font files are bundled.
export const fonts = {
  mono: Platform.select({ ios: "Menlo", default: "monospace" }),
};

// Tone → [text, soft background, solid fill]; same tones as the web chips.
export const TONES: Record<Tone, { fg: string; bg: string; solid: string }> = {
  neutral: { fg: colors.neutral, bg: colors.neutralBg, solid: colors.neutralSolid },
  info: { fg: colors.info, bg: colors.infoBg, solid: colors.infoSolid },
  success: { fg: colors.success, bg: colors.successBg, solid: colors.successSolid },
  warning: { fg: colors.warning, bg: colors.warningBg, solid: colors.warningSolid },
  danger: { fg: colors.danger, bg: colors.dangerBg, solid: colors.dangerSolid },
};

export const toneOf = (status: string): Tone => statusTone[status] ?? "neutral";

export function statusColours(status: string) {
  return TONES[toneOf(status)];
}

export const STATUS_LABELS: Record<string, string> = {
  new: "New",
  draft: "Draft",
  pending: "Pending",
  in_progress: "In progress",
  completed: "Completed",
  approved: "Approved",
  overdue: "Overdue",
  failed: "Failed",
  open: "Open",
  void: "Void",
  cancelled: "Cancelled",
};
