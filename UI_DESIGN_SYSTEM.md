# BondIQ — UI Design System

## 1. Visual Direction
BondIQ adopts a calm, editorial institutional-fintech aesthetic designed for extended analytical reading, clear numerical hierarchy, and full Light/Dark parity without generic neon accents or visual clutter.

## 2. Semantic Colour Tokens
Defined as CSS custom properties in [frontend/src/index.css](file:///h:/YUBI2/frontend/src/index.css) and mapped in [frontend/tailwind.config.js](file:///h:/YUBI2/frontend/tailwind.config.js).

### Light Mode (Default for First-Time Users)
| Token | Hex | Usage |
|---|---|---|
| `--color-canvas` | `#F4F1E9` | Warm ivory application background |
| `--color-surface` | `#FFFFFF` | Primary cards, tables, modals, sidebar |
| `--color-surface-muted` | `#FAF8F3` | Secondary panels, table headers, callouts |
| `--color-ink` | `#252D29` | Primary charcoal body & heading text |
| `--color-ink-muted` | `#5D6962` | Secondary labels and descriptions |
| `--color-accent` | `#183C35` | Deep forest green primary CTAs & active highlights |
| `--color-sage` | `#80A995` | Secondary chart series & subtle accents |
| `--color-positive` | `#156F4B` | Accessible dark green (premium/success) |
| `--color-negative` | `#B33A3A` | Accessible muted red (discount/error) |
| `--color-line` | `#DFD9CD` | Subtle warm grey 1px borders |

### Dark Mode (`.dark`)
| Token | Hex | Usage |
|---|---|---|
| `--color-canvas` | `#17221F` | Deep charcoal-green background |
| `--color-surface` | `#1E2C28` | Primary card/table/sidebar surface |
| `--color-surface-muted` | `#243430` | Elevated/secondary panels |
| `--color-ink` | `#EFF3F1` | Soft white primary text |
| `--color-ink-muted` | `#A1B3AB` | Muted sage-grey secondary text |
| `--color-accent` | `#8EC1A8` | Light sage green primary accent |
| `--color-positive` | `#6ED2A4` | Dark-mode accessible positive status |
| `--color-negative` | `#F08A8A` | Dark-mode accessible negative status |
| `--color-line` | `#31443E` | Subtle dark green-grey borders |

## 3. Typography Scale
Bundled locally via `@fontsource/plus-jakarta-sans` (400/500/600/700) and `@fontsource/ibm-plex-mono` (400/500/600) with `tabular-nums`:
- **Hero / Page Headings**: `28px–44px` (`font-bold tracking-tight`)
- **Section Headings**: `20px–24px` (`font-semibold`)
- **Card Headings**: `17px–18px` (`font-semibold`)
- **Body Text**: `15px–16px` (`leading-relaxed`)
- **Secondary Labels / Table Headers**: `13px–14px`
- **Financial Metrics**: `20px–28px` `IBM Plex Mono` (`tabular-nums`)

## 4. Theme Persistence & Anti-Flash
- `ThemeProvider` ([ThemeContext.tsx](file:///h:/YUBI2/frontend/src/contexts/ThemeContext.tsx)) supports `light`, `dark`, and `system` modes, persisting to `localStorage('bondiq-theme')` and syncing to `PATCH /api/auth/preferences` when signed in.
- [frontend/index.html](file:///h:/YUBI2/frontend/index.html) runs an inline pre-paint script in `<head>` to apply `.dark` before React mounts, preventing theme flash.
- Recharts charts consume theme-aware `chartPalette` from `useTheme()`.

## 5. Reusable UI Components (`frontend/src/components/ui/`)
- `Button`, `Input`, `Select`, `Card` (`CardHeader`, `CardTitle`, `CardDescription`, `CardContent`), `MetricCard`, `Dialog`, `Tooltip` (click + focus + hover accessible), `StatusBadge`, `ThemeToggle`, `LoadingState`, `ErrorState`, `EmptyState`.
