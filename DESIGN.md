# DESIGN.md

Design and UI standard for project-management. This document defines how browser-facing UI looks, speaks, and behaves.
- Product rules and access control: AGENT.md
- Release and operations: PROD.md
- Functional and visual testing: TESTING.md

When documents overlap: AGENT.md wins for product behavior, DESIGN.md wins for visual and interaction details.

## Principles
1. **One module, one responsibility.** Dashboard, Ticketing, Project, Performance & Statistics, and User Management stay visually and functionally distinct.
2. **No duplicated features or copywriting.** Each page has its own title, labels, and job.
3. **Non-destructive.** A new page or component must not silently change an existing one.
4. **Accessible by default.** Keyboard, contrast, focus, and touch targets are part of "done".
5. **Deterministic.** No unstated behavior, fake data, or decorative control without a purpose.

## 1. UI Copy Language
All browser-facing text uses US English (`en-US`):
- Navigation labels, page titles, section headings
- Buttons, links, tabs
- Form labels, placeholders, helper text
- Statuses, badges, empty/loading/error states
- Toast notifications
- Modal and popup titles, descriptions, and actions
- Validation and error messages

Copy rules:
- Write for the specific page. Never copy a headline, label, or marketing sentence from another page.
- Enforce **sentence case** consistently across all browser-facing UI copy: titles, headings, labels, buttons, tabs, menus, and greetings (for example: "Good morning, Septian", "Create ticket", "Open tickets", "Save changes"). Capitalize only the first word, proper nouns (e.g., Septian, TRISCO), and official acronyms (e.g., ID, IT, SLA, API, URL).
- Avoid excessive **ALL CAPS** for sentences or long labels; reserve uppercase only for acronyms, codes, or small designated section labels/headers if styled consistently.
- Keep punctuation and spacing clean: never add a space before a comma, period, colon, or question mark (e.g., "Good morning, Septian", not "Good morning , Septian").
- Use plain, specific language. Prefer "Create project" over "Get started".
- Keep greetings brief and professional for internal operations tools (e.g., "Welcome back, Septian"), followed immediately by operational context.
- Error copy states what happened and what to do next. Keep field errors next to the field and add a form-level error when needed.
- Do not use decorative emoji in UI text. Use a relevant icon with an accessible label instead.
- Format numbers, dates, and currency with `en-US` conventions and an explicit timezone where time matters.
- No fabricated statistics, testimonials, or feature claims. If data is not real, omit it or label it as a placeholder.
- New or edited pages must ship `en-US` copy. Do not add new copy in another language.

## 2. Single-Screen Fit (100dvh)
Feature pages, especially the Dashboard, fit in one viewport with no page scroll down.
- The page shell uses `100dvh` (`h-dvh`) and prevents page-level scrolling (`overflow-hidden`).
- Use a grid with explicit rows, for example `grid-rows-[auto_minmax(0,1fr)_auto]` for topbar, content, and footer.
- Every scrollable child gets `min-h-0` plus its own `overflow-y-auto`. Only designated areas (for example a table body) may scroll.
- Never rely on a fixed pixel height that breaks at zoom or on small screens. Use `minmax(0, 1fr)` and flexible containers.
- Respect mobile safe areas with `env(safe-area-inset-*)`.
- If content does not fit, reduce density, paginate, or move detail into a drawer. Do not let the page scroll.
- Verify at `1280x720` and `1440x900` desktop, plus at least one phone viewport.

## 3. Color & Unified Canvas

### 3.1 Five blue gradients for the shell
The shell and primary UI use five blue levels defined in `resources/css/app.css`:

| Token | Hex | Typical use |
| :--- | :--- | :--- |
| `brand-50` | `#f0f6fc` | Quiet surfaces, subtle active fills |
| `brand-100` | `#d9e8f5` | Borders, subtle fills |
| `brand-300` | `#7fa8d4` | Decorative fills only, not UI boundaries |
| `brand-600` | `#1d5fa8` | Primary actions, active marks, functional borders |
| `brand-900` | `#003876` | Primary text, pressed/active dark state, brand anchor |

Rules:
- Keep the shell within this blue family. Do not introduce purple or unrelated hues into the shell.
- `brand-600` on white is `6.45:1`, passing AA for normal text. `brand-900` remains the primary text color at `11.49:1`.
- `brand-300` on white is `2.48:1`. Use it for decorative fills only, never for component borders, icons, or focus rings.
- Gold `#FCB827` belongs to the TRISCO logo only. On white it is `1.75:1`, so never use it for UI text.
- Body text must reach `4.5:1`. Component borders, icons, and focus rings must reach `3:1`.
- Semantic colors (success, warning, danger) may sit outside the five blues, but use them sparingly and always pair color with text or an icon.

