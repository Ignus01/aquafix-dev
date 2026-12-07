// The app's theme: the AquaFix design system tokens (generated into
// ./tokens.ts from design/tokens.mjs), the same ones the web back office and
// the /m PWA use. Screens use semantic roles (colors.primary, colors.muted,
// colors.dangerBg ...), never raw hex.
//
// The app runs in light mode (app.config.ts userInterfaceStyle): field work
// is mostly outdoors in daylight. darkColors is kept in step for when a dark
// theme is turned on.
import { lightColors, statusTone, type Tone } from "./tokens";

export { elevation, fontWeight, motion, radius, size, space, type } from "./tokens";

export const colors = {
  ...lightColors,
  white: "#ffffff",
  black: "#000000",
};

// Tone → [text, soft background, solid fill]; same tones as the web chips.
export const TONES: Record<Tone, { fg: string; bg: string; solid: string }> = {
  neutral: { fg: colors.neutral, bg: colors.neutralBg, solid: colors.neutralSolid },
  info: { fg: colors.info, bg: colors.infoBg, solid: colors.infoSolid },
  success: { fg: colors.success, bg: colors.successBg, solid: colors.successSolid },
  warning: { fg: colors.warning, bg: colors.warningBg, solid: colors.warningSolid },
  danger: { fg: colors.danger, bg: colors.dangerBg, solid: colors.dangerSolid },
};

export function statusColours(status: string) {
  return TONES[statusTone[status] ?? "neutral"];
}

export const STATUS_LABELS: Record<string, string> = {
  new: "New",
  in_progress: "In Progress",
  completed: "Completed",
};
