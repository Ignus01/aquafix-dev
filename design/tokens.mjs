// AquaFix design tokens: the one source for the web back office, the /m PWA
// and the native phone app. Edit here, then run `node design/build.mjs` to
// regenerate web/src/app/tokens.css and mobile/src/ui/tokens.ts
// (`node design/build.mjs --check` fails when they are out of date).
//
// Layers:
//   palette  raw colour ramps. Never used directly by screens.
//   color    semantic roles (what a colour is FOR), light and dark.
//   type, space, radius, size, elevation, motion: shared scales.
//
// Contrast: every text/background pair named in design/README.md meets
// WCAG AA (4.5:1 for body text, 3:1 for large text and UI outlines).

export const palette = {
  // Brand: water teal. 600 is the primary action colour in light mode.
  aqua: {
    50: "#ecf8fb",
    100: "#d3eff6",
    200: "#a6dcea",
    300: "#6cc3da",
    400: "#3aa8c6",
    500: "#178aa9",
    600: "#0b6e86",
    700: "#07566a",
    800: "#084456",
    900: "#0a3746",
    950: "#062631",
  },
  // Chrome: the navy of the sidebar and the field app's header.
  navy: {
    300: "#8e9ad1",
    200: "#c9d2f0",
    700: "#22307a",
    800: "#16236a",
    900: "#0e1a4f",
    950: "#0a1238",
  },
  // Cool neutrals, tinted towards the navy.
  slate: {
    0: "#ffffff",
    25: "#f9fafc",
    50: "#f4f6f9",
    100: "#eceff5",
    150: "#e4e8f0",
    200: "#dde2ec",
    300: "#c5ccd8",
    400: "#9aa3b5",
    500: "#6b7489",
    600: "#5b6480",
    700: "#3b4560",
    800: "#252d47",
    850: "#1c2339",
    900: "#141a33",
    925: "#111628",
    950: "#0b1020",
  },
  green: { 50: "#e3f4ea", 400: "#4cc27e", 600: "#1e7a45", 900: "#123b25" },
  amber: { 50: "#fbf0e6", 400: "#f0a85a", 600: "#a4570a", 900: "#3f2a12" },
  red: { 50: "#fdedec", 400: "#f97066", 600: "#b42318", 900: "#45191a" },
  blue: { 50: "#e8f1fd", 400: "#6aa7f8", 600: "#175cd3", 900: "#15294d" },
  violet: { 50: "#f1ecfb", 400: "#b49cf0", 600: "#6941c6", 900: "#2c2050" },
};

const p = palette;

// Semantic colour roles. Names are shared by web (CSS variables / Tailwind
// classes) and native (`colors.<role>`).
export const color = {
  light: {
    // Surfaces
    page: p.slate[50],
    card: p.slate[0],
    subtle: p.slate[25], // table heads, quiet panels
    sunken: p.slate[100], // disabled inputs, wells
    hover: p.slate[50], // row/option hover and press
    selected: p.aqua[50],
    overlay: "rgba(11, 16, 32, 0.5)", // behind dialogs and sheets

    // Lines
    border: p.slate[200],
    "border-strong": "#858ea3", // input outlines (3:1 on card and page)
    divider: p.slate[150],

    // Text
    ink: p.slate[900],
    muted: p.slate[600],
    faint: p.slate[500], // placeholders, captions (4.6:1 on card)

    // Primary action
    primary: p.aqua[600],
    "primary-hover": p.aqua[700],
    "primary-soft": p.aqua[50],
    "primary-soft-ink": p.aqua[700],
    "on-primary": p.slate[0],
    focus: p.aqua[500],

    // Chrome: sidebar (web) and title bar (field)
    chrome: p.navy[900],
    "chrome-active": p.navy[700],
    "chrome-ink": p.slate[0],
    "chrome-muted": p.navy[200],
    "chrome-faint": p.navy[300],

    // Status. `x` is text/icon on card, `x-bg` its soft chip, `x-solid` a
    // filled badge or button (white text, AA in both themes).
    success: p.green[600],
    "success-bg": p.green[50],
    "success-solid": p.green[600],
    warning: p.amber[600],
    "warning-bg": p.amber[50],
    "warning-solid": p.amber[600],
    danger: p.red[600],
    "danger-bg": p.red[50],
    "danger-solid": p.red[600],
    info: p.blue[600],
    "info-bg": p.blue[50],
    "info-solid": p.blue[600],
    neutral: p.slate[600],
    "neutral-bg": p.slate[100],
    "neutral-solid": p.slate[600],
    accent: p.violet[600],
    "accent-bg": p.violet[50],
  },
  dark: {
    page: p.slate[950],
    card: p.slate[925],
    subtle: p.slate[850],
    sunken: p.slate[950],
    hover: p.slate[850],
    selected: "#0d2f3a",
    overlay: "rgba(0, 0, 0, 0.6)",

    border: p.slate[800],
    "border-strong": "#646e8c",
    divider: p.slate[850],

    ink: "#e7eaf3",
    muted: "#a3abc2",
    faint: "#8590ab",

    primary: p.aqua[300],
    "primary-hover": p.aqua[200],
    "primary-soft": "#0d2f3a",
    "primary-soft-ink": p.aqua[200],
    "on-primary": p.aqua[950],
    focus: p.aqua[400],

    chrome: p.navy[950],
    "chrome-active": p.navy[800],
    "chrome-ink": p.slate[0],
    "chrome-muted": p.navy[200],
    "chrome-faint": p.navy[300],

    success: p.green[400],
    "success-bg": p.green[900],
    "success-solid": p.green[600],
    warning: p.amber[400],
    "warning-bg": p.amber[900],
    "warning-solid": p.amber[600],
    danger: p.red[400],
    "danger-bg": p.red[900],
    "danger-solid": p.red[600],
    info: p.blue[400],
    "info-bg": p.blue[900],
    "info-solid": p.blue[600],
    neutral: p.slate[400],
    "neutral-bg": p.slate[850],
    "neutral-solid": p.slate[600],
    accent: p.violet[400],
    "accent-bg": p.violet[900],
  },
};

