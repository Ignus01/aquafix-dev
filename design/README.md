# AquaFix design system

One set of tokens and components for the three AquaFix front ends:

| Surface | Where | How it gets the tokens |
| --- | --- | --- |
| Back office (desktop) | `web/src/app/admin/**` | `web/src/app/tokens.css` → Tailwind classes (`bg-card`, `text-muted`, …) |
| Field PWA (`/m`) | `web/src/app/m/**` | same CSS variables and classes |
| Native field app | `mobile/src/**` | `mobile/src/ui/tokens.ts` via `mobile/src/ui/theme.ts` (`colors.primary`, `type.field`, …) |

## Tokens

`design/tokens.mjs` is the only place colours, type, spacing, radius, sizes, elevation and motion are defined. After editing it run

```powershell
node design/build.mjs
```

to regenerate `web/src/app/tokens.css` and `mobile/src/ui/tokens.ts` (never edit those by hand). `node design/build.mjs --check` fails if either is stale **or** if any listed text/background pair drops below WCAG AA in light or dark — run it before committing token changes.

### Colour roles

Screens use roles, never hex. Web class names and native keys match (`border-strong` ↔ `borderStrong`).

| Role | Use |
| --- | --- |
| `page`, `card`, `subtle`, `sunken`, `hover`, `selected`, `overlay` | surfaces: app background, cards/panels, table heads, disabled wells, row hover/press, selected rows, dialog scrim |
| `border`, `border-strong`, `divider` | card/table lines; **input outlines** (3:1 non-text contrast); list separators |
| `ink`, `muted`, `faint` | primary text; secondary text; placeholders and captions |
| `primary`, `primary-hover`, `on-primary`, `primary-soft`, `primary-soft-ink`, `focus` | the main action, links, selected tabs; text on a primary fill; soft brand tint; focus ring |
| `chrome`, `chrome-active`, `chrome-ink`, `chrome-muted`, `chrome-faint` | navy frame: the back-office sidebar (the field apps no longer use it) |
| `success` `warning` `danger` `info` `neutral` (+ `-bg`, `-solid`) | status. Plain = text/icon on a card, `-bg` = soft chip, `-solid` = filled badge with white text |

Dark mode: every role has a dark value. The web follows the OS and can be pinned per browser with the Auto / Light / Dark switch at the bottom of the sidebar (`data-theme` on `<html>`, see `web/src/app/theme.tsx`). The native app stays light for now (outdoor use); `darkColors` is generated and ready.

### Status → tone (one meaning everywhere)

| Status | Tone |
| --- | --- |
| `new`, `draft`, `pending` | warning — nobody has started it |
| `in_progress` | info — under way |
| `completed`, `approved` | success |
| `overdue`, `failed` | danger |
| `open`, `void`, `cancelled` | neutral |

Web: `<StatusChip tone={STATUS_TONE[status]}>` (`web/src/app/admin/status-chip.tsx`). PWA: `StatusPill` (`web/src/app/m/ui.tsx`). Native: `StatusPill` / `statusColours()` (`mobile/src/ui`). Chips always show the label as well as the colour.

### Type

| Token | px | Use |
| --- | --- | --- |
| `overline` | 11/16 | table heads, section labels (uppercase, tracked) |
| `caption` | 13/18 | breadcrumbs, meta |
| `body` | 14/20 | back-office text |
| `lead` | 16/24 | field labels |
| `field` | 17/24 | field body, inputs, buttons |
| `field-title` | 19/26 | field list titles, title bar |
| `title` | 22/28 | section titles |
| `display` | 28/34 | page titles; the field apps' large screen title |
| `field-meta` | 15/20 | field: second lines, section labels |
| `hero` | 34/40 | field home: the one big number in the summary card |

IBM Plex Sans / Plex Mono (IDs, numbers in grids).

### Space, radius, size, elevation, motion

