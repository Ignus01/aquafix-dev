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
| `chrome`, `chrome-active`, `chrome-ink`, `chrome-muted`, `chrome-faint` | navy frame: the back-office sidebar and the field title bar |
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
| `display` | 28/34 | page titles |

IBM Plex Sans / Plex Mono (IDs, numbers in grids).

### Space, radius, size, elevation, motion

- **Space**: 4 px grid (Tailwind's default spacing scale matches).
- **Radius**: `control` 8 (back-office inputs/buttons), `card` 12 (cards; field inputs/buttons), `sheet` 18 (field tiles, dialogs, sheets), `pill`.
- **Size**: tap targets ≥ 44 px (`tap`), ≥ 48 px in the field apps (`tap-field`); controls 40 (back office) / 50–54 (field).
- **Elevation**: `raised` (cards, tiles), `popover` (menus, sticky bars, title bar), `dialog` (dialogs, sheets, floating New button). Web `shadow-raised` …; native `...elevation.raised`.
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
| Navigation | `Sidebar`, `PageHeader`, tabs | `Header`, bottom Home bar, `Tile` | `Header`, `HomeBar`, home `Tile` |
| Empty / loading | grid empty row, `loading.tsx` | `Empty`, `SkeletonList` | `Empty`, `Loading` |

### Rules of thumb

- One primary button per screen; destructive actions use `danger` and a confirmation.
- Field screens: the main thing first (what + status), then where/when, then who/notes; long text clamps to two lines in lists.
- Never use colour alone; never put `text-white` on a token that changes in dark mode (use `text-on-primary`, `text-chrome-ink`, or a `-solid` fill).
- Grading colours come from the database (`hex_colour`) and are drawn as-is.
