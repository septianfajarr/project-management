# DESIGN.md

Design and UI standard for **project-management**.
This document defines how browser-facing UI looks, speaks, and behaves.

- Product rules and access control: `AGENT.md`
- Release and operations: `PROD.md`
- Functional and visual testing: `TESTING.md`

When documents overlap: `AGENT.md` wins for product behavior, `DESIGN.md` wins for visual and interaction details.

## Principles

1. **One module, one responsibility.** Dashboard, Ticketing, Project, Performance & Statistics, and User Management stay visually and functionally distinct.
2. **No duplicated features or copywriting.** Each page has its own title, labels, and job.
3. **Non-destructive.** A new page or component must not silently change an existing one.
4. **Accessible by default.** Keyboard, contrast, focus, and touch targets are part of "done".
5. **Deterministic.** No unstated behavior, fake data, or decorative control without a purpose.

## 1. UI Copy Language

All browser-facing text uses **US English (`en-US`)**:

- Navigation labels, page titles, section headings
- Buttons, links, tabs
- Form labels, placeholders, helper text
- Statuses, badges, empty/loading/error states
- Toast notifications
- Modal and popup titles, descriptions, and actions
- Validation and error messages

Copy rules:

- Write for the specific page. Never copy a headline, label, or marketing sentence from another page.
- Use plain, specific language. Prefer "Create project" over "Get started".
- Error copy states what happened and what to do next. Keep field errors next to the field and add a form-level error when needed.
- Do not use decorative emoji in UI text. Use a relevant icon with an accessible label instead.
- Format numbers, dates, and currency with `en-US` conventions and an explicit timezone where time matters.
- No fabricated statistics, testimonials, or feature claims. If data is not real, omit it or label it as a placeholder.
- New or edited pages must ship en-US copy. Do not add new copy in another language.

## 2. Single-Screen Fit (`100dvh`)

Feature pages, especially the **Dashboard**, fit in one viewport with **no page scroll down**.

- The page shell uses `100dvh` (`h-dvh`) and prevents page-level scrolling (`overflow-hidden`).
- Use a grid with explicit rows, for example `grid-rows-[auto_minmax(0,1fr)_auto]` for topbar, content, and footer.
- Every scrollable child gets `min-h-0` plus its own `overflow-y-auto`. Only designated areas (for example a table body) may scroll.
- Never rely on a fixed pixel height that breaks at zoom or on small screens. Use `minmax(0, 1fr)` and flexible containers.
- Respect mobile safe areas with `env(safe-area-inset-*)`.
- If content does not fit, reduce density, paginate, or move detail into a drawer. Do not let the page scroll.
- Verify at 1280x720 and 1440x900 desktop, plus at least one phone viewport.

## 3. Color

### 3.1 Five blue gradients for the shell

The shell and primary UI use five blue levels defined in `resources/css/app.css`:

| Token | Hex | Typical use |
| --- | --- | --- |
| `brand-50` | `#f0f6fc` | Quiet surfaces, start of the page canvas gradient |
| `brand-100` | `#d9e8f5` | Borders, subtle fills |
| `brand-300` | `#7fa8d4` | Decorative fills only, not UI boundaries |
| `brand-600` | `#1d5fa8` | Primary actions, active marks, functional borders |
| `brand-900` | `#003876` | Primary text, pressed/active dark state, brand anchor |

Rules:

- Keep the shell within this blue family. Do not introduce purple or unrelated hues into the shell.
- `brand-600` on white is **6.45:1**, passing AA for normal text. `brand-900` remains the primary text color at **11.49:1**.
- `brand-300` on white is **2.48:1**. Use it for decorative fills only, never for component borders, icons, or focus rings.
- Gold `#FCB827` belongs to the TRISCO logo only. On white it is **1.75:1**, so never use it for UI text.
- Body text must reach 4.5:1. Component borders, icons, and focus rings must reach 3:1.
- Semantic colors (success, warning, danger) may sit outside the five blues, but use them sparingly and always pair color with text or an icon.

### 3.1a Hybrid surfaces (approved)

Neutral surfaces with TRISCO blue as the accent.

- Page background: the five-level brand gradient (`app-canvas` in `resources/css/app.css`), light at the top-left and deepest at the bottom-right. Content sits on top in cards.
- Cards and panels: white (or white at 85% over the gradient) with `slate-200`/`brand-300` borders.
- Primary text: `slate-900`; secondary text: `slate-500`.
- Blue stays for primary actions (`brand-600`), active navigation (`brand-900`), focus rings, and the auth brand panel.
- The five blue levels remain the brand accent scale, not the fill for every surface.

### 3.2 Varied chart colors

Charts must **not** reuse the five blue tokens as a uniform palette.

- Use a qualitative, colorblind-safe palette so every series or category is distinguishable by hue and lightness.
- Keep a stable color-to-category mapping within a page.
- Adjacent chart segments need at least 3:1 contrast against each other.
- Never rely on color alone: include a legend, direct labels, and an accessible table or text summary.
- Chart color choices are per chart, with a written reason when a non-default palette is used.

## 4. Oval Buttons & Interactive Icons