- **Space**: 4 px grid (Tailwind's default spacing scale matches).
- **Radius**: `control` 8 (back-office inputs/buttons), `card` 12 (back-office cards; field icon chips), `field` 14 (field inputs, buttons, search, toasts), `tile` 16 (field cards, grouped lists, tiles), `sheet` 18 (dialogs, sheets), `hero` 20 (field home summary card), `pill`.
- **Size**: tap targets ≥ 44 px (`tap`), ≥ 48 px in the field apps (`tap-field`); controls 40 (back office) / 50–54 (field); field tab bar 64 + safe area (`bottom-bar`); icon chip 44 (`chip`).
- **Elevation**: `raised` (back-office cards), `popover` (menus), `dialog` (dialogs, sheets, floating New button). Field cards use a 1 px line instead of a shadow. Web `shadow-raised` …; native `...elevation.raised`.
- **Motion**: 120 / 180 / 260 ms, `ease-standard`; press feedback scales to 0.97. `prefers-reduced-motion` turns transitions off on the web.

## Components

| Component | Back office | Field PWA | Native |
| --- | --- | --- | --- |
| Buttons | `primaryButtonClass`, `secondaryButtonClass`, `dangerButtonClass`, `ghostButtonClass`, `smallPrimaryButtonClass` (`admin/ui.ts`) | `mBtnPrimary`, `mBtnStrong`, `mBtnSecondary` | `<Button kind="primary" \| "strong" \| "secondary" \| "danger">` |
| Inputs / selects | `inputClass`, `cellInputClass` | `mInput`, `mLabel` | `Input`, `SelectField`, `Label` |
| Grid / lists | `<Grid>` (`admin/grid`) | list rows + `SearchBox` | `Row`, `SearchBox`, `FlatList` |
| Status | `StatusChip`, `StatusBadge` | `StatusPill` | `StatusPill`, `GradingPill`, `Badge` |
| Dialogs | `admin/grid/confirm.tsx`, `admin/modal.tsx`, `admin/drawer.tsx` | `ConfirmDialog`, `Sheet` | `ConfirmDialog`, `Sheet` |
| Toasts / banners | — | `SavedToast`, `OfflineBanner` | home banners |
| Navigation | `Sidebar`, `PageHeader`, tabs | `Header` (large title / back bar), `TabBar`, `Tile`, `Section` | `Header` (`large` / `back`), `TabBar` (alias `HomeBar`), `Tile`, `Section` |
| Cards / grouped lists | — | `mCard`, `mList` + `mListRow` | `Card`, `CardList` + `Row` |
| Floating action | — | `mFab` | `NewButton` |
| Empty / loading | grid empty row, `loading.tsx` | `Empty`, `SkeletonList` | `Empty`, `Loading` |

## Field apps (PWA and native)

The field look follows the "AquaFix Field Redesign" mockup: calm, white
surfaces on a cool grey page, one teal accent, nothing decorative.

- **No coloured header.** Top-level screens (Home and the tabs, forms) show a large `display` title on the page, with a muted `field-meta` subtitle. Screens reached from a list get a quiet bar on the page colour: teal back chevron, centred 16 px title.
- **Tab bar, not a lone Home button.** Home, Inspect (inspection writers), Incidents, Stock, Sites. Active tab teal, the rest muted; Sites carries a red count while locations are off. 64 px plus the safe area, translucent card colour with a top line.
- **Home leads with today.** A teal summary card (`rounded-hero`): sync state (native), open instructions (or sites operational for non-writers), sites on / off. A red-chipped alert card lists sites that are off. Then the `Work` section of tiles.
- **Tiles**: card, 44 px teal-soft icon chip top left, 17 px semibold label, a muted line of detail, count badge top right (teal; red when something is wrong).
- **Lists are grouped cards**: one card per list, dividers between rows, first/last rows rounded. Row order: where + when (14 px muted, pin icon) → what (17 px semibold, two lines max) → note (two lines) → status chip + who.
- **Filter chips** for list toggles: 40 px pills; the active one is ink-filled (`bg-ink text-page`).
- **Sites**: a summary card with an on/off meter, then *Not operational* and *Operational* groups; status dots have a soft halo ring and the word On / Off is always written.
- **Buttons** `rounded-field`, 50 px; the floating New / Report button is a 52 px teal pill above the tab bar. Toasts are ink with a green check.

### Rules of thumb

- One primary button per screen; destructive actions use `danger` and a confirmation.
- Field screens: where/when, then what, then the note and status + who; long text clamps to two lines in lists.
- Never use colour alone; never put `text-white` on a token that changes in dark mode (use `text-on-primary`, `text-chrome-ink`, or a `-solid` fill).
- Grading colours come from the database (`hex_colour`) and are drawn as-is.