### 3.1a Unified Canvas Surfaces (replaces floating card layout)
Neutral surfaces with TRISCO blue as the accent, structured as a single continuous workspace rather than scattered floating cards.
- **Single full content canvas**: Inside the main content area, use one unified full-bleed surface (`bg-white` or calm light neutral surface) divided internally by hairline borders (`border-b`, `border-r`, `divide-y` using `slate-200` / `brand-100`) instead of wrapping every section in separate floating cards with drop shadows or empty margin gaps.
- **No floating KPI cards across pages**: Do not place boxed or floating KPI card grids above charts or tables. Replace them with a single compact inline summary strip integrated directly into the top of the canvas (separated by a thin `border-b`), using `tabular-nums`.
- **Text hierarchy**: Primary text uses `slate-900` (or `brand-900` where designated); secondary text uses `slate-500`.
- **Accent usage**: Keep blue for primary actions (`brand-600`), active navigation accents, focus rings, and auth brand panels—not as heavy background fills across every surface.

### 3.2 Varied chart colors
Charts must not reuse the five blue tokens as a uniform palette.
- Use a qualitative, colorblind-safe palette so every series or category is distinguishable by hue and lightness.
- Keep a stable color-to-category mapping within a page.
- Adjacent chart segments need at least `3:1` contrast against each other.
- Never rely on color alone: include a legend, direct labels, and an accessible table or text summary.
- Chart color choices are per chart, with a written reason when a non-default palette is used.

### 3.3 Chart & Data Visualization Motion
- **Trigger**: Animate charts automatically on initial mount/refresh and whenever active filters or date ranges change.
- **Motion per chart type**:
  - **Bar charts**: Bars grow smoothly from `0` to target values vertically or horizontally with a subtle stagger (`30–50ms`) between bars.
  - **Donut/Pie charts**: Segments sweep radially clockwise from `0%` to final proportions with smooth central number transitions.
  - **Line/Trend charts**: Trend lines draw smoothly from left to right, followed by point markers appearing cleanly.
  - **Progress bars**: Fill bars expand smoothly from `0%` to target percentages.
- **Timing & easing**: Use `450ms–700ms` duration with crisp easing (`cubic-bezier(0.22, 1, 0.36, 1)` or `ease-out`). Do not use bouncy or elastic animations.
- **Performance & accessibility**: Animate GPU-friendly properties (`transform`, `opacity`, SVG `stroke-dashoffset`) without layout shifts, and always respect `prefers-reduced-motion: reduce`.

### 3.4 Tailwind CSS & React Anti-AI Rules
- **Avoid default AI utility stacking**: Do not reflexively repeat `rounded-xl shadow-sm p-6 gap-6` on every container. Use compact, utilitarian spacing (`p-3`/`p-4`, `gap-3`/`gap-4`) on operational views.
- **Borders over drop shadows**: Separate sections inside the unified canvas using directional rules (`border-b`, `border-r`, `divide-y`) rather than floating shadows.
- **Seamless table headers**: Never separate the table header from its rows with a horizontal border or a boxed header block. Keep header and body on the same canvas, distinguished by typography, spacing, and alignment only.
- **Tabular & monospace precision**: Apply `tabular-nums` to numbers, counts, and timestamps, and `font-mono text-xs` to IDs, ticket numbers, and technical codes where helpful.
- **Shared React primitives**: Reuse shared React components (`.tsx`) for page headers, inline summary strips, filter bars, status indicators, and empty states so styling does not drift across pages. Keep design tokens centralized in `resources/css/app.css`.

## 4. Oval Buttons & Interactive Icons
Buttons:
- Every button is modern oval or softly rounded: `rounded-full` or a consistent soft radius. Never sharp square corners.
- Minimum touch target: `44x44px`. Icon-only buttons keep a `44px` hit area even when the icon is smaller.
- Use native `<button>` for actions and `<a href>` for navigation.
- Provide distinct hover, active, focus-visible, and disabled states. Disabled controls use `cursor: not-allowed`; enabled controls use `cursor: pointer`.
- The focus ring must be visible and at least `3:1` against its surroundings.

Icons:
- Use one modern, consistent icon family chosen for relevance, not for its library look.
- Every icon-only control needs `aria-label` and a matching `title`.
- Decorative icons use `aria-hidden="true"`.
- Micro-interactions stay subtle: short transitions (roughly `150–200ms`), no endless animation.
- Respect `prefers-reduced-motion: reduce`.

