# BondIQ — UI & UX Audit

## 1. Visual & Structural Problems Identified in Current Application

1. **No Public Landing Page or Authentication Gate**:
   - Visiting `/` drops unauthenticated users straight into an internal dark dashboard with no explanation of what a bond is, how BondIQ works, or how to understand fixed-income concepts.
   - Zero authentication, user sessions, or per-user data isolation exist (`frontend/src/App.tsx` renders `DashboardPage` unconditionally).

2. **Overly Dark, Cramped, Generic Aesthetic**:
   - The current palette uses dark navy (`#060A13`, `#0B1120`, `#151F32`) with bright cyan (`#38BDF8`) and neon emerald/amber highlights, creating visual fatigue and a generic dark-admin appearance.
   - No light mode or system theme support exists; dark mode is forced everywhere.

3. **Typography & Hierarchy Issues**:
   - Uses default `Inter` / `JetBrains Mono` without bundled font loading and relies heavily on `text-xs` (`12px`) and `text-[11px]` (`11px`) across headers, catalog lists, metadata, and tables.
   - On Bond Details (`frontend/src/pages/BondDetailsPage.tsx`), all 8 financial metrics sit in an undifferentiated 4x2 grid of equal-sized small boxes (`p-3`, `text-xs`), giving Face Value, Clean Price, Duration, and Convexity identical visual weight.

4. **Cramped Bond Catalogue + Details Split**:
   - `BondDetailsPage.tsx` forces a `4/8` split where the Bond Catalogue sits in a narrow scrolling list (`max-h-[820px]`) with 11px text, no currency/maturity/coupon/status filters, no sorting, and no dedicated mobile card layout.

5. **Cash-Flow Chart Readability Defect**:
   - `BondDetailsPage.tsx` plots Coupon, Principal, and PV on a single linear Y-axis (`BarChart`). Because the final principal redemption (e.g., ₹10,000 or ₹1,000,000) is 12–25x larger than periodic coupons (e.g., ₹400–₹800), intermediate coupon bars look tiny and hard to compare.

6. **Incomplete Routing & Navigation**:
   - Navigation relies solely on React `useState<PageId>` instead of URL routes (`/`, `/login`, `/register`, `/app/*`), breaking browser back/forward, deep linking, and refresh persistence.
   - Missing dedicated **Learn Financial Concepts** and **Settings** views inside the app shell.

7. **Component & Accessibility Gaps**:
   - Pages style inputs, selects, buttons, modals, and tables inline with inconsistent heights/radii.
   - Tooltips/explanations for financial terms are minimal or absent inside the Calculator and Sensitivity views.
