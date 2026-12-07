# Design system rollout (December 2026)

The AquaFix design system (`design/README.md`) now drives the back office, the `/m` field PWA and the native field app. Screenshots: `screenshots/before/` and `screenshots/after/` (taken against the local Supabase stack).

## What was there

- **Back office**: a decent token start (Tailwind `@theme` colours in `globals.css`), but no dark mode, ~120 hard-coded `bg-white` / `bg-black/[.04]` / `text-white` classes, input outlines at 1.6:1 (below the 3:1 WCAG minimum), and five hand-rolled status badges with different colours for the same status.
- **Field PWA**: its own palette, ~160 hex values inline (`text-[#5b6480]` …), an indigo header unrelated to the back office, green Save buttons with white text at 3.0:1, solid status pills at 2.6:1, a black "Proceed" button, a 20 px close button.
- **Native app**: a copy of the PWA palette in `theme.ts`, plus stray hex in screens.
- **Status colours disagreed**: "New" was amber in the back office and grey in the field; "In progress" teal vs blue.
- **Field lists**: incident type and reporter truncated to "Building …" because the date shared their line; long comments filled the screen (about 1½ incidents visible).

## What changed

- **One token source** `design/tokens.mjs` → generated `web/src/app/tokens.css` (CSS variables, light + dark, Tailwind classes) and `mobile/src/ui/tokens.ts`. `npm run tokens:check` fails on stale output or any pair below WCAG AA (62 pairs, both themes).
- **Dark mode** for the whole web app: follows the OS, with an Auto / Light / Dark switch in the sidebar. Inputs, grids, dialogs, chips and charts' tooltip all use theme-aware tokens.
- **One status language**: `StatusChip` (web) and `StatusPill` (PWA, native) share the tone map new → warning, in progress → info, completed → success, overdue → danger.
- **Brand unified**: navy chrome for the sidebar and the field title bar (PWA theme colour too), aqua primary for actions everywhere. Green is now only "success".
- **Accessibility**: input outlines 3.3:1; visible keyboard focus ring; `prefers-reduced-motion`; field back/close buttons 48/44 px; checkbox rows 48 px; role/state on native buttons and checkboxes; tile accessible names include counts.
- **Field flows**: incident rows lead with what + status, then where/when, who, and a two-line note (about 3 incidents per screen); home tiles with soft icon discs and red counts only for problems (sites off); Stock home reuses the same tile; restyled offline page (service-worker cache bumped to v2).
- **Component recipes**: `dangerButtonClass`, `ghostButtonClass` (admin); `mBtnPrimary` / `mBtnStrong` / `mBtnSecondary` (PWA); `<Button kind="primary|strong|secondary|danger">` (native, old kind names still work).

No behaviour, data access or schema changed.

## Field redesign (second pass)

The `/m` PWA and the native app were moved towards the "AquaFix Field Redesign" mockup (screens in `screenshots/field-redesign/`):

- New tokens: radii `field` 14, `tile` 16, `hero` 20; type `field-meta` 15/20 and `hero` 34/40; sizes `chip` 44 and the tab bar (`bottom-bar`). Colours are unchanged (the mockup's teal sits within the existing aqua ramp, and the existing pairs keep AA).
- The navy title bar is gone from the field apps: large titles on top-level screens, a quiet back bar on detail screens. Browser theme colour is now the page colour.
- A bottom tab bar (Home, Inspect, Incidents, Stock, Sites) replaces the lone Home button; on the PWA the layout reads the same roles and location status as Home to show Inspect and the Sites count. Native tab presses go back to Home first and then open the tab, so the stack stays shallow.
- Home leads with a teal summary card (open instructions, sites on/off; native also shows sync state) and an alert card for sites that are off, then left-aligned tiles with a line of detail.
- Lists are grouped cards (`mList` / `CardList`); incident and inspection rows lead with where + when, then what, the note, status + who. "Only my incidents" is drawn as All / Only mine filter chips (same state).
- Sites shows an on/off meter and groups off sites first; status dots have a halo and the word On / Off.
- Search 50 px, buttons and inputs `rounded-field`, ink toast with a green check, sheets with a plain title bar.

Not done from the mockup: target bands and unit hints on readings (needs the quality-parameter limits on the capture screen, which is a behaviour change), the Stock "running low" summary (no such data on the phone yet), and the greeting by name.

## Not done / follow-ups

- Native dark mode: tokens exist (`darkColors`); the app stays `userInterfaceStyle: "light"` until screens are checked on a device.
- Native release APK not built, at the user's request: the native app was verified with typecheck, lint and unit tests (the JS bundle also compiles with `expo export --platform android`). The field redesign has not been seen on a device.
- Remaining per-screen polish in less-used back-office pages (billing, logger data) only got the token migration.
