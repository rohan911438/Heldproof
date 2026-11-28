# 04 — Design System

**Goal:** a calm, trustworthy, fast-feeling UI that looks like a serious finance-grade tool. This is "proof" software, so it should feel precise.
**Depends on:** 01. Can run in parallel with 02–03.

> ✅ **Direction decided:** see [../IDEA/12-design-direction.md](../IDEA/12-design-direction.md) ("precise, calm, evidence-grade"). Keep every colour in tokens, so adjusting is one file.

## Summary
- **Feel:** a ledger. Linear/Attio density, warm off-white ground, ink text, 1px hairline borders, minimal shadows.
- **Accent:** deep ledger green, used only for *verified* and primary actions. Status colours: verified = green, held = blue, booked = grey, no-show/not-qualified = amber, disputed/cancelled = red.
- **Theme:** light by default, with full dark mode (system preference + toggle).
- **Type:** Geist for UI and headings; **Geist Mono** for timestamps, IDs, money and audit entries; tabular numbers everywhere.
- **Radius:** 6–8px; **spacing:** 4px scale.
- **Backgrounds:** faint grid + light grain; one soft gradient only behind the landing hero.

## Build this
1. **Tokens** as CSS variables in `globals.css`, mapped into Tailwind: background, foreground, muted, border, accent, and status colours, in light and dark.
2. **shadcn/ui primitives** (installed and themed): Button, Input, Textarea, Select, Combobox, Checkbox, Switch, Dialog, Sheet, DropdownMenu, Tabs, Tooltip, Popover, Badge, Card, Table, Skeleton, Toast (sonner), Avatar, Command palette.
3. **Heldproof components:**
   - `MeetingStateBadge`: colour, icon and label per state
   - `StatCard`: label, value, delta, sparkline
   - `EvidenceChip`: icon per evidence kind, opens a preview
   - `Timeline`: for meeting audit history
   - `DataTable`: sorting, filters, column visibility, pagination, row selection, sticky header, URL-synced filters
   - `EmptyState`: illustration/icon, title, one-line explanation, primary action
   - `ErrorState`: friendly message, retry button, "contact support" link, error ID
   - `PageHeader`: title, description, actions, breadcrumbs
   - `ConfirmDialog`: for destructive actions; type-to-confirm on deletes
   - `ConnectionStatus`: connected / syncing / error with a fix-it link
4. **Layouts:**
   - **Agency app:** collapsible left sidebar (Dashboard, Meetings, Clients, Reports, Billing, Integrations, Settings), top bar with search (⌘K), notifications and user menu.
   - **Client portal:** minimal top bar with the **agency's** logo and brand colour. No Heldproof branding except a small "Verified with Heldproof" footer (removable on Scale).
   - **Marketing:** simple header/footer.
5. **States everywhere:** `loading.tsx` with skeletons matching the real layout, `error.tsx` per route segment, `not-found.tsx`, and empty states for every list.
6. **A `/app/dev/ui` page** (dev-only) showing every component in every state, for quick visual review.

## Rules
- Accessible: focus rings visible, every input labelled, AA contrast in both themes, works with keyboard only.
- Responsive: the portal must be perfect at 375px wide.
- No layout shift on load; skeletons match the final layout.
- Respect `prefers-reduced-motion`.

## Done when
- [ ] The UI kit page shows every component in light and dark
- [ ] Lighthouse accessibility ≥ 95 on the kit page
- [ ] Changing the accent token re-themes the whole app

## Don't
- Don't hard-code colours in components.
- Don't add heavy animation libraries; CSS transitions are enough.