## 5. Hideable Sidebar & Navigation
- The sidebar can be hidden and shown again smoothly, on every page.
- The toggle is a real button with `aria-expanded` and `aria-controls`. Keyboard operation must work.
- When collapsed, destinations remain reachable as icons with accessible names and tooltips.
- The active destination is marked by shape or weight plus color, never color alone. Avoid heavy solid-filled full pills (`rounded-full` solid dark blue) that break visual rhythm; prefer a subtle tinted background (`brand-50`) paired with a crisp left accent border (`border-l-2 border-brand-600`) and stronger text weight (`font-medium`).
- Render nested sub-menus (such as under Settings) with a thin vertical hierarchy guide (`border-l ml-3 pl-3`) and smooth expand/collapse transitions (`duration-200`).
- Provide a back control on detail views, drawers, and panels. Route back to a safe parent when there is no history.
- On mobile, the sidebar becomes a drawer or sheet: overlay, `Escape` closes, focus returns to the trigger.
- The topbar holds global search, notifications, and the user menu. Global search is cross-module; table search stays local to its table.

## 6. Smart Table User Management & Custom Popup
The User Management table is the only module with this pattern.
- No KPI cards above the table.
- The table container is locked to the remaining viewport height (`flex-1 min-h-0`); the page itself does not scroll.
- Sticky header, scrollable body, and a clearly visible scrollbar (styled with sufficient contrast).
- Infinite scroll with a loading row and an explicit end state.
- Local search and filters apply only to this table.
- Row checkboxes with select-all and indeterminate state, plus a bulk action bar showing the selected count.
- Columns: user identity, department, role, status. Each row has edit and delete icon buttons with accessible names.
- Every data state exists: empty, loading, error, and filtered-to-zero.

Add and edit user rules:
- Add and edit happen in a custom popup, never a new page.
- Full-screen overlay with backdrop blur around `20–30%` (target `~25%`).
- The popup traps focus, closes with `Escape` or a close button, and returns focus to the trigger.
- Lock page scroll while open.
- Validation is inline per field and summarized at form level when needed.
- Delete uses a separate Custom Modal confirmation.

## 7. Notifications & Modals
Notifications:
- The topbar bell shows a count or status for the currently signed-in user, filtered by role and department from the backend. Never show fake counts.
- Toasts use Sonner, floating at the side of the screen in a consistent position.
- When `2–3` notifications appear, they stack neatly downward and disappear one by one in order, not as a block.
- Toast copy is specific to the event. Do not reuse the same generic message across pages.
- Notification types: success, error, info. Pair color with an icon and text.
- Real events only: assignment, status change, user update, and similar actions that actually happened.

Modals:
- Confirmation actions use a Custom Modal. Never use browser `alert`/`confirm` or SweetAlert.
- Every modal has a clear title, a description, a primary action with a specific verb, and a cancel action.
- `Escape` closes it, focus is trapped inside, and focus returns to the trigger afterward.
- Destructive confirmations use danger styling plus explicit text about what will be deleted.

## 8. Accessibility & Quality Baseline
- WCAG AA contrast: `4.5:1` for normal text, `3:1` for large text and UI components (borders, icons, focus rings).
- Every interactive element is keyboard-reachable and operable, with a visible focus indicator.
- Every icon-only control has an accessible name (`aria-label` plus matching `title`).
- Touch targets are at least `44x44px`.
- All motion respects `prefers-reduced-motion: reduce`.
- Every data view has empty, loading, error, and filtered-to-zero states where applicable.
- No fabricated data, no dead controls, and no text that escapes its container at any supported breakpoint.
- Light and dark themes are both verified; a shipped theme that breaks is a defect.

## 9. Delivery Checklist
- [ ] Copy uses sentence case consistently, with no space before commas, periods, colons, or question marks.
- [ ] No excessive ALL CAPS; uppercase is limited to acronyms, codes, or small designated labels.
- [ ] No floating or boxed KPI card grids: one canvas with a compact inline summary strip (`tabular-nums`).
- [ ] Sections inside the canvas are separated by hairline borders, not drop shadows or empty margins.
- [ ] Charts animate on mount, refresh, and filter/date-range change (`450–700ms`, crisp easing), with reduced motion respected.
- [ ] Table headers are seamless: no horizontal border or boxed block between header and rows.
- [ ] Sidebar active state uses `brand-50` tint + `border-l-2 border-brand-600` + `font-medium`, with nested hierarchy guides.
- [ ] Page fits within `100dvh` at `1280x720` and `1440x900`, plus at least one phone viewport, without page-level scroll.
- [ ] Light and dark themes checked; contrast, focus, keyboard, and 44px targets verified.
- [ ] `npm run typecheck`, `npm run build`, and `php artisan test` pass before delivery.