// Record statuses map to one tone everywhere (web chips, PWA, native).
// Keys are the values stored in the database. "new" is work nobody has
// started (needs attention), "in_progress" is under way, "completed" is done.
export const statusTone = {
  new: "warning",
  draft: "warning",
  open: "neutral",
  in_progress: "info",
  pending: "warning",
  overdue: "danger",
  completed: "success",
  approved: "success",
  void: "neutral",
  cancelled: "neutral",
  failed: "danger",
};

// Type. Two contexts share one ramp: the back office reads at `body` (14),
// field screens at `field` (17) for gloves and sunlight.
export const font = {
  sans: '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, "SF Mono", Menlo, monospace',
  weight: { regular: "400", medium: "500", semibold: "600", bold: "700" },
};

// [size px, line-height px]
export const type = {
  overline: [11, 16], // overlines, table heads (uppercase, tracked)
  caption: [13, 18], // captions, breadcrumbs, secondary rows
  body: [14, 20], // back-office body
  lead: [16, 24], // field labels, lead text
  field: [17, 24], // field body, inputs and buttons
  "field-title": [19, 26], // field titles, list primary line
  title: [22, 28], // section titles
  display: [28, 34], // page titles; the field app's large screen title
  "field-meta": [15, 20], // field: second lines, section labels, chips
  hero: [34, 40], // field home: the one big number in the summary card
};

// 4 px grid.
export const space = {
  0: 0,
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
};

export const radius = {
  xs: 4,
  sm: 6,
  control: 8, // back-office inputs and buttons
  card: 12, // back-office cards; field icon chips
  field: 14, // field inputs, buttons, search, toasts
  tile: 16, // field cards, grouped lists and home tiles
  sheet: 18, // dialogs, bottom sheets
  hero: 20, // field home summary card
  pill: 999,
};

// Minimum hit areas and control heights.
export const size = {
  tap: 44, // minimum touch target (WCAG 2.5.5)
  "tap-field": 48, // field app minimum
  "control-sm": 32,
  control: 40,
  input: 42,
  "field-button": 50,
  "field-input": 54,
  header: 56, // field detail bar (back + centred title)
  "bottom-bar": 64, // field tab bar (plus the safe area)
  chip: 44, // field icon chip in tiles and rows
};

// Shadows: [y, blur, alpha]; native also gets an Android `elevation`.
export const elevation = {
  raised: { y: 1, blur: 2, alpha: 0.06, android: 1 }, // cards, tiles
  popover: { y: 4, blur: 12, alpha: 0.1, android: 4 }, // menus, sticky bars
  dialog: { y: 12, blur: 32, alpha: 0.18, android: 8 }, // dialogs, sheets
};

export const motion = {
  fast: 120, // hover, press
  base: 180, // popovers, toasts
  slow: 260, // sheets, page transitions
  easing: "cubic-bezier(0.2, 0, 0, 1)",
  pressScale: 0.97,
};