### Buttons

- Every button is modern oval or softly rounded: `rounded-full` or a consistent soft radius. Never sharp square corners.
- Minimum touch target: **44x44px**. Icon-only buttons keep a 44px hit area even when the icon is smaller.
- Use native `<button>` for actions and `<a href>` for navigation.
- Provide distinct `hover`, `active`, `focus-visible`, and `disabled` states. Disabled controls use `cursor: not-allowed`; enabled controls use `cursor: pointer`.
- The focus ring must be visible and at least 3:1 against its surroundings.

### Icons

- Use one modern, consistent icon family chosen for relevance, not for its library look.
- Every icon-only control needs `aria-label` and a matching `title`.
- Decorative icons use `aria-hidden="true"`.
- Micro-interactions stay subtle: short transitions (roughly 150-200ms), no endless animation.
- Respect `prefers-reduced-motion: reduce`.

## 5. Hideable Sidebar & Navigation

- The sidebar can be hidden and shown again smoothly, on every page.
- The toggle is a real button with `aria-expanded` and `aria-controls`. Keyboard operation must work.
- When collapsed, destinations remain reachable as icons with accessible names and tooltips.
- The active destination is marked by shape or weight plus color, never color alone.
- Provide a back control on detail views, drawers, and panels. Route back to a safe parent when there is no history.
- On mobile, the sidebar becomes a drawer or sheet: overlay, `Escape` closes, focus returns to the trigger.
- The topbar holds global search, notifications, and the user menu. Global search is cross-module; table search stays local to its table.

## 6. Smart Table User Management & Custom Popup

The User Management table is the only module with this pattern.

- **No KPI cards** above the table.
- The table container is locked to the remaining viewport height (`flex-1 min-h-0`); the page itself does not scroll.
- **Sticky header**, scrollable body, and a **clearly visible scrollbar** (styled with sufficient contrast).
- **Infinite scroll** with a loading row and an explicit end state.
- **Local search** and filters apply only to this table.
- Row checkboxes with select-all and indeterminate state, plus a **bulk action** bar showing the selected count.
- Columns: user identity, department, role, status. Each row has **edit** and **delete** icon buttons with accessible names.
- Every data state exists: empty, loading, error, and filtered-to-zero.

**Add and edit user rules:**

- Add and edit happen in a **custom popup**, never a new page.
- Full-screen overlay with backdrop blur around **20-30%** (target ~25%).
- The popup traps focus, closes with `Escape` or a close button, and returns focus to the trigger.
- Lock page scroll while open.
- Validation is inline per field and summarized at form level when needed.
- Delete uses a separate Custom Modal confirmation.

## 7. Notifications & Modals

### Notifications

- The topbar bell shows a count or status for the **currently signed-in user**, filtered by role and department from the backend. Never show fake counts.
- Toasts use **Sonner**, floating at the side of the screen in a consistent position.
- When 2-3 notifications appear, they stack neatly downward and disappear one by one in order, not as a block.
- Toast copy is specific to the event. Do not reuse the same generic message across pages.
- Notification types: success, error, info. Pair color with an icon and text.
- Real events only: assignment, status change, user update, and similar actions that actually happened.

### Modals

- Confirmation actions use a **Custom Modal**. Never use browser `alert`/`confirm` or SweetAlert.
- Every modal has a clear title, a description, a primary action with a specific verb, and a cancel action.
- `Escape` closes it, focus is trapped inside, and focus returns to the trigger afterward.
- Destructive confirmations use danger styling plus explicit text about what will be deleted.

## 8. Accessibility & Quality Baseline

- WCAG AA contrast: 4.5:1 for normal text, 3:1 for large text and UI boundaries.
- Full keyboard support: logical tab order, `Enter`/`Space` activation, `Escape` for overlays.
- Visible focus indicator on every interactive element.
- Every form field has a visible `<label>` tied to its input.
- One `<h1>` per page and no skipped heading levels.
- `<html lang="en-US">` for the rendered document.
- No horizontal overflow at any supported breakpoint.
- No color-only status. Pair color with text or an icon.
- No motion that ignores reduced-motion preferences.

## 9. Delivery Checklist

- [ ] Browser-facing copy is en-US, page-specific, and not duplicated from another page.
- [ ] Feature page fits `100dvh` with no page scroll; only designated inner areas scroll.
- [ ] Shell uses the five blue levels; charts use a varied, accessible palette.
- [ ] Buttons are oval/soft-rounded; icons have hover/active states, labels, and titles.
- [ ] Sidebar hides and restores smoothly; back navigation is safe.
- [ ] User Management table follows every rule in section 6; add/edit uses the custom popup.
- [ ] Notification badge reflects role and department; Sonner stacks and dismisses in order.
- [ ] Confirmations use Custom Modal, never SweetAlert or browser dialogs.
- [ ] Contrast, keyboard, focus, touch targets, reduced motion, and mobile layout verified.

## 10. References

- `AGENT.md` for roles, permissions, module boundaries, and product guardrails.
- `PROD.md` for production configuration and release procedure.
- `TESTING.md` for functional and visual test scenarios.
