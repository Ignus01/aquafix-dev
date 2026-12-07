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

## Not done / follow-ups

- Native dark mode: tokens exist (`darkColors`); the app stays `userInterfaceStyle: "light"` until screens are checked on a device.
- Native release APK not built, at the user's request: the native app was verified with typecheck, lint and unit tests (the JS bundle also compiles with `expo export --platform android`).
- Remaining per-screen polish in less-used back-office pages (billing, logger data) only got the token migration.
